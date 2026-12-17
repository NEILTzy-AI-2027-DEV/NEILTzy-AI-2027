const chatForm = document.getElementById('chatForm');
const promptInput = document.getElementById('promptInput');
const sendBtn = document.getElementById('sendBtn');
const messagesEl = document.getElementById('messages');
const providerSelect = document.getElementById('providerSelect');
const statusBadge = document.getElementById('statusBadge');
const activeModeLabel = document.getElementById('activeModeLabel');
const clearThreadBtn = document.getElementById('clearThreadBtn');
const resetTopBtn = document.getElementById('resetTopBtn');
const modeTabs = document.querySelectorAll('.mode-tab');

let mode = 'chat';
let sending = false;
let conversationId = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
let conversationHistory = [];

const modeLabels = {
  chat: 'Percakapan Aktif • Chat Utama',
  prompt: 'Percakapan Aktif • Prompt Generator',
  debug: 'Percakapan Aktif • Uji & Debug'
};

function setStatus(text, state = '') {
  statusBadge.textContent = text;
  statusBadge.className = `status-pill ${state}`.trim();
}

function appendInlineFormatted(parent, text) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  for (const part of tokens) {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      const strong = document.createElement('strong');
      strong.textContent = part.slice(2, -2);
      parent.appendChild(strong);
    } else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      const code = document.createElement('code');
      code.textContent = part.slice(1, -1);
      parent.appendChild(code);
    } else {
      parent.appendChild(document.createTextNode(part));
    }
  }
}

function appendFormattedLine(parent, line) {
  const boldPrefixMatch = line.match(/^\*\*([^*]+)\*\*:\s*(.*)$/);
  if (boldPrefixMatch) {
    const strong = document.createElement("strong");
    strong.textContent = boldPrefixMatch[1].trim();
    parent.appendChild(strong);
    parent.appendChild(document.createTextNode(": "));
    appendInlineFormatted(parent, boldPrefixMatch[2]);
    return;
  }

  const plainPrefixMatch = line.match(/^([A-Za-z0-9\u00C0-\u024F _/-]{2,32}):\s+(.+)$/);
  if (plainPrefixMatch && !line.startsWith("http")) {
    const strong = document.createElement("strong");
    strong.textContent = plainPrefixMatch[1].trim();
    parent.appendChild(strong);
    parent.appendChild(document.createTextNode(": "));
    appendInlineFormatted(parent, plainPrefixMatch[2]);
    return;
  }

  appendInlineFormatted(parent, line);
}

function renderFormattedBody(container, rawText) {
  container.textContent = "";
  const blocks = String(rawText).split(/(```[\s\S]*?```)/g).filter(Boolean);

  for (const block of blocks) {
    if (block.startsWith("```") && block.endsWith("```")) {
      const firstNewline = block.indexOf("\n");
      const lang = firstNewline > 3 ? block.slice(3, firstNewline).trim() : "";
      const inner = block.slice(3, -3).replace(/^(?:[a-zA-Z0-9_-]+)?\r?\n/, "");

      const wrapper = document.createElement("div");
      wrapper.className = "neiltzy-codeblock";

      const header = document.createElement("div");
      header.className = "neiltzy-codeblock-header";
      const langLabel = document.createElement("span");
      langLabel.textContent = lang || "Code";
      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.textContent = "Salin";
      copyBtn.addEventListener("click", () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(inner).catch(() => {});
        }
      });
      header.append(langLabel, copyBtn);

      const pre = document.createElement("pre");
      const code = document.createElement("code");
      code.textContent = inner;
      pre.appendChild(code);

      wrapper.append(header, pre);
      container.appendChild(wrapper);
    } else {
      const lines = block.split("\n");
      let currentLines = [];
      let currentList = null;

      const flushParagraph = () => {
        if (!currentLines.length) return;
        const p = document.createElement("p");
        currentLines.forEach((line, idx) => {
          if (idx > 0) p.appendChild(document.createElement("br"));
          appendFormattedLine(p, line);
        });
        container.appendChild(p);
        currentLines = [];
      };

      const flushList = () => {
        if (currentList) {
          container.appendChild(currentList);
          currentList = null;
        }
      };

      for (const line of lines) {
        const bulletMatch = line.match(/^\s*[-*•]\s+(.*)$/);
        if (bulletMatch) {
          flushParagraph();
          if (!currentList) {
            currentList = document.createElement("ul");
          }
          const li = document.createElement("li");
          appendFormattedLine(li, bulletMatch[1]);
          currentList.appendChild(li);
        } else if (line.trim() === "") {
          flushParagraph();
          flushList();
        } else {
          flushList();
          currentLines.push(line);
        }
      }

      flushParagraph();
      flushList();
    }
  }
}

function addMsg(role, text, metaText, isErr = false) {
  if (role === "user") {
    const welcomeState = messagesEl.querySelector(".welcome-state");
    if (welcomeState) welcomeState.remove();
  }

  const box = document.createElement("div");
  box.className = `msg ${role}${isErr ? " error" : ""}`;

  const meta = document.createElement("div");
  meta.className = "msg-meta";
  meta.textContent = metaText;

  const body = document.createElement("div");
  body.className = role === "ai" ? "msg-body neiltzy-message" : "msg-body";
  renderFormattedBody(body, text);

  box.append(meta, body);
  messagesEl.appendChild(box);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return box;
}


/* === NEILTzy MULTIMODAL INPUT === */
(function installMultimodalInputs() {
  const imageButton = document.getElementById("attachImageBtn");
  const audioButton = document.getElementById("attachAudioBtn");
  const imageInput = document.getElementById("imageFileInput");
  const audioInput = document.getElementById("audioFileInput");
  if (!imageButton || !audioButton || !imageInput || !audioInput) return;

  const tokenHeaders = () => {
    const token = localStorage.getItem("neiltzy_token");
    return token ? { Authorization: "Bearer " + token } : {};
  };
  const toBase64 = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new Error("File tidak dapat dibaca."));
    reader.readAsDataURL(file);
  });

  imageButton.addEventListener("click", () => imageInput.click());
  audioButton.addEventListener("click", () => audioInput.click());

  imageInput.addEventListener("change", async () => {
    const file = imageInput.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      addMsg("ai", "Ukuran gambar maksimal 4 MB.", "Multimodal • Validasi", true);
      imageInput.value = "";
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      addMsg("ai", "Gunakan gambar JPEG, PNG, atau WebP.", "Multimodal • Validasi", true);
      imageInput.value = "";
      return;
    }
    if (sending) return;
    sending = true;
    imageButton.disabled = true;
    setStatus("Menganalisis gambar...", "busy");
    const question = promptInput.value.trim() || "Jelaskan gambar ini dan hal penting yang terlihat.";
    addMsg("user", question + "\n[Gambar: " + file.name + "]", "Kamu • Gambar");
    const pending = addMsg("ai", "Sedang memahami gambar...", "NEILTzy AI • Vision");
    try {
      const image = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("File gambar tidak dapat dibaca."));
        reader.readAsDataURL(file);
      });
      const response = await fetch("/api/multimodal/image", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...tokenHeaders() },
        body: JSON.stringify({ image, question })
      });
      const data = await response.json().catch(() => ({}));
      pending.remove();
      if (!response.ok || !data.success) throw new Error(data.error || "Analisis gambar gagal.");
      addMsg("ai", data.response, "NEILTzy AI • " + data.model);
      promptInput.value = "";
      setStatus("Gambar selesai");
    } catch (error) {
      pending.remove();
      addMsg("ai", error.message || "Analisis gambar gagal.", "Multimodal • Error", true);
      setStatus("Error", "error");
    } finally {
      sending = false;
      imageButton.disabled = false;
      imageInput.value = "";
    }
  });

  audioInput.addEventListener("change", async () => {
    const file = audioInput.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      addMsg("ai", "Ukuran audio maksimal 6 MB.", "Multimodal • Validasi", true);
      audioInput.value = "";
      return;
    }
    if (sending) return;
    sending = true;
    audioButton.disabled = true;
    setStatus("Mengenali suara...", "busy");
    const pending = addMsg("ai", "Sedang mengubah suara menjadi teks...", "NEILTzy AI • Speech");
    try {
      const audio = await toBase64(file);
      const response = await fetch("/api/multimodal/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...tokenHeaders() },
        body: JSON.stringify({ audio, mimeType: file.type || "audio/mpeg" })
      });
      const data = await response.json().catch(() => ({}));
      pending.remove();
      if (!response.ok || !data.success) throw new Error(data.error || "Transkripsi audio gagal.");
      promptInput.value = data.transcript;
      addMsg("ai", "Hasil transkripsi:\n" + data.transcript + "\n\nTeks sudah dimasukkan ke kotak pesan. Periksa lalu tekan Kirim jika ingin melanjutkan percakapan.", "NEILTzy AI • " + data.model);
      setStatus("Suara menjadi teks");
      promptInput.focus();
    } catch (error) {
      pending.remove();
      addMsg("ai", error.message || "Transkripsi audio gagal.", "Multimodal • Error", true);
      setStatus("Error", "error");
    } finally {
      sending = false;
      audioButton.disabled = false;
      audioInput.value = "";
    }
  });
})();
/* === END NEILTzy MULTIMODAL INPUT === */


function resetSession() {
  conversationId = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
  conversationHistory = [];
  messagesEl.textContent = '';
  addMsg('ai', 'Sesi baru dimulai. Ketik perintahmu di kotak atas untuk melanjutkan.', 'NEILTzy AI 2027 • Sesi Baru');
  setStatus('Siap');
}

modeTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    modeTabs.forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    mode = tab.dataset.mode || 'chat';
    activeModeLabel.textContent = modeLabels[mode] || modeLabels.chat;
    promptInput.focus();
  });
});

clearThreadBtn.addEventListener('click', resetSession);
resetTopBtn.addEventListener('click', resetSession);

promptInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    if (!sending) chatForm.requestSubmit();
  }
});

chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (sending) return;
  const text = promptInput.value.trim();
  if (!text) return;

  sending = true;
  sendBtn.disabled = true;
  setStatus('Memproses...', 'busy');

  addMsg('user', text, `Kamu • ${mode.toUpperCase()}`);
  promptInput.value = '';

  const pending = addMsg('ai', 'Sedang menyusun balasan...', `NEILTzy AI • ${providerSelect.value}`);

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(localStorage.getItem('neiltzy_token')
          ? { 'Authorization': 'Bearer ' + localStorage.getItem('neiltzy_token') }
          : {})
      },
      body: JSON.stringify({
        message: text,
        mode,
        provider: providerSelect.value,
        conversationId,
        history: conversationHistory
      })
    });

    const raw = await res.text();
    let data = {};
    try {
      data = JSON.parse(raw);
    } catch {
      data = { reply: raw };
    }
    pending.remove();

    if (!res.ok) {
      addMsg('ai', data.error || data.message || `Error HTTP ${res.status}`, 'Sistem • Peringatan', true);
      setStatus('Error', 'error');
    } else {
      const reply = data.reply || data.response || data.message || data.text || 'Tidak ada balasan.';
      addMsg('ai', reply, `NEILTzy AI • ${data.provider || providerSelect.value}`);
      conversationHistory.push({ role: 'user', content: text }, { role: 'assistant', content: reply });
      conversationHistory = conversationHistory.slice(-20);
      setStatus('Siap');
    }
  } catch {
    pending.remove();
    addMsg('ai', 'Gagal menghubungi /api/chat. Periksa status deployment Worker.', 'Jaringan • Error', true);
    setStatus('Offline', 'error');
  } finally {
    sending = false;
    sendBtn.disabled = false;
    promptInput.focus();
  }
});



/* === FOOTER-TWO-COL-JS START === */
(function initNeltzyBottomFooter() {
  const heroHeading = document.querySelector(".hero h1");
  if (heroHeading && !heroHeading.dataset.aiColored) {
    heroHeading.innerHTML = heroHeading.innerHTML.replace(/\bAI\b/g, "<span class=\"neltzy-ai-accent\">AI</span>");
    heroHeading.dataset.aiColored = "1";
  }

  const oldFooter = document.getElementById("neltzyTwoColFooter");
  if (oldFooter) oldFooter.remove();
  const oldLayer = document.getElementById("neltzyBottomLayer");
  if (oldLayer) oldLayer.remove();

  const bottomLayer = document.createElement("div");
  bottomLayer.id = "neltzyBottomLayer";
  bottomLayer.className = "neltzy-bottom-layer";

  const footer = document.createElement("footer");
  footer.id = "neltzyTwoColFooter";
  footer.className = "neltzy-footer";

  footer.innerHTML = `
    <div class="neltzy-footer-col" id="neltzyFooterLeft">
      <h2 class="neltzy-brand-title">NEILTzy <span class="neltzy-ai-accent">AI</span></h2>

      <div class="neltzy-social-row" aria-label="Media sosial NEILTzy AI">
        <a class="neltzy-social-btn" href="#instagram" title="Instagram" aria-label="Instagram">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/></svg>
        </a>
        <a class="neltzy-social-btn" href="#tiktok" title="TikTok" aria-label="TikTok">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/></svg>
        </a>
        <a class="neltzy-social-btn" href="#youtube" title="YouTube" aria-label="YouTube">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="4"/><polygon points="10,9 15,12 10,15" fill="currentColor" stroke="none"/></svg>
        </a>
        <a class="neltzy-social-btn" href="#whatsapp" title="WhatsApp" aria-label="WhatsApp">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
        </a>
      </div>

      <div class="neltzy-badge-row" aria-label="Logo dan platform">
        <div class="neltzy-custom-logo-badge" title="NEILTzy">
          <img
            id="neltzyCustomMarkImg"
            src="/images/20250915_165244.png"
            alt=""
            onload="const fb=document.getElementById('neltzyMarkFallback');if(fb)fb.style.display='none';"
            onerror="this.remove();const fb=document.getElementById('neltzyMarkFallback');if(fb)fb.style.display='inline-flex';"
          />
          <span id="neltzyMarkFallback" style="display:inline-flex;align-items:center;" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 120 100" preserveAspectRatio="xMidYMid meet" fill="none">
              <polygon points="18,12 34,12 34,42 78,12 96,12 46,48 96,88 78,88 34,56 34,88 18,88" fill="#ffffff"/>
              <polygon points="40,24 64,46 40,68 40,56 51,46 40,36" fill="#34d399"/>
            </svg>
          </span>
        </div>
        <div class="neltzy-platform-chip" title="Google">
          <img
            class="neltzy-google-png-icon"
            src="/images/google-logo.png"
            alt=""
            loading="lazy"
            onerror="this.remove();if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';"
          />
          <span style="display:none;align-items:center;" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 24 24"><path fill="#4285F4" d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"/></svg>
          </span>
          <span>Google</span>
        </div>
        <div class="neltzy-platform-chip" title="AI Platform">
          <img
            class="neltzy-ai-url-icon"
            src="https://www.gstatic.com/images/branding/product/2x/gemini_48dp.png"
            alt=""
            loading="lazy"
            referrerpolicy="no-referrer"
            onerror="this.remove();if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';"
          />
          <span style="display:none;align-items:center;" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.1"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h6v6H9z"/></svg>
          </span>
          <span>AI Platform</span>
        </div>
      </div>

      

      <div class="neltzy-feedback-box">
        <div class="neltzy-feedback-header">
          <p class="neltzy-feedback-label">Berikan Kritik &amp; Saranmu ke :</p>
          <button type="button" class="neltzy-gmail-btn" id="neltzyOpenGmailBtn">
          <span>✉</span>
          <span>Daftarkan Gmail</span>
        </button>
        </div>
        <form id="neltzyGmailForm" hidden>
          <input
            type="email"
            class="neltzy-gmail-input"
            id="neltzyGmailInput"
            placeholder="nama@gmail.com"
            required
          />
          <button type="submit" class="neltzy-gmail-submit">Simpan</button>
        </form>
        <div id="neltzyGmailStatus" hidden style="font-size:0.82rem;color:#6ee7b7;text-align:left;"></div>
      </div>
    </div>

    <div class="neltzy-footer-col" id="neltzyFooterRight">
      <div class="neltzy-right-slot-label">Iklan &amp; Kerja Sama Developer</div>
      <div class="neltzy-right-slot-empty" id="neltzyRightSlotContent">
        Slot khusus iklan &amp; kerja sama antar-developer.
      </div>
    </div>
  `;

  bottomLayer.appendChild(footer);
  document.body.appendChild(bottomLayer);

  const openBtn = document.getElementById("neltzyOpenGmailBtn");
  const formEl = document.getElementById("neltzyGmailForm");
  const inputEl = document.getElementById("neltzyGmailInput");
  const statusEl = document.getElementById("neltzyGmailStatus");

  if (openBtn && formEl && inputEl) {
    openBtn.addEventListener("click", () => {
      formEl.hidden = !formEl.hidden;
      if (!formEl.hidden) inputEl.focus();
    });
  }

  if (formEl && inputEl && statusEl) {
    formEl.addEventListener("submit", (e) => {
      e.preventDefault();
      const email = String(inputEl.value || "").trim();
      if (!email) return;
      try {
        localStorage.setItem("neltzy_registered_gmail", email);
      } catch (_) {}
      statusEl.textContent = "Gmail terdaftar: " + email;
      statusEl.hidden = false;
      formEl.hidden = true;
      inputEl.value = "";
    });
  }
})();
/* === FOOTER-TWO-COL-JS END === */

/* === TOPBAR-AI-COLOR-JS START === */
(function syncTopbarAiColor() {
  const candidates = document.querySelectorAll(
    "header a, header span, header div, nav a, nav span, nav div, .topbar a, .topbar span, .topbar div, .brand a, .brand span, .brand div, [class*='brand'] a, [class*='brand'] span, [class*='header'] a, [class*='header'] span"
  );

  candidates.forEach((el) => {
    if (el.closest("#neltzyTwoColFooter") || el.closest(".hero")) return;
    if (el.children.length > 0) return;
    const raw = el.textContent || "";
    if (/\bNEILTzy\s+AI\b/.test(raw) && !el.dataset.topbarAiSynced) {
      el.innerHTML = raw.replace(
        /\bNEILTzy\s+AI\b/g,
        'NEILTzy <span class="neltzy-ai-accent" style="color:#34d399 !important;">AI</span>'
      );
      el.dataset.topbarAiSynced = "1";
    } else if (/^AI$/.test(raw.trim()) && el.parentElement && /NEILTzy/i.test(el.parentElement.textContent || "")) {
      el.classList.add("neltzy-ai-accent");
      el.style.setProperty("color", "#34d399", "important");
    }
  });
})();
/* === TOPBAR-AI-COLOR-JS END === */

/* === PROMO-SLIDER-JS START === */
(function initPromoSlider() {
  const slides = [
    { src: "/images/slides1.png", alt: "Auto • Smart Fallback: Calculate", title: "Auto • Smart Fallback: Calculate", desc: "Mekanisme pengalihan otomatis yang cerdas untuk perhitungan dan respons stabil." },
    { src: "/images/slides2.png", alt: "Gemini Engine", title: "Gemini Engine", desc: "Penalaran dan analisis kompleks untuk kebutuhan Coding." },
    { src: "/images/slides3.png", alt: "OpenAI Engine", title: "OpenAI Engine", desc: "Fleksibilitas pilihan model sesuai skenario kerja." },
    { src: "/images/slides4.png", alt: "Cloudflare AI", title: "Cloudflare AI", desc: "Terintegrasi langsung dengan infrastruktur edge Cloudflare." }
  ];

  function mountSlider() {
    if (document.getElementById("neltzyPromoSlider")) return;
    const anchor = document.querySelector("section.info-grid") || document.getElementById("messages") || document.querySelector("main");
    if (!anchor || !anchor.parentNode) return;

    
    if (!document.getElementById("neltzySliderMotionStyle")) {
      const st = document.createElement("style");
      st.id = "neltzySliderMotionStyle";
      st.textContent = `
        @keyframes neltzyKenBurns {
          0% { transform: scale(1) translate3d(0, 0, 0); }
          50% { transform: scale(1.07) translate3d(-1.5%, -1%, 0); }
          100% { transform: scale(1) translate3d(0, 0, 0); }
        }
        @keyframes neltzyGlowPulse {
          0%, 100% { box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(52, 211, 153, 0.16); }
          50% { box-shadow: 0 12px 32px rgba(0, 0, 0, 0.42), 0 0 18px rgba(52, 211, 153, 0.24); }
        }
        #neltzyPromoSlider {
          animation: neltzyGlowPulse 5s ease-in-out infinite;
        }
        #neltzyPromoSlider .neltzy-slide-img {
          will-change: transform;
          transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1), filter 0.35s ease;
        }
        #neltzyPromoSlider .neltzy-slide-img.is-active {
          animation: neltzyKenBurns 9s ease-in-out infinite;
        }
      `;
      document.head.appendChild(st);
    }
  
    const section = document.createElement("section");
    section.id = "neltzyPromoSlider";
    section.setAttribute("aria-label", "Promo Slider Fitur AI");
    section.style.cssText = "margin:16px 0;padding:12px;border-radius:16px;background:rgba(15,23,42,0.72);border:1px solid rgba(148,163,184,0.22);box-shadow:0 10px 28px rgba(0,0,0,0.28);";

    const grid = document.createElement("div");
    grid.style.cssText = "display:grid;grid-template-columns:1.15fr 0.85fr;gap:12px;align-items:stretch;";

    const stage = document.createElement("div");
    stage.style.cssText = "position:relative;overflow:hidden;border-radius:12px;aspect-ratio:16/9;background:#090d16;";

    const track = document.createElement("div");
    track.style.cssText = "display:flex;height:100%;transition:transform 0.35s ease;touch-action:pan-y;";

    slides.forEach((item) => {
      const slide = document.createElement("div");
      slide.style.cssText = "min-width:100%;height:100%;";
      const img = document.createElement("img");
      img.src = item.src;
      img.alt = item.alt;
      img.loading = "lazy";
      img.className = "neltzy-slide-img";
      img.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
      slide.appendChild(img);
      track.appendChild(slide);
    });

    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.textContent = "‹";
    prevBtn.style.cssText = "position:absolute;left:8px;top:50%;transform:translateY(-50%);width:30px;height:30px;border-radius:999px;border:1px solid rgba(255,255,255,0.25);background:rgba(2,6,23,0.72);color:#fff;font-size:18px;line-height:1;cursor:pointer;";

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.textContent = "›";
    nextBtn.style.cssText = "position:absolute;right:8px;top:50%;transform:translateY(-50%);width:30px;height:30px;border-radius:999px;border:1px solid rgba(255,255,255,0.25);background:rgba(2,6,23,0.72);color:#fff;font-size:18px;line-height:1;cursor:pointer;";

    stage.appendChild(track);
    stage.appendChild(prevBtn);
    stage.appendChild(nextBtn);

    const animBox = document.createElement("div");
    animBox.style.cssText = "position:relative;overflow:hidden;border-radius:12px;background:#090d16;border:1px solid rgba(52,211,153,0.28);min-height:120px;";
    const animMedia = document.createElement("img");
    animMedia.src = "/images/eaf9d218-6c69-478f-874b-688e8f3bca85.gif";
    animMedia.alt = "Animasi NeilTzy AI";
    animMedia.loading = "lazy";
    animMedia.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
    animBox.appendChild(animMedia);

    grid.appendChild(stage);
    grid.appendChild(animBox);

    const footerBar = document.createElement("div");
    footerBar.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:10px;flex-wrap:wrap;";
    const captionWrap = document.createElement("div");
    captionWrap.style.cssText = "min-width:0;flex:1;";
    const titleEl = document.createElement("div");
    titleEl.style.cssText = "font-weight:700;font-size:14px;color:#f8fafc;";
    const descEl = document.createElement("div");
    descEl.style.cssText = "font-size:12px;color:#cbd5e1;margin-top:2px;";
    captionWrap.appendChild(titleEl);
    captionWrap.appendChild(descEl);

    const dotsWrap = document.createElement("div");
    dotsWrap.style.cssText = "display:flex;gap:6px;align-items:center;";
    let index = 0;
    const dots = slides.map((_, idx) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.style.cssText = "width:8px;height:8px;border-radius:999px;border:none;padding:0;cursor:pointer;transition:all 0.2s ease;";
      dot.addEventListener("click", () => goTo(idx));
      dotsWrap.appendChild(dot);
      return dot;
    });

    const slideImgs = Array.from(track.querySelectorAll("img.neltzy-slide-img"));
    function goTo(nextIdx) {
      index = (nextIdx + slides.length) % slides.length;
      track.style.transform = `translateX(-${index * 100}%)`;
      titleEl.textContent = slides[index].title;
      descEl.textContent = slides[index].desc;
      slideImgs.forEach((im, i) => {
        if (i === index) im.classList.add("is-active");
        else {
          im.classList.remove("is-active");
          im.style.transform = "";
        }
      });
      dots.forEach((d, i) => {
        const active = i === index;
        d.style.width = active ? "20px" : "8px";
        d.style.background = active ? "#34d399" : "rgba(148,163,184,0.45)";
      });
    }

    let autoTimer = null;
    function startAutoSlide() {
      stopAutoSlide();
      autoTimer = setInterval(() => goTo(index + 1), 3500);
    }
    function stopAutoSlide() {
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
      }
    }

    prevBtn.addEventListener("click", () => { goTo(index - 1); startAutoSlide(); });
    nextBtn.addEventListener("click", () => { goTo(index + 1); startAutoSlide(); });
    dotsWrap.addEventListener("click", () => startAutoSlide());
    section.addEventListener("touchstart", stopAutoSlide, { passive: true });
    section.addEventListener("touchend", startAutoSlide, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopAutoSlide();
      else startAutoSlide();
    });
    startAutoSlide();

    footerBar.appendChild(captionWrap);
    footerBar.appendChild(dotsWrap);
    section.appendChild(grid);
    section.appendChild(footerBar);
    anchor.insertAdjacentElement("afterend", section);
    goTo(0);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountSlider);
  } else {
    mountSlider();
  }
})();
/* === PROMO-SLIDER-JS END === */

/* === PROMO-SLIDER-JS START === */
(function initPromoSlider() {
  const slides = [
    {
      src: "/images/slides1.png",
      alt: "Auto • Smart Fallback: Calculate",
      title: "Auto • Smart Fallback: Calculate",
      desc: "Mekanisme pengalihan otomatis yang cerdas untuk perhitungan dan respons stabil."
    },
    {
      src: "/images/slides2.png",
      alt: "Gemini Engine",
      title: "Gemini Engine",
      desc: "Penalaran dan analisis kompleks untuk kebutuhan Coding."
    },
    {
      src: "/images/slides3.png",
      alt: "OpenAI Engine",
      title: "OpenAI Engine",
      desc: "Fleksibilitas pilihan model sesuai skenario kerja."
    },
    {
      src: "/images/slides4.png",
      alt: "Cloudflare AI",
      title: "Cloudflare AI",
      desc: "Terintegrasi langsung dengan infrastruktur edge Cloudflare."
    }
  ];

  function mountSlider() {
    if (document.getElementById("neltzyPromoSlider")) return;

    const anchor =
      document.querySelector("section.info-grid") ||
      document.getElementById("messages") ||
      document.querySelector("main");
    if (!anchor || !anchor.parentNode) return;

    const section = document.createElement("section");
    section.id = "neltzyPromoSlider";
    section.setAttribute("aria-label", "Promo Slider Fitur AI");
    section.style.cssText =
      "margin:16px 0;padding:12px;border-radius:16px;background:rgba(15,23,42,0.72);border:1px solid rgba(148,163,184,0.22);box-shadow:0 10px 28px rgba(0,0,0,0.28);";

    const stage = document.createElement("div");
    stage.style.cssText =
      "position:relative;overflow:hidden;border-radius:12px;aspect-ratio:16/9;max-height:280px;background:#090d16;";

    const track = document.createElement("div");
    track.style.cssText =
      "display:flex;height:100%;transition:transform 0.35s ease;touch-action:pan-y;";

    slides.forEach((item) => {
      const slide = document.createElement("div");
      slide.style.cssText = "min-width:100%;height:100%;position:relative;";

      const img = document.createElement("img");
      img.src = item.src;
      img.alt = item.alt;
      img.loading = "lazy";
      img.style.cssText =
        "width:100%;height:100%;object-fit:cover;display:block;";

      slide.appendChild(img);
      track.appendChild(slide);
    });

    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.setAttribute("aria-label", "Slide sebelumnya");
    prevBtn.textContent = "‹";
    prevBtn.style.cssText =
      "position:absolute;left:10px;top:50%;transform:translateY(-50%);width:34px;height:34px;border-radius:999px;border:1px solid rgba(255,255,255,0.25);background:rgba(2,6,23,0.72);color:#fff;font-size:20px;line-height:1;cursor:pointer;";

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.setAttribute("aria-label", "Slide berikutnya");
    nextBtn.textContent = "›";
    nextBtn.style.cssText =
      "position:absolute;right:10px;top:50%;transform:translateY(-50%);width:34px;height:34px;border-radius:999px;border:1px solid rgba(255,255,255,0.25);background:rgba(2,6,23,0.72);color:#fff;font-size:20px;line-height:1;cursor:pointer;";

    stage.appendChild(track);
    stage.appendChild(prevBtn);
    stage.appendChild(nextBtn);

    const footerBar = document.createElement("div");
    footerBar.style.cssText =
      "display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:10px;flex-wrap:wrap;";

    const captionWrap = document.createElement("div");
    captionWrap.style.cssText = "min-width:0;flex:1;";

    const titleEl = document.createElement("div");
    titleEl.style.cssText =
      "font-weight:700;font-size:14px;color:#f8fafc;";

    const descEl = document.createElement("div");
    descEl.style.cssText =
      "font-size:12px;color:#cbd5e1;margin-top:2px;";

    captionWrap.appendChild(titleEl);
    captionWrap.appendChild(descEl);

    const dotsWrap = document.createElement("div");
    dotsWrap.style.cssText = "display:flex;gap:6px;align-items:center;";

    let index = 0;
    const dots = slides.map((_, idx) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.setAttribute("aria-label", `Ke slide ${idx + 1}`);
      dot.style.cssText =
        "width:8px;height:8px;border-radius:999px;border:none;padding:0;cursor:pointer;transition:all 0.2s ease;";
      dot.addEventListener("click", () => goTo(idx));
      dotsWrap.appendChild(dot);
      return dot;
    });

    function goTo(nextIdx) {
      index = (nextIdx + slides.length) % slides.length;
      track.style.transform = `translateX(-${index * 100}%)`;
      titleEl.textContent = slides[index].title;
      descEl.textContent = slides[index].desc;
      dots.forEach((d, i) => {
        const active = i === index;
        d.style.width = active ? "20px" : "8px";
        d.style.background = active ? "#34d399" : "rgba(148,163,184,0.45)";
      });
    }

    prevBtn.addEventListener("click", () => goTo(index - 1));
    nextBtn.addEventListener("click", () => goTo(index + 1));

    let startX = 0;
    track.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches && e.touches[0]) startX = e.touches[0].clientX;
      },
      { passive: true }
    );
    track.addEventListener(
      "touchend",
      (e) => {
        if (!e.changedTouches || !e.changedTouches[0]) return;
        const diff = e.changedTouches[0].clientX - startX;
        if (Math.abs(diff) > 36) {
          goTo(diff < 0 ? index + 1 : index - 1);
        }
      },
      { passive: true }
    );

    footerBar.appendChild(captionWrap);
    footerBar.appendChild(dotsWrap);

    section.appendChild(stage);
    section.appendChild(footerBar);

    anchor.insertAdjacentElement("afterend", section);
    goTo(0);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountSlider);
  } else {
    mountSlider();
  }
})();
/* === PROMO-SLIDER-JS END === */

/* === GUEST-QUOTA-JS START === */
(function initGuestQuotaFlow() {
  const GUEST_MSG_LIMIT = 10;
  const GUEST_SESSION_LIMIT = 3;
  const LOGGED_IN_MAX_SESSIONS = 15;
  const LOGGED_IN_SESSION_CHAR_LIMIT = 150000;
  const GUEST_STORAGE_KEY = "neiltzy_guest_ephemeral_state";
  const USER_SESSIONS_KEY = "neiltzy_user_sessions_list";

  function isLoggedIn() {
    return Boolean(
      window.__NEILTZY_USER__ ||
      localStorage.getItem("neiltzy_token") ||
      localStorage.getItem("auth_token") ||
      document.body.dataset.authenticated === "true"
    );
  }

  function getGuestState() {
    try {
      const raw = sessionStorage.getItem(GUEST_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { messagesUsed: 0, sessionsUsed: 1 };
  }

  function saveGuestState(state) {
    try {
      sessionStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function clearGuestEphemeralData() {
    if (isLoggedIn()) return;
    try {
      sessionStorage.removeItem(GUEST_STORAGE_KEY);
      const messagesEl = document.getElementById("messages") || document.querySelector(".messages");
      if (messagesEl) messagesEl.innerHTML = "";
    } catch (_) {}
  }

  window.addEventListener("pagehide", clearGuestEphemeralData);
  window.addEventListener("beforeunload", clearGuestEphemeralData);

  function openLoginPrompt(customTitle, customMessage) {
    let backdrop = document.getElementById("guestLoginModalBackdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "guestLoginModalBackdrop";
      backdrop.className = "guest-login-modal-backdrop";
      backdrop.innerHTML = `
        <div class="guest-login-modal" role="dialog" aria-modal="true">
          <h3 id="guestModalTitle"></h3>
          <p id="guestModalDesc"></p>
          <div class="guest-login-modal-actions">
            <button type="button" class="guest-btn-secondary" id="guestModalCloseBtn">Tutup</button>
            <button type="button" class="guest-btn-primary" id="guestModalLoginBtn">Login Sekarang</button>
          </div>
        </div>
      `;
      document.body.appendChild(backdrop);

      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop || e.target.id === "guestModalCloseBtn") {
          backdrop.classList.remove("is-open");
        }
      });

      backdrop.querySelector("#guestModalLoginBtn").addEventListener("click", () => {
        backdrop.classList.remove("is-open");
        // Reuse the existing NEILTzy authentication modal from every login entry point.
        const loginTrigger =
          document.querySelector("[data-open-login]") ||
          document.querySelector("#loginBtn, .login-btn, a[href*='login']") ||
          document.getElementById("authOpenBtn");
        if (loginTrigger) {
          loginTrigger.click();
        } else {
          const authBackdrop = document.getElementById("ntAuthBackdrop");
          if (authBackdrop) {
            authBackdrop.style.display = "flex";
          } else {
            const messages = document.getElementById("messages");
            if (messages) {
              const notice = document.createElement("p");
              notice.className = "guest-login-error";
              notice.textContent = "Form login belum tersedia. Muat ulang halaman dan coba lagi.";
              messages.prepend(notice);
            }
          }
        }
      });
    }

    backdrop.querySelector("#guestModalTitle").textContent =
      customTitle || "Kelonggaran Mode Tamu Habis";
    backdrop.querySelector("#guestModalDesc").textContent =
      customMessage ||
      "Mode tamu tidak menyimpan riwayat setelah website ditutup dan memiliki batas pemakaian terbatas. Login sekarang untuk melanjutkan obrolan, menyimpan riwayat, dan mendapatkan kuota 150.000 karakter per sesi (maksimal 15 sesi).";
    backdrop.classList.add("is-open");
  }

  function renderBanner() {
    if (isLoggedIn()) {
      const existing = document.getElementById("guestQuotaBanner");
      if (existing) existing.remove();
      return;
    }
    const messagesEl = document.getElementById("messages") || document.querySelector(".messages");
    if (!messagesEl || !messagesEl.parentNode) return;

    let banner = document.getElementById("guestQuotaBanner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "guestQuotaBanner";
      banner.className = "guest-quota-banner";
      messagesEl.parentNode.insertBefore(banner, messagesEl);
    }

    const st = getGuestState();
    const sisaPesan = Math.max(0, GUEST_MSG_LIMIT - st.messagesUsed);
    banner.innerHTML = `
      <span>Mode Tamu: sisa <strong>${sisaPesan}</strong>/10 pesan (riwayat terhapus saat website ditutup)</span>
      <button type="button" class="guest-quota-action" id="guestBannerLoginBtn">Login</button>
    `;
    const btn = banner.querySelector("#guestBannerLoginBtn");
    if (btn && !btn.dataset.bound) {
      btn.dataset.bound = "1";
      btn.addEventListener("click", () => openLoginPrompt());
    }
  }

  function getCurrentInputLength(form) {
    const input =
      (form && form.querySelector("textarea, input[type='text'], [contenteditable='true']")) ||
      document.querySelector("#chatInput, textarea, input[type='text']");
    if (!input) return 0;
    if (input.isContentEditable) return (input.textContent || "").trim().length;
    return (input.value || "").trim().length;
  }

  function trackAndCheckSessionCap(sessionId) {
    let sessions = [];
    try {
      sessions = JSON.parse(localStorage.getItem(USER_SESSIONS_KEY) || "[]");
      if (!Array.isArray(sessions)) sessions = [];
    } catch (_) {
      sessions = [];
    }
    if (!sessions.includes(sessionId)) {
      if (sessions.length >= LOGGED_IN_MAX_SESSIONS) {
        return false;
      }
      sessions.push(sessionId);
      try {
        localStorage.setItem(USER_SESSIONS_KEY, JSON.stringify(sessions));
      } catch (_) {}
    }
    return true;
  }

  function guardSubmit(event) {
    const form = event.currentTarget || document.querySelector("#chatForm, form.chat-form, form");
    if (!isLoggedIn()) {
      const st = getGuestState();
      if (st.messagesUsed >= GUEST_MSG_LIMIT || st.sessionsUsed > GUEST_SESSION_LIMIT) {
        event.preventDefault();
        event.stopPropagation();
        openLoginPrompt();
        return;
      }
      st.messagesUsed += 1;
      saveGuestState(st);
      renderBanner();
      return;
    }

    const activeSessionId =
      window.__NEILTZY_ACTIVE_SESSION__ ||
      localStorage.getItem("neiltzy_active_session") ||
      "default_session";

    if (!trackAndCheckSessionCap(activeSessionId)) {
      event.preventDefault();
      event.stopPropagation();
      alert(
        "Batas maksimal " +
          LOGGED_IN_MAX_SESSIONS +
          " sesi aktif per akun telah tercapai. Hapus atau tutup sesi lama terlebih dahulu."
      );
      return;
    }

    const key = "neiltzy_user_session_chars_" + activeSessionId;
    const usedChars = Number(sessionStorage.getItem(key) || "0");
    const nextChars = getCurrentInputLength(form);

    if (usedChars + nextChars > LOGGED_IN_SESSION_CHAR_LIMIT) {
      event.preventDefault();
      event.stopPropagation();
      const sisa = Math.max(0, LOGGED_IN_SESSION_CHAR_LIMIT - usedChars);
      alert(
        "Batas 150.000 karakter pada sesi ini telah tercapai (sisa " +
          sisa.toLocaleString() +
          " karakter). Silakan mulai sesi obrolan baru."
      );
      return;
    }
    sessionStorage.setItem(key, String(usedChars + nextChars));
  }

  function bindGuestGuard() {
    renderBanner();
    const form = document.querySelector("#chatForm, form.chat-form, form");
    if (form && !form.dataset.guestGuardBound) {
      form.dataset.guestGuardBound = "1";
      form.addEventListener("submit", guardSubmit, true);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindGuestGuard);
  } else {
    bindGuestGuard();
  }
})();
/* === GUEST-QUOTA-JS END === */
/* === MESSAGE-SCROLL-EXTEND-JS START === */
(function extendMessageScrollZone() {
  function applyScrollExtension() {
    const candidates = Array.from(
      document.querySelectorAll(
        "#messages, #chatMessages, .messages, .chat-messages, [data-messages]"
      )
    );
    const target =
      candidates.find((el) => el.scrollHeight > el.clientHeight) || candidates[0];

    if (target) {
      target.classList.add("neiltzy-scroll-zone-extended");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyScrollExtension);
  } else {
    applyScrollExtension();
  }
  setTimeout(applyScrollExtension, 500);
})();
/* === MESSAGE-SCROLL-EXTEND-JS END === */
/* === HERO-BG-SHARP-JS-START === */
(function applyHeroBackgroundSharpness() {
  function enhanceHero() {
    const headings = Array.from(document.querySelectorAll("h1, h2, .hero-title, .workspace-title"));
    const targetHeading = headings.find((el) =>
      /NEILTzy AI|Calculates*&s*Coding|Workspace/i.test(el.textContent || "")
    );

    let box = null;
    if (targetHeading) {
      let cur = targetHeading.parentElement;
      for (let i = 0; i < 4 && cur && cur !== document.body; i++) {
        const hasMedia = cur.querySelector("img, canvas, svg, video");
        const rect = cur.getBoundingClientRect();
        if (hasMedia && rect.height >= 120 && rect.height <= 650) {
          box = cur;
          break;
        }
        cur = cur.parentElement;
      }
    }

    if (!box) {
      box = document.querySelector(".hero, .hero-banner, .workspace-hero, [data-hero]");
    }

    if (box) {
      box.classList.add("neiltzy-hero-sharp-bg");
      const customBgUrl = window.__NEILTZY_HERO_BG_URL__ || localStorage.getItem("neiltzy_hero_bg_url");
      if (customBgUrl) {
        const bgImg = box.querySelector("img");
        if (bgImg) {
          bgImg.src = customBgUrl;
        } else {
          box.style.backgroundImage = `url("${customBgUrl}")`;
          box.style.backgroundSize = "cover";
          box.style.backgroundPosition = "center";
        }
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", enhanceHero);
  } else {
    enhanceHero();
  }
  setTimeout(enhanceHero, 400);
})();
/* === HERO-BG-SHARP-JS-END === */

(() => {
  const DEFAULT_TOP_IMG = "/images/hero.jpg";
  const TOP_IMG_STORAGE_KEY = "neiltzy_top_hero_img_url";
  // Atur posisi & skala di sini (misal: "center top", "center 20%", "50% 30%")
  const TOP_IMG_POS = "center top";
  const TOP_IMG_SCALE = 1;

  function getHeroBox() {
    return (
      document.querySelector(".neiltzy-hero-sharp-bg, .hero, .hero-banner, .workspace-hero, [data-hero]") ||
      document.querySelector("main > section, main > div")
    );
  }

  function getTopVisualTarget(box) {
    if (!box) return null;
    const img = box.querySelector("img");
    if (img) return img;
    const kids = Array.from(box.children).filter(
      (el) => el.id !== "neiltzy-top-img-btn" && el.type !== "file"
    );
    return kids[0] || box;
  }

  function applyTopHeroImage(url, saveToStorage = false) {
    if (!url) return;
    const box = getHeroBox();
    const target = getTopVisualTarget(box);
    if (!box || !target) return;

    window.__NEILTZY_TOP_HERO_IMG_URL__ = url;
    if (saveToStorage) {
      try {
        localStorage.setItem(TOP_IMG_STORAGE_KEY, url);
      } catch (e) {
        console.warn("Gagal menyimpan gambar ke localStorage:", e);
      }
    }

    if (target.tagName === "IMG") {
      target.src = url;
      target.style.width = "100%";
      target.style.objectFit = "cover";
      target.style.objectPosition = TOP_IMG_POS;
      target.style.transform = `scale(${TOP_IMG_SCALE})`;
    } else {
      target.style.backgroundImage = `url("${url}")`;
      target.style.backgroundSize = TOP_IMG_SCALE === 1 ? "cover" : `${TOP_IMG_SCALE * 100}% auto`;
      target.style.backgroundRepeat = "no-repeat";
      target.style.backgroundPosition = TOP_IMG_POS;
    }
  }

  function initTopHeroImage() {
    const chosen =
      window.__NEILTZY_TOP_HERO_IMG_URL__ ||
      localStorage.getItem(TOP_IMG_STORAGE_KEY) ||
      DEFAULT_TOP_IMG;
    applyTopHeroImage(chosen, false);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTopHeroImage);
  } else {
    initTopHeroImage();
  }
  setTimeout(initTopHeroImage, 500);
})();

(() => {
  const TITLE_IMG_URL = "/images/hero.jpg";
  const TITLE_IMG_POS = "center";
  const TITLE_IMG_SIZE = "cover";

  function applyCroppedTitleBg() {
    const hero =
      document.querySelector(".neiltzy-hero-sharp-bg, .hero, .hero-banner, .workspace-hero, [data-hero]") ||
      document.querySelector("main > section, main > div");
    const titleEl =
      (hero && hero.querySelector("h1, [data-title-bg], .workspace-title-bg")) ||
      document.querySelector("h1");
    if (!titleEl) return;

    titleEl.style.position = "relative";
    titleEl.style.display = "inline-block";
    titleEl.style.padding = "8px 14px";
    titleEl.style.borderRadius = "10px";
    titleEl.style.overflow = "hidden";
    titleEl.style.backgroundImage = `linear-gradient(rgba(5, 12, 16, 0.58), rgba(5, 12, 16, 0.68)), url("${TITLE_IMG_URL}")`;
    titleEl.style.backgroundSize = TITLE_IMG_SIZE;
    titleEl.style.backgroundPosition = TITLE_IMG_POS;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyCroppedTitleBg);
  } else {
    applyCroppedTitleBg();
  }
  setTimeout(applyCroppedTitleBg, 500);
})();

(() => {
  const DEFAULT_HERO_IMG = "/images/hero.jpg";

  function resetHeroToDefault() {
    window.__NEILTZY_HERO_BG_URL__ = DEFAULT_HERO_IMG;
    window.__NEILTZY_TOP_HERO_IMG_URL__ = DEFAULT_HERO_IMG;

    const heroBox =
      document.querySelector(".neiltzy-hero-sharp-bg, .hero, .hero-banner, .workspace-hero, [data-hero]") ||
      document.querySelector("main > section, main > div");
    if (!heroBox) return;

    const img = heroBox.querySelector("img");
    if (img) {
      img.src = DEFAULT_HERO_IMG;
      img.style.width = "";
      img.style.objectFit = "cover";
      img.style.objectPosition = "center";
      img.style.transform = "";
      img.style.filter = "";
    }

    heroBox.style.backgroundImage = `url("${DEFAULT_HERO_IMG}")`;
    heroBox.style.backgroundSize = "cover";
    heroBox.style.backgroundPosition = "center";
    heroBox.style.backgroundRepeat = "no-repeat";
    heroBox.style.filter = "";
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", resetHeroToDefault);
  } else {
    resetHeroToDefault();
  }
  setTimeout(resetHeroToDefault, 500);
})();

(() => {
  const BG_IMG_URL = "/images/hero.jpg";
  // Geser posisi gambar latar (X% Y%), misal: "center center", "50% 20%", "30% 50%"
  const BG_POSITION = "center center";
  // Ukuran latar: "cover", "contain", atau persentase seperti "100% auto"
  const BG_SIZE = "cover";

  function applyHeroBoxBackground() {
    const cleanPatch = document.getElementById("neiltzy-left-hero-patch");
    if (cleanPatch) cleanPatch.remove();
    const cleanImg = document.getElementById("neiltzy-clean-hero-img");
    if (cleanImg) cleanImg.remove();

    const heroBox =
      document.querySelector(".neiltzy-hero-sharp-bg, .hero, .hero-banner, .workspace-hero, [data-hero]") ||
      document.querySelector("main > section, main > div");
    if (!heroBox) return;

    window.__NEILTZY_HERO_BG_URL__ = BG_IMG_URL;
    window.__NEILTZY_TOP_HERO_IMG_URL__ = BG_IMG_URL;

    heroBox.style.backgroundImage = `url("${BG_IMG_URL}")`;
    heroBox.style.backgroundSize = BG_SIZE;
    heroBox.style.backgroundPosition = BG_POSITION;
    heroBox.style.backgroundRepeat = "no-repeat";
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyHeroBoxBackground);
  } else {
    applyHeroBoxBackground();
  }
  setTimeout(applyHeroBoxBackground, 500);
})();


/* === NEILTzy ACCOUNT AUTHENTICATION === */
(() => {
  const TOKEN_KEY = "neiltzy_token";
  const USER_KEY = "neiltzy_user";
  const style = document.createElement("style");
  style.textContent = `
    @keyframes ntAccountYahooMotion{0%,100%{transform:translateY(0) rotate(0deg)}22%{transform:translateY(-3px) rotate(-1.2deg)}48%{transform:translateY(1px) rotate(.6deg)}72%{transform:translateY(-1px) rotate(-.4deg)}}
    .nt-account-word{display:inline-block;color:#fff;font-size:1.04em;font-weight:900;letter-spacing:-.035em;text-transform:none;transform-origin:50% 80%;animation:ntAccountYahooMotion 2.8s ease-in-out infinite}
    @media(prefers-reduced-motion:reduce){.nt-account-word{animation:none}}
    .nt-auth-backdrop{position:fixed;inset:0;z-index:99999;display:none;flex-direction:column;align-items:center;justify-content:center;gap:clamp(24px,6vh,54px);padding:28px 20px;overflow-y:auto;background:radial-gradient(ellipse at 50% 8%,rgba(8,145,178,.14),transparent 42%),radial-gradient(ellipse at 90% 88%,rgba(5,150,105,.09),transparent 38%),linear-gradient(145deg,rgba(5,11,20,.66),rgba(9,24,39,.70) 54%,rgba(6,18,28,.66));backdrop-filter:blur(9px);-webkit-backdrop-filter:blur(9px)}
    .nt-auth-backdrop::before{content:"";position:fixed;inset:0;pointer-events:none;opacity:.18;background-image:linear-gradient(rgba(148,197,230,.10) 1px,transparent 1px),linear-gradient(90deg,rgba(148,197,230,.10) 1px,transparent 1px);background-size:34px 34px;mask-image:linear-gradient(180deg,#000,transparent 90%)}
    .nt-auth-card{position:relative;width:min(100%,460px);box-sizing:border-box;padding:clamp(26px,5vw,42px);border:1px solid rgba(103,232,249,.38);border-radius:26px;background:linear-gradient(150deg,rgba(18,35,54,.98),rgba(7,17,30,.99));color:#e8f1ff;box-shadow:0 34px 100px rgba(0,0,0,.58),0 0 38px rgba(8,145,178,.12),inset 0 1px 0 rgba(255,255,255,.13)}
    .nt-auth-card::before{content:"";position:absolute;inset:0 18% auto;height:1px;background:linear-gradient(90deg,transparent,rgba(103,232,249,.75),rgba(52,211,153,.65),transparent)}
    .nt-auth-portal-head{position:relative;z-index:1;width:min(100%,460px);display:flex;align-items:center;justify-content:space-between;color:#e8f4ff;font-size:13px;letter-spacing:.08em;text-transform:uppercase}
    .nt-auth-portal-brand{font-weight:900;letter-spacing:-.02em;font-size:17px;text-transform:none}
    .nt-auth-portal-brand span{color:#34d399}
    .nt-auth-portal-caption{color:#8ea7bd;font-size:10px;letter-spacing:.16em}
    .nt-auth-back{position:relative;z-index:1;width:min(100%,460px);color:#9fb5c9;font-size:13px;text-decoration:none}
    .nt-auth-back:hover{color:#67e8f9}
    .nt-auth-card h2{margin:0 0 8px;font-size:25px}.nt-auth-card p{color:#9aabc2;line-height:1.55;margin:0 0 20px}
    .nt-auth-card input{display:block;width:100%;box-sizing:border-box;margin:10px 0;padding:14px;border:1px solid #263b57;border-radius:11px;background:#07101e;color:#fff;font:inherit}
    .nt-auth-actions{display:flex;gap:10px;margin-top:16px}.nt-auth-actions button,.nt-auth-switch{border:0;border-radius:11px;padding:12px 16px;font:inherit;cursor:pointer}
    .nt-auth-primary{flex:1;background:#22c55e !important;background-image:none !important;color:#051309 !important;font-weight:800;border:1px solid rgba(134,239,172,.5) !important;animation:none !important;box-shadow:0 8px 22px rgba(34,197,94,.16) !important}.nt-auth-secondary{background:#17263b;color:#dcecff}
    .nt-auth-switch{padding:10px 0;background:transparent;color:#34d399}.nt-auth-error{min-height:20px;color:#fca5a5;font-size:13px}
    .nt-auth-user{font-size:12px;color:#93c5fd;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    /* Mobile-only authentication polish. Desktop workspace and login remain unchanged. */
    @media (max-width:640px){
      .nt-auth-backdrop{padding:24px 16px;gap:26px;align-items:center;background:radial-gradient(ellipse at 50% 8%,rgba(8,145,178,.12),transparent 42%),linear-gradient(145deg,rgba(5,11,20,.62),rgba(9,24,39,.68) 54%,rgba(6,18,28,.62));backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
      .nt-auth-card{width:100%;max-width:420px;box-sizing:border-box;padding:29px 23px 25px;border-radius:24px;border:1px solid rgba(103,232,249,.34);background:linear-gradient(155deg,#12243a 0%,#0a1728 68%,#081321 100%);box-shadow:0 24px 80px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,255,255,.09)}
      .nt-auth-portal-head,.nt-auth-back{width:100%;max-width:420px}
      .nt-auth-portal-caption{font-size:9px}
      .nt-auth-card h2{font-size:24px;letter-spacing:-.04em}
      .nt-auth-card p{font-size:13px;margin-bottom:22px}
      .nt-auth-card input{margin:12px 0;padding:15px 14px;border-radius:12px;font-size:16px}
      .nt-auth-actions{gap:9px;margin-top:18px}
      .nt-auth-actions button{min-height:46px}
      .nt-auth-primary{background:#22c55e !important;background-image:none !important;color:#051309 !important;animation:none !important;box-shadow:0 8px 22px rgba(34,197,94,.16) !important}
      .nt-auth-secondary{padding-inline:13px}
      .nt-auth-switch{min-height:42px;font-size:13px}
    }
  `;
  document.head.appendChild(style);

  /* === NEILTzy AUTH PORTAL REVIEW DESIGN === */
  const reviewAuthStyle = document.createElement("style");
  reviewAuthStyle.textContent = `
    .nt-auth-backdrop {
      gap: clamp(16px, 3.5vh, 30px) !important;
      padding: 24px 18px !important;
      background:
        radial-gradient(ellipse at 50% 4%, rgba(37,99,235,.24), transparent 43%),
        radial-gradient(ellipse at 90% 90%, rgba(14,165,233,.10), transparent 36%),
        linear-gradient(145deg, rgba(3,8,19,.96), rgba(7,18,36,.97) 54%, rgba(4,12,26,.98)) !important;
      backdrop-filter: blur(12px) !important;
      -webkit-backdrop-filter: blur(12px) !important;
    }
    .nt-auth-backdrop::before {
      opacity: .13 !important;
      background-size: 42px 42px !important;
      mask-image: linear-gradient(180deg,#000,transparent 86%) !important;
    }
    .nt-auth-portal-head {
      width: min(100%, 448px) !important;
      padding: 0 2px !important;
    }
    .nt-auth-portal-brand {
      color: #f8fbff !important;
      font-size: 19px !important;
      letter-spacing: -.045em !important;
    }
    .nt-auth-portal-brand span,
    #ntAuthTitle .neltzy-ai-accent {
      color: #60a5fa !important;
    }
    .nt-auth-portal-caption {
      color: #8ca9cc !important;
      font-size: 9px !important;
      letter-spacing: .18em !important;
    }
    .nt-auth-back {
      width: min(100%, 448px) !important;
      color: #a9bfdc !important;
      transition: color .18s ease !important;
    }
    .nt-auth-back:hover { color: #93c5fd !important; }
    .nt-auth-card {
      width: min(100%, 448px) !important;
      padding: clamp(25px, 5vw, 38px) !important;
      border: 1px solid rgba(96,165,250,.38) !important;
      border-radius: 22px !important;
      background: linear-gradient(155deg, rgba(17,34,59,.985), rgba(7,16,32,.995) 72%) !important;
      box-shadow: 0 28px 90px rgba(0,0,0,.62), 0 0 34px rgba(37,99,235,.13), inset 0 1px 0 rgba(255,255,255,.12) !important;
    }
    .nt-auth-card::before {
      background: linear-gradient(90deg,transparent,rgba(96,165,250,.9),rgba(191,219,254,.55),transparent) !important;
    }
    #ntAuthTitle {
      font-size: clamp(25px, 6vw, 30px) !important;
      letter-spacing: -.05em !important;
      margin-bottom: 10px !important;
    }
    .nt-auth-card > p {
      color: #a9bad1 !important;
      font-size: 13px !important;
      margin-bottom: 22px !important;
    }
    .nt-auth-card input {
      min-height: 48px !important;
      margin: 11px 0 !important;
      padding: 13px 15px !important;
      border: 1px solid rgba(125,158,198,.28) !important;
      border-radius: 12px !important;
      background: rgba(3,10,22,.82) !important;
      color: #f5f9ff !important;
      outline: none !important;
      transition: border-color .18s ease, box-shadow .18s ease !important;
    }
    .nt-auth-card input::placeholder { color: #7186a3 !important; }
    .nt-auth-card input:focus {
      border-color: rgba(96,165,250,.82) !important;
      box-shadow: 0 0 0 3px rgba(59,130,246,.13) !important;
    }
    .nt-auth-actions { gap: 10px !important; margin-top: 17px !important; }
    .nt-auth-actions button {
      min-height: 47px !important;
      border-radius: 12px !important;
      font-weight: 750 !important;
    }
    .nt-auth-primary {
      background: linear-gradient(135deg,#60a5fa,#2563eb) !important;
      color: #061326 !important;
      border: 1px solid rgba(191,219,254,.72) !important;
      box-shadow: 0 9px 24px rgba(37,99,235,.28), inset 0 1px 0 rgba(255,255,255,.35) !important;
    }
    .nt-auth-primary:hover { filter: brightness(1.08) !important; }
    .nt-auth-secondary {
      padding-inline: 17px !important;
      background: rgba(30,48,75,.86) !important;
      color: #d8e7fb !important;
      border: 1px solid rgba(125,158,198,.22) !important;
    }
    .nt-auth-switch {
      min-height: 42px !important;
      color: #93c5fd !important;
      font-weight: 650 !important;
    }
    .nt-auth-switch:hover { color: #dbeafe !important; }
    #ntGoogleRegisterArea {
      padding: 16px 14px 13px !important;
      border: 1px solid rgba(96,165,250,.22) !important;
      border-radius: 14px !important;
      background: rgba(9,24,45,.72) !important;
    }
    #ntGoogleRegisterArea p:first-child {
      margin: 0 0 12px !important;
      color: #c2d4eb !important;
      font-size: 12px !important;
    }
    #ntGoogleSignInButton { min-height: 44px !important; }
    #ntGoogleRegisterStatus {
      margin: 10px 0 0 !important;
      color: #93c5fd !important;
      font-size: 11px !important;
    }
    .nt-auth-error { color: #fda4af !important; font-size: 12px !important; }
    @media (max-width: 640px) {
      .nt-auth-backdrop { justify-content: center !important; gap: 18px !important; padding: 20px 15px !important; }
      .nt-auth-card { padding: 27px 21px 22px !important; border-radius: 20px !important; }
      .nt-auth-portal-caption { font-size: 8px !important; }
    }
    @media (prefers-reduced-motion: reduce) {
      .nt-auth-card *, .nt-auth-back { transition: none !important; }
    }
  `;
  document.head.appendChild(reviewAuthStyle);
  /* === END NEILTzy AUTH PORTAL REVIEW DESIGN === */

  const backdrop = document.createElement("div");
  backdrop.className = "nt-auth-backdrop";
  backdrop.id = "ntAuthBackdrop";
  backdrop.innerHTML = `
    <div class="nt-auth-portal-head">
      <div class="nt-auth-portal-brand">NEILTzy <span>AI</span></div>
      <div class="nt-auth-portal-caption">SECURE ACCOUNT PORTAL</div>
    </div>
    <a class="nt-auth-back" href="#" id="ntAuthBack">← Kembali ke Workspace</a>
    <main class="nt-auth-card" aria-labelledby="ntAuthTitle">
      <div id="ntAuthTitle" style="font-size:26px;line-height:1.2;letter-spacing:-.045em;color:#ffffff;font-weight:900;margin-bottom:14px">NEILTzy <span class="neltzy-ai-accent">AI</span> <span class="nt-account-word">Account!</span></div>
      <p id="ntAuthDescription">Masuk untuk melanjutkan ke ruang kerja.</p>
      <form id="ntAuthForm">
        <div id="ntGoogleRegisterArea" hidden style="margin:14px 0;text-align:center">
          <p style="color:#cbd5e1;font-size:13px">Verifikasi identitas Gmail melalui Google terlebih dahulu.</p>
          <div id="ntGoogleSignInButton" style="display:flex;justify-content:center;min-height:42px"></div>
          <p id="ntGoogleRegisterStatus" style="color:#93c5fd;font-size:12px"></p>
        </div>
        <input id="ntAuthEmail" type="email" autocomplete="email" placeholder="Alamat email" maxlength="254" required>
        <input id="ntAuthPassword" type="password" autocomplete="current-password" placeholder="Kata sandi NEILTzy (minimal 12 karakter)" minlength="12" maxlength="128" required>
        <div class="nt-auth-error" id="ntAuthError" role="status"></div>
        <div class="nt-auth-actions">
          <button class="nt-auth-primary" id="ntAuthSubmit" type="submit">Masuk</button>
          <button class="nt-auth-secondary" id="ntAuthClose" type="button">Tutup</button>
        </div>
      </form>
      <button class="nt-auth-switch" id="ntAuthToggle" type="button">Belum punya akun? Daftar</button>
    </main>`;
  document.body.appendChild(backdrop);

  /* === SIGNED-IN AI PORTAL DASHBOARD === */
  const dashboardStyle = document.createElement("style");
  dashboardStyle.textContent = `
    .nt-ai-dashboard{display:none;position:relative;isolation:isolate;max-width:1240px;width:calc(100% - 40px);margin:30px auto 64px;color:#eef7ff}
    .nt-ai-dashboard::before{content:"";position:absolute;inset:-24px -18px auto;height:280px;z-index:-1;pointer-events:none;background:radial-gradient(ellipse at 18% 0%,rgba(14,165,233,.16),transparent 62%),radial-gradient(ellipse at 85% 5%,rgba(16,185,129,.12),transparent 58%)}
    .nt-dash-welcome{padding:30px;border:1px solid rgba(125,211,252,.38);border-radius:22px;background:linear-gradient(145deg,rgba(20,39,59,.98),rgba(8,18,31,.98));box-shadow:0 24px 58px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.12)}
    .nt-dash-kicker{color:#6ee7b7;font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase}
    .nt-dash-welcome h1{margin:10px 0 8px;font-size:clamp(25px,4vw,38px);letter-spacing:-.045em;color:#f8fbff}
    .nt-dash-welcome p{margin:0;color:#b8cadb;line-height:1.65}
    .nt-dash-user{display:inline-flex;margin-top:17px;padding:7px 11px;border:1px solid rgba(103,232,249,.25);border-radius:999px;background:rgba(8,145,178,.12);color:#d9f5ff;font-size:12px}
    .nt-dash-section{margin-top:28px}
    .nt-dash-section-head{display:flex;align-items:end;justify-content:space-between;gap:12px;margin-bottom:14px}
    .nt-dash-section h2{margin:0;color:#f3f8ff;font-size:19px;letter-spacing:-.02em}
    .nt-dash-section-head p{margin:4px 0 0;color:#91a8bd;font-size:12px}
    .nt-dash-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
    .nt-dash-card{position:relative;min-height:150px;padding:19px;text-align:left;color:#edf7ff;border:1px solid rgba(125,211,252,.30);border-radius:17px;background:linear-gradient(150deg,rgba(24,43,63,.98),rgba(10,21,35,.98));box-shadow:0 13px 28px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.10);transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease}
    .nt-dash-card[data-mode]{cursor:pointer}
    .nt-dash-card[data-mode]:hover{transform:translateY(-3px);border-color:rgba(103,232,249,.68);box-shadow:0 18px 34px rgba(0,0,0,.34),0 0 22px rgba(14,165,233,.10),inset 0 1px 0 rgba(255,255,255,.14)}
    .nt-dash-card:disabled{opacity:.78;cursor:default}
    .nt-dash-icon{display:grid;place-items:center;width:38px;height:38px;margin-bottom:13px;border:1px solid rgba(103,232,249,.28);border-radius:12px;background:linear-gradient(145deg,rgba(8,145,178,.22),rgba(5,150,105,.16));font-size:18px}
    .nt-dash-card strong{display:block;font-size:15px;margin-bottom:6px}
    .nt-dash-card small{display:block;color:#a9bdcf;font-size:12px;line-height:1.5}
    .nt-dash-status{display:inline-flex;margin-top:12px;padding:4px 8px;border:1px solid rgba(52,211,153,.28);border-radius:999px;color:#86efac;background:rgba(5,150,105,.10);font-size:10px;font-weight:800;letter-spacing:.04em}
    .nt-dash-status.soon{color:#cbd5e1;border-color:rgba(148,163,184,.25);background:rgba(100,116,139,.12)}
    .nt-dash-chat-launch{display:flex;align-items:center;justify-content:space-between;gap:18px;margin-top:22px;padding:20px 22px;border:1px solid rgba(52,211,153,.38);border-radius:18px;background:linear-gradient(110deg,rgba(5,80,76,.42),rgba(8,38,59,.78));box-shadow:0 14px 32px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.1)}
    .nt-dash-chat-launch strong{display:block;font-size:16px}.nt-dash-chat-launch span{display:block;margin-top:4px;color:#b7d5df;font-size:12px}
    .nt-dash-open-chat{flex:0 0 auto;padding:11px 16px;border:1px solid rgba(167,243,208,.6);border-radius:11px;background:linear-gradient(135deg,#34d399,#10b981);color:#052519;font-weight:900;cursor:pointer}
    .nt-dashboard-nav{display:none}
    @media(max-width:760px){.nt-ai-dashboard{width:calc(100% - 24px);margin:18px auto 42px}.nt-dash-welcome{padding:22px 18px}.nt-dash-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.nt-dash-card{min-height:145px;padding:14px}.nt-dash-card strong{font-size:13px}.nt-dash-card small{font-size:11px}.nt-dash-chat-launch{align-items:flex-start;flex-direction:column}.nt-dash-open-chat{width:100%;min-height:44px}.nt-dash-section-head{align-items:flex-start;flex-direction:column}}
    @media(max-width:390px){.nt-dash-grid{grid-template-columns:1fr}.nt-dash-card{min-height:0}}
    @media(prefers-reduced-motion:reduce){.nt-dash-card{transition:none}}
  `;
  document.head.appendChild(dashboardStyle);
  const dashboard = document.createElement("section");
  dashboard.id = "ntAiDashboard";
  dashboard.className = "nt-ai-dashboard";
  dashboard.setAttribute("aria-label","Dashboard NEILTzy AI");
  dashboard.innerHTML = `
    <header class="nt-dash-welcome">
      <div class="nt-dash-kicker">NEILTzy AI • Multi-Engine Workspace</div>
      <h1>Selamat datang di pusat AI.</h1>
      <p>Semua ruang kerja dan perangkat AI tersusun dalam satu dashboard. Pilih alat yang tersedia untuk mulai bekerja.</p>
      <span class="nt-dash-user" id="ntDashUser">Akun aktif</span>
    </header>
    <section class="nt-dash-section">
      <div class="nt-dash-section-head"><div><h2>Ruang kerja utama</h2><p>Fitur inti yang sudah terhubung dengan workspace saat ini.</p></div></div>
      <div class="nt-dash-grid">
        <button class="nt-dash-card" type="button" data-mode="chat"><span class="nt-dash-icon">✦</span><strong>Chat Utama</strong><small>Mulai percakapan AI dari workspace desktop NEILTzy.</small><span class="nt-dash-status">TERSEDIA</span></button>
        <button class="nt-dash-card" type="button" data-mode="prompt"><span class="nt-dash-icon">⌘</span><strong>Prompt Generator</strong><small>Susun instruksi dan prompt dengan mode terfokus.</small><span class="nt-dash-status">TERSEDIA</span></button>
        <button class="nt-dash-card" type="button" data-mode="debug"><span class="nt-dash-icon">⌁</span><strong>Uji &amp; Debug</strong><small>Uji skenario, periksa logika, dan analisis hasil AI.</small><span class="nt-dash-status">TERSEDIA</span></button>
        <button class="nt-dash-card" type="button" data-mode="engine"><span class="nt-dash-icon">◈</span><strong>Multi-Engine Routing</strong><small>Pilih Auto, Gemini, OpenAI, atau Cloudflare AI dari toolbar chat.</small><span class="nt-dash-status">TERSEDIA</span></button>
        <button class="nt-dash-card" type="button" disabled><span class="nt-dash-icon">▤</span><strong>Riwayat &amp; Library</strong><small>Pusat percakapan tersimpan dan koleksi file.</small><span class="nt-dash-status soon">SEGERA HADIR</span></button>
        <button class="nt-dash-card" type="button" disabled><span class="nt-dash-icon">▧</span><strong>File &amp; Dokumen</strong><small>Ruang kerja untuk membaca dan mengolah dokumen.</small><span class="nt-dash-status soon">SEGERA HADIR</span></button>
      </div>
    </section>
    <section class="nt-dash-section">
      <div class="nt-dash-section-head"><div><h2>AI Studio &amp; perangkat lanjutan</h2><p>Katalog modul platform; modul yang belum aktif ditandai dengan jelas.</p></div></div>
      <div class="nt-dash-grid">
        <button class="nt-dash-card" type="button" disabled><span class="nt-dash-icon">✧</span><strong>Image Studio</strong><small>Ruang pembuatan dan pengolahan visual AI.</small><span class="nt-dash-status soon">SEGERA HADIR</span></button>
        <button class="nt-dash-card" type="button" disabled><span class="nt-dash-icon">▣</span><strong>Code Studio</strong><small>Bantuan coding, review, dan perbaikan proyek.</small><span class="nt-dash-status soon">SEGERA HADIR</span></button>
        <button class="nt-dash-card" type="button" disabled><span class="nt-dash-icon">◫</span><strong>Research &amp; Web</strong><small>Riset, pencarian referensi, dan rangkuman sumber.</small><span class="nt-dash-status soon">SEGERA HADIR</span></button>
        <button class="nt-dash-card" type="button" disabled><span class="nt-dash-icon">⌘</span><strong>Data &amp; Analytics</strong><small>Analisis data, tabel, dan visualisasi.</small><span class="nt-dash-status soon">SEGERA HADIR</span></button>
        <button class="nt-dash-card" type="button" disabled><span class="nt-dash-icon">◎</span><strong>Agent Workspace</strong><small>Alur kerja multi-langkah dan otomasi AI.</small><span class="nt-dash-status soon">SEGERA HADIR</span></button>
        <button class="nt-dash-card" type="button" disabled><span class="nt-dash-icon">⚙</span><strong>Pengaturan Platform</strong><small>Preferensi akun, tampilan, dan konfigurasi ruang kerja.</small><span class="nt-dash-status soon">SEGERA HADIR</span></button>
      </div>
    </section>
    <div class="nt-dash-chat-launch"><div><strong>Workspace Chat Desktop</strong><span>Buka antarmuka chat utama yang sudah ada, dengan tampilan desktop tetap dipertahankan dan layout responsif di HP.</span></div><button class="nt-dash-open-chat" type="button" data-mode="chat">Buka Workspace →</button></div>
  `;
  const page = document.querySelector("main.page");
  if (page && page.parentNode) page.parentNode.insertBefore(dashboard,page);
  const topActions = document.querySelector(".topbar-actions");
  const dashboardNav = document.createElement("button");
  dashboardNav.type = "button";
  dashboardNav.id = "ntDashboardNav";
  dashboardNav.className = "ghost-btn nt-dashboard-nav";
  dashboardNav.textContent = "Dashboard";
  if (topActions) topActions.insertBefore(dashboardNav,document.getElementById("authOpenBtn"));
  function openDashboard() {
    if (page) page.style.display = "none";
    dashboard.style.display = "block";
    window.scrollTo({top:0,behavior:"smooth"});
  }
  function openWorkspace(nextMode) {
    dashboard.style.display = "none";
    if (page) page.style.display = "";
    const targetMode = nextMode === "engine" ? "chat" : nextMode;
    const tab = document.querySelector('.mode-tab[data-mode="' + targetMode + '"]');
    if (tab) tab.click();
    if (nextMode === "engine" && providerSelect) providerSelect.focus();
    const workspace = document.getElementById("workspace");
    if (workspace) workspace.scrollIntoView({behavior:"smooth",block:"start"});
  }
  dashboard.addEventListener("click", event => {
    const action = event.target.closest("[data-mode]");
    if (action) openWorkspace(action.dataset.mode);
  });
  dashboardNav.addEventListener("click",openDashboard);
  /* === END SIGNED-IN AI PORTAL DASHBOARD === */

  const form = document.getElementById("ntAuthForm");
  const title = document.getElementById("ntAuthTitle");
  const description = document.getElementById("ntAuthDescription");
  const submit = document.getElementById("ntAuthSubmit");
  const toggle = document.getElementById("ntAuthToggle");
  const error = document.getElementById("ntAuthError");
  const password = document.getElementById("ntAuthPassword");
  const email = document.getElementById("ntAuthEmail");
  let mode = "login";

  function getUser() {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch { return null; }
  }
  function setSignedIn(user) {
    backdrop.style.display = "none";
    openDashboard();
    dashboardNav.style.display = "inline-flex";
    const dashUser = document.getElementById("ntDashUser");
    if (dashUser) dashUser.textContent = user?.email || "Akun aktif";
    let userLabel = document.getElementById("ntAuthUser");
    if (!userLabel) {
      userLabel = document.createElement("span");
      userLabel.id = "ntAuthUser";
      userLabel.className = "nt-auth-user";
      const top = document.querySelector(".topbar-actions");
      if (top) top.insertBefore(userLabel, document.getElementById("authOpenBtn"));
    }
    userLabel.textContent = user?.email || "Akun aktif";
    const button = document.getElementById("authOpenBtn");
    if (button) button.textContent = "Keluar";
  }
  function showSignedOut() {
    backdrop.style.display = "none";
    dashboard.style.display = "none";
    if (page) page.style.display = "";
    dashboardNav.style.display = "none";
    const userLabel = document.getElementById("ntAuthUser");
    if (userLabel) userLabel.remove();
    const button = document.getElementById("authOpenBtn");
    if (button) button.textContent = "Masuk / Daftar";
  }
  let googleRegistrationTicket = null;
  let googleIdentityReady = false;
  let googleButtonReady = false;
  const googleArea = document.getElementById("ntGoogleRegisterArea");
  const googleButton = document.getElementById("ntGoogleSignInButton");
  const googleStatus = document.getElementById("ntGoogleRegisterStatus");
  let googleClientId = null;

  async function setupGoogleRegistration() {
    if (googleButtonReady || !googleArea) return;
    googleArea.hidden = false;
    googleStatus.textContent = "Menghubungkan verifikasi Google...";
    try {
      const configResponse = await fetch("/api/auth/google/config");
      const config = await configResponse.json();
      if (!configResponse.ok || !config.clientId) throw new Error(config.error || "Google OAuth belum dikonfigurasi di Cloudflare.");
      googleClientId = config.clientId;
      if (!window.google?.accounts?.id) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://accounts.google.com/gsi/client";
          script.async = true;
          script.defer = true;
          script.onload = resolve;
          script.onerror = () => reject(new Error("Skrip Google gagal dimuat."));
          document.head.appendChild(script);
        });
      }
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async response => {
          googleStatus.textContent = "Memverifikasi akun Google...";
          try {
            const verified = await fetch("/api/auth", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "google-verify", credential: response.credential })
            });
            const result = await verified.json();
            if (!verified.ok || !result.success || !result.ticket) throw new Error(result.error || "Verifikasi Google gagal.");
            googleRegistrationTicket = result.ticket;
            googleIdentityReady = true;
            email.value = result.email;
            email.readOnly = true;
            email.hidden = false;
            password.hidden = false;
            password.required = true;
            submit.hidden = false;
            submit.disabled = false;
            submit.textContent = "Buat Kata Sandi NEILTzy";
            googleStatus.textContent = "Gmail terverifikasi. Sekarang buat kata sandi khusus NEILTzy.";
            password.focus();
          } catch (err) {
            googleStatus.textContent = err.message || "Verifikasi gagal.";
          }
        }
      });
      googleButton.innerHTML = "";
      window.google.accounts.id.renderButton(googleButton, {
        type: "standard", theme: "filled_black", size: "large",
        text: "signup_with", shape: "rectangular", width: 280
      });
      googleButtonReady = true;
      googleStatus.textContent = "";
    } catch (err) {
      googleStatus.textContent = err.message || "Google OAuth belum siap.";
    }
  }

  function setMode(next) {
    mode = next;
    const registering = mode === "register";
    googleRegistrationTicket = null;
    googleIdentityReady = false;
    description.textContent = registering
      ? "Daftar dengan Google, lalu buat kata sandi khusus untuk login NEILTzy."
      : "Masuk untuk melanjutkan ke ruang kerja.";
    submit.textContent = registering ? "Buat Kata Sandi NEILTzy" : "Masuk";
    toggle.textContent = registering ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar";
    password.autocomplete = registering ? "new-password" : "current-password";
    if (registering) {
      password.minLength = 12;
      password.placeholder = "Kata sandi NEILTzy (minimal 12 karakter)";
      password.hidden = true;
      password.required = false;
      email.hidden = true;
      email.readOnly = true;
      email.required = false;
      submit.hidden = true;
      googleArea.hidden = false;
      googleStatus.textContent = "";
      setupGoogleRegistration();
    } else {
      password.removeAttribute("minlength");
      password.placeholder = "Kata sandi";
      password.hidden = false;
      password.required = true;
      email.hidden = false;
      email.readOnly = false;
      email.required = true;
      submit.hidden = false;
      googleArea.hidden = true;
    }
    error.textContent = "";
  }
  toggle.addEventListener("click", () => setMode(mode === "login" ? "register" : "login"));
  const closeAuthView = () => { backdrop.style.display = "none"; };
  document.getElementById("ntAuthClose").addEventListener("click", closeAuthView);
  document.getElementById("ntAuthBack").addEventListener("click", event => {
    event.preventDefault();
    closeAuthView();
  });
  document.getElementById("authOpenBtn")?.addEventListener("click", () => {
    if (localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      showSignedOut();
      setMode("login");
    } else {
      backdrop.style.display = "flex";
    }
  });
  // Guest chat is intentionally public. Authentication only unlocks account features.
  form.addEventListener("submit", async event => {
    event.preventDefault();
    error.textContent = "";
    submit.disabled = true;
    submit.textContent = mode === "register" ? "Mendaftarkan..." : "Memeriksa...";
    try {
      const credentials = { email: email.value.trim(), password: password.value };
      if (mode === "register") {
        if (!googleIdentityReady || !googleRegistrationTicket) {
          throw new Error("Verifikasi akun Google terlebih dahulu.");
        }
        submit.textContent = "Membuat akun...";
        const registration = await fetch("/api/auth", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "google-complete",
            ticket: googleRegistrationTicket,
            password: password.value
          })
        });
        const result = await registration.json();
        if (!registration.ok || !result.success) throw new Error(result.error || "Pembuatan akun gagal.");
        googleRegistrationTicket = null;
        googleIdentityReady = false;
        password.value = "";
        password.hidden = false;
        email.readOnly = false;
        setMode("login");
        error.textContent = "Akun berhasil dibuat. Silakan masuk menggunakan Gmail dan kata sandi NEILTzy.";
        return;
      }
      const response = await fetch("/api/auth", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", ...credentials })
      });
      const result = await response.json();
      if (!response.ok || !result.success || !result.token) throw new Error(result.error || "Login gagal.");
      localStorage.setItem(TOKEN_KEY, result.token);
      localStorage.setItem(USER_KEY, JSON.stringify(result.user));
      setSignedIn(result.user);
      password.value = "";
      setMode("login");
      if (statusBadge) setStatus("Akun aktif");
    } catch (err) {
      error.textContent = err.message || "Tidak dapat menghubungi server.";
    } finally {
      submit.disabled = false;
      submit.textContent = mode === "register" ? "Daftar akun" : "Masuk";
    }
  });
  async function restoreSavedSession() {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      showSignedOut();
      return;
    }

    backdrop.style.display = "none";
    try {
      const response = await fetch("/api/auth", {
        method: "GET",
        headers: { "Authorization": "Bearer " + token }
      });
      const result = await response.json().catch(() => ({}));

      if (response.ok && result.success && result.user) {
        localStorage.setItem(USER_KEY, JSON.stringify(result.user));
        setSignedIn(result.user);
        if (statusBadge) setStatus("Akun aktif");
        return;
      }

      if (response.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        showSignedOut();
        error.textContent = "Sesi berakhir. Silakan masuk kembali.";
        return;
      }

      backdrop.style.display = "none";
      if (statusBadge) setStatus("Verifikasi akun tertunda", "error");
    } catch {
      // Keep the saved token during temporary network failures.
      backdrop.style.display = "none";
      if (statusBadge) setStatus("Koneksi akun terganggu", "error");
    }
  }

  restoreSavedSession();
})();


/* === NEILTzy-SCREEN-SIZE-CONTROL START === */
(function installScreenSizeControl() {
  const workspace = document.getElementById("workspace");
  const header = workspace?.querySelector(".thread-header");
  if (!workspace || !header || document.getElementById("ntScreenSizeWrap")) return;

  const wrap = document.createElement("div");
  wrap.id = "ntScreenSizeWrap";
  wrap.className = "nt-screen-size-wrap";
  wrap.innerHTML = `
    <button id="ntScreenSizeToggle" class="nt-screen-size-toggle" type="button"
      aria-label="Ukuran layar chat" aria-haspopup="true" aria-expanded="false"
      title="Ukuran layar chat">▣</button>
    <div id="ntScreenSizeMenu" class="nt-screen-size-menu" role="group"
      aria-label="Pilih ukuran layar" hidden>
      <button type="button" data-screen-size="small">Small <span>Standar</span></button>
      <button type="button" data-screen-size="medium">Medium <span>Setengah layar</span></button>
      <button type="button" data-screen-size="full">Full <span>Layar penuh</span></button>
    </div>`;
  const clearButton = header.querySelector("#clearThreadBtn");
  if (clearButton) header.insertBefore(wrap, clearButton);
  else header.appendChild(wrap);

  const toggle = wrap.querySelector("#ntScreenSizeToggle");
  const menu = wrap.querySelector("#ntScreenSizeMenu");
  const options = Array.from(menu.querySelectorAll("[data-screen-size]"));
  const key = "neiltzy_chat_screen_size";
  const valid = ["small", "medium", "full"];

  function applySize(size) {
    const selected = valid.includes(size) ? size : "small";
    workspace.dataset.screenSize = selected;
    try { localStorage.setItem(key, selected); } catch {}
    options.forEach(button => {
      const active = button.dataset.screenSize === selected;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    toggle.title = "Ukuran layar chat: " + selected;
    toggle.setAttribute("aria-label", "Ukuran layar chat: " + selected);
  }

  toggle.addEventListener("click", () => {
    const open = menu.hidden;
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  });
  options.forEach(button => button.addEventListener("click", () => {
    applySize(button.dataset.screenSize);
    menu.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    // Pusatkan workspace; bagian halaman di atas dan bawah tetap dapat digulir.
    requestAnimationFrame(() => workspace.scrollIntoView({ behavior: "smooth", block: "center" }));
  }));
  document.addEventListener("click", event => {
    if (!wrap.contains(event.target)) {
      menu.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      menu.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
    }
  });

  let saved = "small";
  try { saved = localStorage.getItem(key) || "small"; } catch {}
  applySize(saved);
})();
/* === NEILTzy-SCREEN-SIZE-CONTROL END === */


/* === NEILTzy-TRAP-EASTER-EGG START === */
(function installNeiltzyTrapEasterEgg() {
  const logo = document.querySelector(".neltzy-custom-logo-badge");
  if (!logo || document.getElementById("ntTrapOverlay")) return;

  let taps = 0;
  let resetTapTimer;
  logo.setAttribute("role", "button");
  logo.setAttribute("tabindex", "0");
  logo.setAttribute("aria-label", "Logo NEILTzy — tekan lima kali untuk kejutan");
  logo.style.cursor = "pointer";

  const style = document.createElement("style");
  style.id = "ntTrapStyles";
  style.textContent = `
    #ntTrapOverlay { position:fixed; inset:0; z-index:99999; display:none;
      align-items:center; justify-content:center; padding:20px;
      background:rgba(3,8,22,.88); backdrop-filter:blur(9px); }
    #ntTrapCard { width:min(420px,100%); padding:28px 22px; text-align:center;
      color:#f8fbff; border:1px solid rgba(100,190,255,.55); border-radius:22px;
      background:linear-gradient(145deg,#101d38,#07101f);
      box-shadow:0 0 38px rgba(40,150,255,.25); animation:ntTrapPop .28s ease-out; }
    #ntTrapFace { font-size:clamp(64px,18vw,92px); line-height:1.2;
      animation:ntTrapWiggle .55s ease-in-out infinite alternate; }
    #ntTrapCard h2 { margin:12px 0 8px; font-size:clamp(23px,6vw,30px); }
    #ntTrapCard p { margin:0 0 20px; color:#c7d9f5; }
    #ntTrapClose { border:0; border-radius:999px; padding:11px 22px;
      color:#07101f; background:#8bd5ff; font-weight:800; cursor:pointer; }
    @keyframes ntTrapPop { from { opacity:0; transform:scale(.88) } to { opacity:1; transform:scale(1) } }
    @keyframes ntTrapWiggle { from { transform:rotate(-8deg) scale(.96) } to { transform:rotate(8deg) scale(1.04) } }
    @media (prefers-reduced-motion:reduce) { #ntTrapFace { animation:none } #ntTrapCard { animation:none } }
  `;
  document.head.appendChild(style);

  const overlay = document.createElement("div");
  overlay.id = "ntTrapOverlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "ntTrapTitle");
  overlay.innerHTML = `
    <div id="ntTrapCard">
      <div id="ntTrapFace" aria-hidden="true">😹</div>
      <h2 id="ntTrapTitle">NANIIII?!</h2>
      <p>KEPO AMAT, KING! 🤣<br>Tenang… ini cuma easter egg NEILTzy.</p>
      <button id="ntTrapClose" type="button">Balik ke chat</button>
    </div>`;
  document.body.appendChild(overlay);

  function closeTrap() {
    overlay.style.display = "none";
    logo.focus();
  }
  function openTrap() {
    overlay.style.display = "flex";
    overlay.querySelector("#ntTrapClose").focus();
  }
  logo.addEventListener("click", () => {
    taps += 1;
    clearTimeout(resetTapTimer);
    if (taps >= 5) {
      taps = 0;
      openTrap();
    } else {
      resetTapTimer = setTimeout(() => { taps = 0; }, 2500);
    }
  });
  logo.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      logo.click();
    }
  });
  overlay.querySelector("#ntTrapClose").addEventListener("click", closeTrap);
  overlay.addEventListener("click", event => {
    if (event.target === overlay) closeTrap();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && overlay.style.display === "flex") closeTrap();
  });
})();
/* === NEILTzy-TRAP-EASTER-EGG END === */
