const statusMessage = document.getElementById("statusMessage");
const emailInput = document.getElementById("emailInput");
const otpInput = document.getElementById("otpInput");

function showStatus(message, type = "info") {
  statusMessage.hidden = false;
  statusMessage.textContent = message;
  statusMessage.dataset.type = type;
}

document.getElementById("googleButton").addEventListener("click", async () => {
  showStatus("Memeriksa konfigurasi Google…");
  try {
    const response = await fetch("/api/auth/google/config", { headers: { Accept: "application/json" } });
    const data = await response.json();
    if (data.success && data.clientId) {
      showStatus("Google OAuth sudah memiliki Client ID. Integrasi tombol Google masih perlu diselesaikan sebelum login dapat dilakukan.", "info");
    } else {
      showStatus(data.error || "Google OAuth belum dikonfigurasi di Cloudflare.", "warning");
    }
  } catch {
    showStatus("Tidak dapat menghubungi layanan autentikasi. Silakan coba lagi.", "warning");
  }
});

document.getElementById("sendOtpButton").addEventListener("click", () => {
  const email = emailInput.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    emailInput.focus();
    showStatus("Masukkan alamat email yang valid terlebih dahulu.", "warning");
    return;
  }
  showStatus("Tampilan OTP sudah disiapkan. Pengiriman kode belum aktif karena layanan email dan API key pengirim belum dikonfigurasi.", "warning");
});

document.getElementById("otpForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const email = emailInput.value.trim();
  const code = otpInput.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    emailInput.focus();
    showStatus("Masukkan alamat email yang valid.", "warning");
    return;
  }
  if (!/^\d{6}$/.test(code)) {
    otpInput.focus();
    showStatus("Masukkan kode OTP 6 digit yang Anda terima melalui email.", "warning");
    return;
  }
  showStatus("Verifikasi OTP belum dapat diproses. Backend OTP dan layanan email belum diaktifkan.", "warning");
});

otpInput.addEventListener("input", () => {
  otpInput.value = otpInput.value.replace(/\D/g, "").slice(0, 6);
});
