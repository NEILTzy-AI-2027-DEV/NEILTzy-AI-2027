import { orchestrate } from "./orchestrator.js";
import { bootstrapNeiltzyRequest } from "./bootstrap.js";
import { prepareSystemRequestWithCore, composeResult } from "../orchestration/system-orchestrator.js";
import { runWorkflow } from "../orchestration/workflow-engine.js";
import { registerBuiltInTools } from "../tools/register-tools.js";
import { invokeTool } from "../orchestration/tool-registry.js";
import { consultTeachers } from "../ai/teacher-manager.js";
import { generateNeiltzyModel } from "../ai/neiltzy-model.js";
import { getIntegration } from "../integrations/integration-manager.js";
import { inspectPrivacy } from "../security/privacy-guard.js";
import { getModelRuntimeStatus } from "../intelligence/model-engine.js";
import { buildHealthSnapshot } from "../monitoring/health-monitor.js";
import { createAuditEvent } from "../monitoring/audit-log.js";
import { withTimeout } from "../resilience/timeout-manager.js";
import { evaluatePolicy } from "../governance/policy-engine.js";
import { estimateExchangeTokens } from "../governance/token-manager.js";
import { executeInternalTask } from "./internal-execution-engine.js";
import { getProviderConfig } from "../config.js";
import { executeWithFallback } from "../ai/fallback-manager.js";
import { buildVerifiedMathContext } from "./math-engine.js";
import { analyzeCodingIntent } from "./coding-intelligence.js";
import { createAutonomousPlan, buildAutonomousContext, evaluateAutonomousResponse } from "./autonomous-engine.js";

const MODEL_EXECUTORS = Object.freeze({
  neiltzy: generateNeiltzyModel,
  gemini: getIntegration("gemini"),
  openai: getIntegration("openai"),
  cloudflare: getIntegration("cloudflare")
});

function extractCode(message) {
  const fence = String.fromCharCode(96).repeat(3);
  const pattern = new RegExp(fence + "[\\w-]*\\s*\\n([\\s\\S]*?)" + fence, "g");
  return [...message.matchAll(pattern)].map((match) => match[1]).join("\n\n");
}

/**
 * The single control plane for every chat request.
 * Specialist engines and external models are capabilities selected by NEILTzy Core;
 * none of them becomes the authority for the request.
 */
export async function runNeiltzyCore({
  message,
  env,
  preferredProvider,
  strictProvider = false,
  systemPrompt = "",
  teacherConsultation = false,
  retainForLearning = false,
  learningConsent = false,
  coreContext = {},
  mode = "chat"
}) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Pesan tidak valid.");
  }

  const startedAt = Date.now();
  const systemRequest = await prepareSystemRequestWithCore({
    message,
    mode,
    teacherConsultation,
    enableWebSearch: false,
    context: coreContext
  });
  const mathContext = buildVerifiedMathContext(message);
  const codingAnalysis = analyzeCodingIntent(message);
  let autonomousPlan = null;
  registerBuiltInTools();

  const pipeline = bootstrapNeiltzyRequest({
    message,
    task: systemRequest.task,
    teacherConsultation
  });
  if (!pipeline.bootstrapped || !pipeline.context?.message) {
    throw new Error("NEILTzy Core menolak konteks permintaan yang tidak valid.");
  }

  const policy = evaluatePolicy({ action: "chat_generation", approved: true });
  if (!policy.allowed) throw new Error("Kebijakan NEILTzy menolak permintaan ini.");

  const privacy = inspectPrivacy(message);
  const timeoutValue = Number(env?.NEILTZY_PROVIDER_TIMEOUT_MS);
  const timeoutMs = Number.isFinite(timeoutValue)
    ? Math.max(1000, Math.min(timeoutValue, 60000))
    : 20000;

  const state = {
    response: "",
    provider: "internal",
    task: systemRequest.task,
    attemptedProviders: [],
    teacherReport: null,
    internalResult: null,
    codeDiagnostics: null,
    evaluation: null
  };

  const workflow = await runWorkflow({
    steps: ["validate", "dispatch", "evaluate"],
    context: { message: pipeline.context.message },
    executeStep: async (step) => {
      if (step === "validate") {
        if (!policy.allowed || !pipeline.context.message) {
          throw new Error("Validasi Core gagal.");
        }
        return { identity: "NEILTzy Core", intent: pipeline.intent, category: systemRequest.task.category };
      }

      if (step === "dispatch") {
        // Deterministic capabilities are always attempted before paid/external inference.
        state.internalResult = executeInternalTask({ message: pipeline.context.message });
        const effectiveMode = mode === "chat" && codingAnalysis.isErrorDebugging ? "debug" : mode;
        autonomousPlan = createAutonomousPlan({
          message: pipeline.context.message,
          task: state.task,
          mathContext,
          codingAnalysis,
          internalExecution: state.internalResult,
          mode: effectiveMode
        });
        const autonomousContext = buildAutonomousContext(autonomousPlan);
        const effectiveSystemPrompt = [
          systemPrompt,
          systemRequest.universalCore?.explanation,
          mathContext,
          codingAnalysis.guidance,
          autonomousContext
        ]
          .filter(Boolean).join("\n\n");
        if (state.internalResult.handled && !strictProvider) {
          state.response = state.internalResult.response || "";
          state.provider = "internal";
          return { mode: "internal_execution", capability: state.internalResult.capability };
        }

        const source = extractCode(pipeline.context.message);
        if (source) {
          const codeResult = await invokeTool(
            "code_analysis",
            { source },
            { allowedTools: ["code_analysis"] }
          );
          if (codeResult.status === "completed") state.codeDiagnostics = codeResult.result;
        }

        const providersAvailable = Object.values(getProviderConfig(env)).some(Boolean);
        if (state.codeDiagnostics && !providersAvailable && !strictProvider) {
          state.response = "Analisis statis kode selesai. Kode tidak dijalankan. Temuan: " +
            JSON.stringify(state.codeDiagnostics);
          state.provider = "internal";
          return { mode: "static_code_analysis", executed: false };
        }

        const decision = await orchestrate({
          message: pipeline.context.message,
          env,
          preferredProvider,
          strictProvider
        });

        if (teacherConsultation) {
          state.teacherReport = await withTimeout(
            () => consultTeachers({
              message: pipeline.context.message,
              env,
              systemPrompt: effectiveSystemPrompt,
              teachers: ["openai", "gemini"],
              retainForLearning,
              consent: learningConsent
            }),
            timeoutMs,
            "teacher_consultation"
          );
          const chosen = state.teacherReport.results.find(
            (item) => item.provider === decision.provider && item.success
          ) || (strictProvider ? null : state.teacherReport.results.find((item) => item.success));
          if (!chosen) throw new Error("Konsultasi Guru Besar AI tidak menghasilkan jawaban.");
          state.provider = chosen.provider;
          state.response = chosen.response;
          state.attemptedProviders = state.teacherReport.results.map((item) => item.provider);
        } else {
          const providerFunctions = Object.fromEntries(
            Object.entries(MODEL_EXECUTORS).map(([provider, execute]) => [
              provider,
              (input) => withTimeout(
                (signal) => execute({ ...input, signal }),
                timeoutMs,
                "provider_" + provider
              )
            ])
          );
          const fallback = await executeWithFallback({
            message: pipeline.context.message,
            env,
            primaryProvider: decision.provider,
            strictProvider,
            providerFunctions,
            systemPrompt: effectiveSystemPrompt
          });
          state.attemptedProviders = fallback.attempted;
          if (!fallback.success || !fallback.response) {
            const failure = new Error("Semua provider AI yang tersedia gagal merespons.");
            failure.code = "ALL_PROVIDERS_FAILED";
            throw failure;
          }
          state.provider = fallback.provider;
          state.response = fallback.response;
        }

        if ((!state.response || !String(state.response).trim()) && state.codeDiagnostics) {
          state.response = "Analisis statis kode selesai. Kode tidak dijalankan. Temuan: " +
            JSON.stringify(state.codeDiagnostics);
          state.provider = "internal";
        }
        if (!state.response || !String(state.response).trim()) {
          throw new Error("Mesin yang dipilih tidak menghasilkan jawaban.");
        }
        return { mode: "model_execution", provider: state.provider };
      }

      if (step === "evaluate") {
        const answer = typeof state.response === "string" ? state.response.trim() : "";
        if (!answer) throw new Error("Evaluasi Core menolak jawaban kosong.");
        state.evaluation = {
          status: "structural_check_passed",
          nonEmpty: true,
          length: answer.length,
          factualVerification: "not_performed",
          note: "Pemeriksaan struktur tidak menjamin seluruh klaim faktual benar."
        };
        return state.evaluation;
      }

      throw new Error("Tahap workflow tidak dikenal: " + step);
    }
  });

  if (workflow.status !== "completed") {
    throw new Error("Workflow NEILTzy Core tidak selesai: " + workflow.status);
  }

  const elapsedMs = Date.now() - startedAt;
  const modelRuntime = getModelRuntimeStatus(env);
  const health = buildHealthSnapshot({
    components: {
      core: true,
      intent: true,
      planner: true,
      reasoning: true,
      privacy: true,
      workflow: workflow.status === "completed",
      selectedProvider: Boolean(state.response)
    }
  });
  const audit = createAuditEvent({
    action: teacherConsultation ? "teacher_consultation" : "chat_generation",
    outcome: "completed",
    metadata: { provider: state.provider, task: state.task.category, elapsedMs }
  });
  const normalized = composeResult({
    answer: state.response,
    task: state.task.category,
    provider: state.provider,
    warnings: privacy?.warnings || (privacy?.findings || [])
  });

  return {
    ...normalized,
    platform: "NEILTzy AI 2027",
    authority: "NEILTzy Core",
    intent: pipeline.intent,
    universalCore: systemRequest.universalCore || { ok: false, error: "unavailable" },
    attemptedProviders: state.attemptedProviders,
    modelMode: state.provider === "neiltzy" ? "self_hosted" : "internal_or_external",
    providerRole: state.provider === "internal"
      ? "neiltzy_internal_engine"
      : (state.provider === "openai" || state.provider === "gemini"
        ? "guru_besar_ai"
        : "external_inference_provider"),
    decision: {
      strategy: teacherConsultation ? "neiltzy_core_teacher_consultation" : "neiltzy_core_controlled_execution",
      finalAuthority: "NEILTzy Core"
    },
    autonomousPlan: {
      ...systemRequest.plan,
      task: state.task,
      reasoningFrame: pipeline.reasoning,
      workflow: workflow.results.map((item) => ({ step: item.step, status: item.status }))
    },
    evaluation: state.evaluation,
    autonomous: {
      ...(autonomousPlan || {}),
      execution: {
        status: state.internalResult?.handled ? state.internalResult.status : (state.codeDiagnostics ? "completed_static_analysis" : "completed"),
        capability: state.internalResult?.capability || (state.codeDiagnostics ? "static_code_analysis" : null),
        providerUsed: state.provider !== "internal",
        codeDiagnostics: state.codeDiagnostics?.status || "not_requested",
        codeWasExecuted: false
      },
      evaluation: evaluateAutonomousResponse(state.response)
    },
    internalExecution: state.internalResult,
    codeDiagnostics: state.codeDiagnostics,
    corePipeline: {
      bootstrapped: true,
      workflowStatus: workflow.status,
      privacy,
      policy,
      health,
      modelRuntime,
      performance: {
        durationMs: elapsedMs,
        estimatedTokens: estimateExchangeTokens(message, state.response)
      },
      audit
    },
    teacherReport: state.teacherReport,
    trainingPerformed: false,
    status: "completed"
  };
}
