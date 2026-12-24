# NEILTzy AI 2027 — Arsitektur Pertahanan Berlapis

1. **Cloudflare WAF dan Managed Rules:** Menyaring payload berbahaya dan traffic anomali di edge sebelum masuk ke Worker `neiltzy-ai-2027`.
2. **Cloudflare Turnstile dan Rate Limiting:** Melindungi endpoint publik/autentikasi/chat bersama rate limiter Worker.
3. **ClamAV Terisolasi:** Karantina dan pemindaian file unggahan melalui layanan terisolasi dengan kebijakan *fail-closed* bila terdeteksi ancaman atau scanner gagal sesuai mode ketat.
4. **GitHub Code Security, Dependency & Secret Scanning:** Dependabot/Secret Scanning dan workflow `.github/workflows/security-scan.yml`.
5. **Perlindungan Internal 5 Engine NEILTzy:** Isolasi dokumen per pengguna, default-deny + SSRF/DNS rebinding guard + timeout/rate limit pada connector, validasi MIME/signature, anti-prompt-injection, dan redaksi secret pada log/error.
