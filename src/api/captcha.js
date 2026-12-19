function randomToken(bytes = 32) {
  const data = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(data, value => value.toString(16).padStart(2, "0")).join("");
}
async function digest(value) {
  const result = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(result), value => value.toString(16).padStart(2, "0")).join("");
}
function changed(result) { return Number(result?.meta?.changes || 0) === 1; }
export async function createCaptchaChallenge(env, email) {
  if (!env.DB) return null;
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254) return null;
  const id = randomToken(24);
  const left = crypto.getRandomValues(new Uint8Array(1))[0] % 9 + 1;
  const right = crypto.getRandomValues(new Uint8Array(1))[0] % 9 + 1;
  const answerHash = await digest(id + ":" + (left + right));
  const emailHash = await digest(normalizedEmail);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 5 * 60 * 1000).toISOString();
  await env.DB.prepare("INSERT INTO captcha_challenges (id, answer_hash, email_hash, expires_at, created_at, attempts) VALUES (?, ?, ?, ?, ?, 0)")
    .bind(id, answerHash, emailHash, expiresAt, now.toISOString()).run();
  return { challengeId: id, question: "Berapakah hasil " + left + " + " + right + "?", expiresAt };
}
export async function verifyCaptchaChallenge(env, challengeId, answer, email) {
  if (!env.DB || typeof challengeId !== "string" || !/^[a-f0-9]{48}$/.test(challengeId)) return null;
  const emailHash = await digest(String(email || "").trim().toLowerCase());
  const now = new Date().toISOString();
  const numericAnswer = String(answer ?? "").trim();
  if (!/^\d{1,2}$/.test(numericAnswer)) {
    await env.DB.prepare("UPDATE captcha_challenges SET attempts = attempts + 1 WHERE id = ? AND email_hash = ? AND verified_at IS NULL AND consumed_at IS NULL AND expires_at > ? AND attempts < 3")
      .bind(challengeId, emailHash, now).run();
    return null;
  }
  const answerHash = await digest(challengeId + ":" + numericAnswer);
  const passToken = randomToken(32);
  const passHash = await digest(passToken);
  const result = await env.DB.prepare("UPDATE captcha_challenges SET pass_hash = ?, verified_at = ? WHERE id = ? AND answer_hash = ? AND email_hash = ? AND verified_at IS NULL AND consumed_at IS NULL AND expires_at > ? AND attempts < 3")
    .bind(passHash, now, challengeId, answerHash, emailHash, now).run();
  if (changed(result)) return { passToken };
  await env.DB.prepare("UPDATE captcha_challenges SET attempts = attempts + 1 WHERE id = ? AND email_hash = ? AND verified_at IS NULL AND consumed_at IS NULL AND expires_at > ? AND attempts < 3")
    .bind(challengeId, emailHash, now).run();
  return null;
}
export async function consumeCaptchaPass(env, passToken, email) {
  if (!env.DB || typeof passToken !== "string" || !/^[a-f0-9]{64}$/.test(passToken)) return false;
  const emailHash = await digest(String(email || "").trim().toLowerCase());
  const passHash = await digest(passToken);
  const now = new Date().toISOString();
  const result = await env.DB.prepare("UPDATE captcha_challenges SET consumed_at = ? WHERE pass_hash = ? AND email_hash = ? AND verified_at IS NOT NULL AND consumed_at IS NULL AND expires_at > ?")
    .bind(now, passHash, emailHash, now).run();
  return changed(result);
}