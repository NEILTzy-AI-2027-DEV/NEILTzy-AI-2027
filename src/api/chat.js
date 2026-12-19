import { runAI } from "../ai/engine.js";
import { getProviderConfig } from "../config.js";
import { registerBuiltInTools } from "../tools/register-tools.js";
import { invokeTool } from "../orchestration/tool-registry.js";
import { buildSystemPrompt } from "../core/system-prompt.js";
import { buildVerifiedMathContext } from "../core/math-engine.js";
import { analyzeCodingIntent } from "../core/coding-intelligence.js";
import { analyzeCodeSnippet } from "../core/code-analysis-engine.js";
import { executeInternalTask } from "../core/internal-execution-engine.js";
import { createAutonomousPlan, buildAutonomousContext, evaluateAutonomousResponse } from "../core/autonomous-engine.js";
import { classifyTask } from "../core/task-classifier.js";
import { authenticateRequest } from "../middleware/auth.js";
import { enforceRateLimit } from "../middleware/rate-limit.js";
import { createConversation } from "../core/conversation-manager.js";
import { saveMessage } from "../core/message-manager.js";

function extractCodeForAnalysis(message) {
  const fence=String.fromCharCode(96).repeat(3);
  const pattern=new RegExp(fence+"[\\w-]*\\s*\\n([\\s\\S]*?)"+fence,"g");
  const blocks=[...message.matchAll(pattern)].map(match=>match[1]);
  return blocks.length?blocks.join("\n\n"):"";
}

export async function handleChat(request,env,ctx) {
  if(request.method!=="POST")return Response.json({success:false,error:"Method not allowed"},{status:405});
  try {
    const body=await request.json(),message=body.message,preferredProvider=body.provider;
    const mode=typeof body.mode==="string"?body.mode:"chat";
    const userInstructions=typeof body.userInstructions==="string"?body.userInstructions:"";
    const baseMemory=typeof body.memoryContext==="string"?body.memoryContext:"";
    if(typeof message!=="string"||!message.trim()||message.length>12000)return Response.json({success:false,error:"Pesan tidak valid."},{status:400});
    const authorization=request.headers.get("Authorization")||"";
    let userId=null;
    if(authorization){
      if(!authorization.startsWith("Bearer "))return Response.json({success:false,error:"Format token autentikasi tidak valid."},{status:401});
      const authentication=await authenticateRequest(request,env);
      if(!authentication.authenticated)return authentication.response;
      userId=authentication.userId;
    }
    const rateLimitKey=userId?"user:"+userId:"guest:"+(request.headers.get("CF-Connecting-IP")||"unknown");
    const rateLimitResponse=await enforceRateLimit(env,"CHAT_RATE_LIMITER",rateLimitKey);
    if(rateLimitResponse)return rateLimitResponse;

    const cleanMessage=message.trim();
    const mathContext=buildVerifiedMathContext(cleanMessage);
    const codingAnalysis=analyzeCodingIntent(cleanMessage);
    registerBuiltInTools();
    const codeSnippet=extractCodeForAnalysis(cleanMessage);
    const codeToolResult=codeSnippet?await invokeTool("code_analysis",{source:codeSnippet},{allowedTools:["code_analysis"]}):null;
    const codeDiagnostics=codeToolResult?.status==="completed"?codeToolResult.result:(codeSnippet?analyzeCodeSnippet(codeSnippet):null);
    const internalExecution=executeInternalTask({message:cleanMessage});
    const providersAvailable=Object.values(getProviderConfig(env)).some(Boolean);
    const staticCodeOnly=Boolean(codeDiagnostics)&&!providersAvailable;
    const effectiveMode=mode==="chat"&&codingAnalysis.isErrorDebugging?"debug":mode;
    const autonomousPlan=createAutonomousPlan({message:cleanMessage,task:classifyTask(cleanMessage),mathContext,codingAnalysis,internalExecution,mode:effectiveMode});
    const codeAnalysisContext=codeDiagnostics?"NEILTzy STATIC CODE DIAGNOSTICS (not executed): "+JSON.stringify(codeDiagnostics):"";
    const autonomousContext=buildAutonomousContext(autonomousPlan);
    const memoryContext=[baseMemory,mathContext,codingAnalysis.guidance,codeAnalysisContext,autonomousContext].filter(Boolean).join("\\n\\n");
    const systemPrompt=buildSystemPrompt({userInstructions,memoryContext,mode:effectiveMode});

    const result=internalExecution.handled||staticCodeOnly
      ? {
          success:true,platform:"NEILTzy AI 2027",authority:"NEILTzy Core",task:classifyTask(cleanMessage),
          provider:"internal",attemptedProviders:[],
          response:internalExecution.response||("Analisis statis kode selesai (kode tidak dijalankan). Temuan: "+JSON.stringify(codeDiagnostics)),
          status:"completed"
        }
      : await runAI({message:cleanMessage,env,preferredProvider,systemPrompt,teacherConsultation:body.teacherConsultation===true});

    const responseText=result?.response||result?.reply||result?.message||result?.text||"";
    const autonomousEvaluation=evaluateAutonomousResponse(responseText);
    const autonomous={
      ...autonomousPlan,
      execution:{
        status:internalExecution.handled?internalExecution.status:staticCodeOnly?"completed_static_analysis":internalExecution.status,
        capability:internalExecution.capability||(staticCodeOnly?"static_code_analysis":null),
        providerUsed:internalExecution.handled||staticCodeOnly?false:true,
        codeDiagnostics:codeDiagnostics?codeDiagnostics.status:"not_requested",
        codeWasExecuted:false
      },
      evaluation:autonomousEvaluation
    };
    if(userId){
      let conversationId=typeof body.conversationId==="string"?body.conversationId:"";
      try{
        let conversation=null;
        if(conversationId)conversation=await env.DB.prepare("SELECT id FROM conversations WHERE id = ? AND user_id = ? LIMIT 1").bind(conversationId,userId).first();
        if(!conversation){const created=await createConversation(env,userId,cleanMessage.slice(0,120));conversationId=created.id;}
        await saveMessage(env,userId,conversationId,"user",cleanMessage);
        if(typeof responseText==="string"&&responseText.trim())await saveMessage(env,userId,conversationId,"assistant",responseText.slice(0,50000));
        return Response.json({...result,autonomous,conversationId,historySaved:true});
      }catch(storageError){
        console.error("Chat history persistence error:",storageError);
        return Response.json({...result,autonomous,historySaved:false,conversationId:conversationId||null});
      }
    }
    return Response.json({...result,autonomous});
  }catch(error){
    console.error("Chat API error:",error);
    return Response.json({success:false,error:"NEILTzy gagal memproses pesan."},{status:500});
  }
}
