import { runAI } from "../ai/engine.js";
import { enforceRateLimit } from "../middleware/rate-limit.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateFeedbackInput(body) {
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return { ok: false, error: "Alamat email tidak valid." };
  }
  if (message.length < 5 || message.length > 4000) {
    return { ok: false, error: "Kritik atau saran harus berisi 5–4.000 karakter." };
  }
  return { ok: true, email, message };
}

async function sendReplyEmail(env, to, reply, feedbackId) {
  if (!env.RESEND_API_KEY || !env.FEEDBACK_FROM) {
    return { sent: false, reason: "email_not_configured" };
  }
  const result = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.RESEND_API_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: env.FEEDBACK_FROM,
      to: [to],
      subject: "Balasan NEILTzy AI untuk kritik & saranmu",
      text: reply + "\n\nID masukan: " + feedbackId + "\nTim NEILTzy AI"
    })
  });
  if (!result.ok) {
    const detail = await result.text();
    console.error("Feedback email delivery failed:", result.status, detail.slice(0, 500));
    return { sent: false, reason: "email_delivery_failed" };
  }
  return { sent: true };
}

export async function handleFeedback(request, env) {
  if (request.method !== "POST") {
    return Response.json({ success: false, error: "Method not allowed." }, { status: 405 });
  }
  if (!env.DB) {
    return Response.json({ success: false, error: "Penyimpanan masukan belum tersedia." }, { status: 503 });
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const limited = await enforceRateLimit(env, "CHAT_RATE_LIMITER", "feedback:" + ip);
  if (limited) return limited;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ success: false, error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const input = validateFeedbackInput(body);
  if (!input.ok) {
    return Response.json({ success: false, error: input.error }, { status: 400 });
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  let reply = "Terima kasih sudah mengirimkan kritik dan saran kepada NEILTzy AI. Masukanmu sudah kami terima dan akan ditinjau oleh tim. Kami tidak akan menganggap kendala sudah diperbaiki sebelum ada pemeriksaan.";
  let aiStatus = "fallback";

  try {
    const generated = await runAI({
      message: "Tulis balasan dukungan singkat dalam Bahasa Indonesia untuk masukan pengguna berikut. Ucapkan terima kasih, rangkum inti masukan secara hati-hati, berikan langkah berikutnya yang realistis. Jangan mengaku sudah memperbaiki masalah, jangan menjanjikan waktu, dan jangan meminta password, OTP, atau data rahasia.\n\nMasukan pengguna:\n" + input.message,
      env,
      preferredProvider: "auto",
      systemPrompt: "Kamu adalah asisten layanan pelanggan NEILTzy AI. Balasan maksimal 120 kata, ramah, jelas, tidak mengarang status perbaikan, dan tidak mengungkap data internal."
    });
    if (generated?.response && typeof generated.response === "string") {
      reply = generated.response.slice(0, 3000);
      aiStatus = "generated";
    }
  } catch (error) {
    console.error("Feedback AI reply failed:", error);
  }

  try {
    await env.DB.prepare(
      "INSERT INTO feedback_submissions (id, email, message, ai_reply, ai_status, email_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(id, input.email, input.message, reply, aiStatus, "not_configured", now, now).run();
  } catch (error) {
    console.error("Feedback persistence failed:", error);
    return Response.json({ success: false, error: "Masukan belum dapat disimpan. Silakan coba lagi." }, { status: 503 });
  }

  let emailResult = { sent: false, reason: "email_not_configured" };
  try {
    emailResult = await sendReplyEmail(env, input.email, reply, id);
  } catch (error) {
    console.error("Feedback email error:", error);
    emailResult = { sent: false, reason: "email_delivery_failed" };
  }

  try {
    await env.DB.prepare(
      "UPDATE feedback_submissions SET email_status = ?, updated_at = ? WHERE id = ?"
    ).bind(emailResult.sent ? "sent" : emailResult.reason, new Date().toISOString(), id).run();
  } catch (error) {
    console.error("Feedback email status update failed:", error);
  }

  return Response.json({
    success: true,
    feedbackId: id,
    reply,
    aiGenerated: aiStatus === "generated",
    emailSent: emailResult.sent,
    emailStatus: emailResult.reason || "sent"
  });
}
