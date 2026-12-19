import { orchestrate } from "./orchestrator.js";
import { bootstrapNeiltzyRequest } from "./bootstrap.js";
import { prepareSystemRequest, composeResult } from "../orchestration/system-orchestrator.js";
import { registerBuiltInTools } from "../tools/register-tools.js";
import { consultTeachers } from "../ai/teacher-manager.js";
import { generateNeiltzyModel } from "../ai/neiltzy-model.js";
import { generateGemini } from "../ai/gemini.js";
import { generateOpenAI } from "../ai/openai.js";
import { generateCloudflare } from "../ai/cloudflare.js";
import { inspectPrivacy } from "../security/privacy-guard.js";
import { getModelRuntimeStatus } from "../intelligence/model-engine.js";
import { buildHealthSnapshot } from "../monitoring/health-monitor.js";
import { createAuditEvent } from "../monitoring/audit-log.js";
import { withTimeout } from "../resilience/timeout-manager.js";
import { evaluatePolicy } from "../governance/policy-engine.js";
import { estimateExchangeTokens } from "../governance/token-manager.js";

const MODEL_EXECUTORS = { neiltzy:generateNeiltzyModel, gemini:generateGemini, openai:generateOpenAI, cloudflare:generateCloudflare };

/** NEILTzy Core owns request interpretation, planning, permissions and execution selection. */
export async function runNeiltzyCore({ message, env, preferredProvider, systemPrompt="", teacherConsultation=false, retainForLearning=false, learningConsent=false }) {
  const startedAt=Date.now();
  const systemRequest=prepareSystemRequest({message,teacherConsultation});
  registerBuiltInTools();
  const pipeline=bootstrapNeiltzyRequest({message,task:systemRequest.task,teacherConsultation});
  if(!pipeline.bootstrapped||!pipeline.context?.message) throw new Error("NEILTzy Core menolak konteks permintaan yang tidak valid.");
  const policy=evaluatePolicy({action:"chat_generation",approved:true});
  if(!policy.allowed) throw new Error("Kebijakan NEILTzy menolak permintaan ini.");
  const privacy=inspectPrivacy(message);
  const decision=await orchestrate({message:pipeline.context.message,env,preferredProvider});
  const plan={...systemRequest.plan,...pipeline.plan,task:decision.task,intent:pipeline.intent,reasoningFrame:pipeline.reasoning};
  const timeoutValue=Number(env?.NEILTZY_PROVIDER_TIMEOUT_MS);
  const timeoutMs=Number.isFinite(timeoutValue)?Math.max(1000,Math.min(timeoutValue,60000)):20000;
  let response,teacherReport=null,provider=decision.provider,attemptedProviders=[];

  if(teacherConsultation){
    teacherReport=await withTimeout(()=>consultTeachers({message:pipeline.context.message,env,systemPrompt,teachers:["openai","gemini"],retainForLearning,consent:learningConsent}),timeoutMs,"teacher_consultation");
    const chosen=teacherReport.results.find(item=>item.provider===decision.provider&&item.success)||teacherReport.results.find(item=>item.success);
    if(!chosen) throw new Error("Konsultasi Guru Besar AI tidak menghasilkan jawaban.");
    provider=chosen.provider;response=chosen.response;attemptedProviders=teacherReport.results.map(item=>item.provider);
  }else{
    const execute=MODEL_EXECUTORS[provider];
    if(!execute) throw new Error("Mesin eksekusi provider tidak tersedia.");
    response=await withTimeout(()=>execute({message:pipeline.context.message,env,systemPrompt}),timeoutMs,"provider_"+provider);
    if(!response) throw new Error("Model yang dipilih tidak menghasilkan jawaban.");
    attemptedProviders=[provider];
  }

  const elapsedMs=Date.now()-startedAt;
  const modelRuntime=getModelRuntimeStatus(env);
  const health=buildHealthSnapshot({components:{core:true,intent:true,planner:true,reasoning:true,privacy:true,selectedProvider:Boolean(response)}});
  const audit=createAuditEvent({action:teacherConsultation?"teacher_consultation":"chat_generation",outcome:"completed",metadata:{provider,task:decision.task,elapsedMs}});
  const normalized=composeResult({answer:response,task:decision.task.category,provider,warnings:privacy?.warnings||[]});
  return {
    ...normalized,platform:"NEILTzy AI 2027",authority:"NEILTzy Core",intent:pipeline.intent,attemptedProviders,
    modelMode:provider==="neiltzy"?"self_hosted":"external_model",
    providerRole:provider==="neiltzy"?"internal_model":(provider==="openai"||provider==="gemini"?"guru_besar_ai":"external_inference_provider"),
    decision:{...decision.decision,strategy:teacherConsultation?"neiltzy_core_teacher_consultation":"neiltzy_core_direct_execution",finalAuthority:"NEILTzy Core"},
    autonomousPlan:plan,
    corePipeline:{bootstrapped:true,privacy,policy,health,modelRuntime,performance:{durationMs:elapsedMs,estimatedTokens:estimateExchangeTokens(message,response)},audit},
    teacherReport,trainingPerformed:false,status:"completed"
  };
}
