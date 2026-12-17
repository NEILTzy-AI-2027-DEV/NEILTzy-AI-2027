import { createImprovementProposal } from "../core/improvement-cycle.js";
import { recordOperationalEvent } from "../core/operations.js";

const json = (data, status = 200) => Response.json(data, { status });
const now = () => new Date().toISOString();

async function saveVersion(env, proposal, actorId, note = "") {
  await env.DB.prepare(`INSERT INTO improvement_proposal_versions
    (id, proposal_id, version, status, snapshot_json, actor_user_id, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(crypto.randomUUID(), proposal.id, proposal.version, proposal.status,
      JSON.stringify(proposal), actorId, String(note).slice(0, 1000), now()).run();
}

async function event(env, userId, type, detail) {
  await recordOperationalEvent(env, { severity: "info", eventType: type, userId, detail });
}

export async function handleImprovement(request, env, userId, pathname) {
  if (!env?.DB) return json({ success: false, error: "Database D1 tidak tersedia." }, 503);
  const parts = pathname.split("/").filter(Boolean);
  const id = parts[3] || null;
  const action = parts[4] || null;

  try {
    if (!id && request.method === "GET") {
      const result = await env.DB.prepare(`SELECT id, title, status, version, created_at, updated_at
        FROM improvement_proposals WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 100`).bind(userId).all();
      return json({ success: true, proposals: result.results || [] });
    }

    if (!id && request.method === "POST") {
      const body = await request.json();
      const input = createImprovementProposal(body);
      if (!input.valid) return json({ success: false, error: "Proposal belum lengkap.", missing: input.missing }, 400);
      const proposal = {
        id: crypto.randomUUID(),
        owner_user_id: userId,
        title: String(body.title || input.proposal.observedWeakness).trim().slice(0, 180),
        ...input.proposal,
        status: "pending_approval",
        version: 1,
        createdAt: now(),
        updatedAt: now()
      };
      await env.DB.prepare(`INSERT INTO improvement_proposals
        (id, owner_user_id, title, observed_weakness, expected_benefit, smallest_safe_change,
         acceptance_tests_json, rollback_plan, status, version, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(proposal.id, userId, proposal.title, proposal.observedWeakness, proposal.expectedBenefit,
          proposal.smallestSafeChange, JSON.stringify(proposal.acceptanceTests), proposal.rollbackPlan,
          proposal.status, proposal.version, proposal.createdAt, proposal.updatedAt).run();
      await saveVersion(env, proposal, userId, "Proposal dibuat; menunggu persetujuan pemilik.");
      await event(env, userId, "improvement.proposal.created", { proposalId: proposal.id, version: 1 });
      return json({ success: true, proposal }, 201);
    }

    if (!id) return json({ success: false, error: "Method not allowed." }, 405);

    const row = await env.DB.prepare("SELECT * FROM improvement_proposals WHERE id = ? AND owner_user_id = ? LIMIT 1")
      .bind(id, userId).first();
    if (!row) return json({ success: false, error: "Proposal tidak ditemukan." }, 404);

    if (request.method === "GET" && !action) {
      const versions = await env.DB.prepare("SELECT version, status, snapshot_json, actor_user_id, note, created_at FROM improvement_proposal_versions WHERE proposal_id = ? ORDER BY version DESC")
        .bind(id).all();
      const evaluations = await env.DB.prepare("SELECT id, version, passed, score, notes, evaluator_user_id, created_at FROM improvement_evaluations WHERE proposal_id = ? ORDER BY created_at DESC")
        .bind(id).all();
      const evidence = await env.DB.prepare("SELECT version, transition_status, evidence_json, actor_user_id, created_at FROM improvement_transition_evidence WHERE proposal_id = ? ORDER BY version DESC")
        .bind(id).all();
      return json({ success: true, proposal: row, versions: versions.results || [], evaluations: evaluations.results || [], evidence: evidence.results || [] });
    }

    if (request.method === "POST" && action === "evaluate") {
      const body = await request.json();
      if (typeof body.passed !== "boolean") return json({ success: false, error: "passed harus boolean." }, 400);
      const score = Number.isFinite(body.score) ? Math.max(0, Math.min(100, Math.round(body.score))) : null;
      const notes = String(body.notes || "").trim().slice(0, 2000);
      await env.DB.prepare(`INSERT INTO improvement_evaluations
        (id, proposal_id, version, passed, score, notes, evaluator_user_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(crypto.randomUUID(), id, row.version, body.passed ? 1 : 0, score, notes, userId, now()).run();
      await event(env, userId, "improvement.proposal.evaluated", { proposalId: id, version: row.version, passed: body.passed, score });
      return json({ success: true, evaluation: { proposalId: id, version: row.version, passed: body.passed, score, notes } }, 201);
    }

    if (request.method === "PATCH" && !action) {
      const body = await request.json();
      const next = String(body.status || "");
      if (!["approved", "rejected", "implemented", "verified", "rolled_back"].includes(next)) {
        return json({ success: false, error: "Transisi status tidak diizinkan." }, 400);
      }
      const allowed = {
        pending_approval: ["approved", "rejected"],
        approved: ["implemented", "rolled_back"],
        implemented: ["verified", "rolled_back"],
        verified: ["rolled_back"],
        rejected: [],
        rolled_back: []
      };
      if (!allowed[row.status]?.includes(next)) return json({ success: false, error: `Transisi ${row.status} ke ${next} tidak diizinkan.` }, 409);
      const evidence = body.evidence && typeof body.evidence === "object" ? body.evidence : null;
      if (next === "implemented") {
        let validRun = false;
        try {
          const runUrl = new URL(evidence?.testRunUrl || "");
          validRun = runUrl.protocol === "https:" && runUrl.hostname === "github.com" && /^\/[^/]+\/[^/]+\/actions\/runs\/\d+$/.test(runUrl.pathname);
        } catch { validRun = false; }
        const validCommit = typeof evidence?.commitSha === "string" && /^[a-f0-9]{7,40}$/i.test(evidence.commitSha);
        if (!evidence || evidence.testsPassed !== true || !validRun || !validCommit) {
          return json({ success: false, error: "Bukti implementasi wajib berisi commitSha, testRunUrl GitHub Actions, dan testsPassed=true.", code: "EVIDENCE_REQUIRED" }, 409);
        }
      }
      if (next === "verified" && (!evidence || evidence.productionCheck !== true || evidence.healthCheck !== true)) {
        return json({ success: false, error: "Verifikasi wajib menyertakan productionCheck=true dan healthCheck=true.", code: "EVIDENCE_REQUIRED" }, 409);
      }
      if (next === "rolled_back" && !String(body.note || "").trim()) {
        return json({ success: false, error: "Catatan pemulihan wajib diisi.", code: "ROLLBACK_NOTE_REQUIRED" }, 400);
      }
      const version = row.version + 1;
      const updatedAt = now();
      await env.DB.prepare("UPDATE improvement_proposals SET status = ?, version = ?, updated_at = ? WHERE id = ? AND owner_user_id = ?")
        .bind(next, version, updatedAt, id, userId).run();
      const snapshot = {
        id, owner_user_id: userId, title: row.title, observedWeakness: row.observed_weakness,
        expectedBenefit: row.expected_benefit, smallestSafeChange: row.smallest_safe_change,
        acceptanceTests: JSON.parse(row.acceptance_tests_json || "[]"), rollbackPlan: row.rollback_plan,
        status: next, version, updatedAt
      };
      await saveVersion(env, snapshot, userId, String(body.note || `Pemilik menetapkan status ${next}.`));
      if (evidence) {
        await env.DB.prepare(`INSERT INTO improvement_transition_evidence
          (id, proposal_id, version, transition_status, evidence_json, actor_user_id, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`)
          .bind(crypto.randomUUID(), id, version, next, JSON.stringify(evidence).slice(0, 4000), userId, updatedAt).run();
      }
      await event(env, userId, "improvement.proposal.status_changed", { proposalId: id, status: next, version });
      return json({ success: true, proposal: snapshot });
    }
    return json({ success: false, error: "Method atau aksi tidak didukung." }, 405);
  } catch (error) {
    console.error("Improvement API failure:", error);
    await recordOperationalEvent(env, { severity: "error", eventType: "improvement.api.failure", userId, detail: { path: pathname, message: String(error?.message || error).slice(0, 500) } }).catch(() => {});
    return json({ success: false, error: "Operasi proposal gagal diproses." }, 500);
  }
}
