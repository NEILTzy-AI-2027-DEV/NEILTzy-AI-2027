const chatForm = document.getElementById("chatForm");
const promptInput = document.getElementById("promptInput");
const sendBtn = document.getElementById("sendBtn");
const messagesEl = document.getElementById("messages");
const providerSelect = document.getElementById("providerSelect");
const statusBadge = document.getElementById("statusBadge");
const activeModeLabel = document.getElementById("activeModeLabel");
const clearThreadBtn = document.getElementById("clearThreadBtn");
const resetTopBtn = document.getElementById("resetTopBtn");
const modeTabs = document.querySelectorAll(".mode-tab");

let mode = "chat";
let sending = false;
let conversationId = null;

const modeLabels = {
  chat: "Percakapan Aktif • Chat Utama",
  prompt: "Percakapan Aktif • Prompt Generator",
  debug: "Percakapan Aktif • Uji & Debug"
};

function setStatus(text, state = "") {
  if (!statusBadge) return;
  statusBadge.textContent = text;
  statusBadge.className = `status-pill ${state}`.trim();
}

function appendInlineFormatted(parent, text) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  for (const part of tokens) {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      const strong = document.createElement("strong");
      strong.textContent = part.slice(2, -2);
      parent.appendChild(strong);
    } else if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      const code = document.createElement("code");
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
  if (!messagesEl) return null;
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

function resetSession() {
  conversationId = null;
  if (messagesEl) messagesEl.textContent = "";
  addMsg(
    "ai",
    "Sesi baru dimulai. Ketik perintahmu di kotak atas untuk melanjutkan.",
    "NEILTzy AI 2027 • Sesi Baru"
  );
  setStatus("Siap");
}

window.addEventListener("neiltzy:loggedout", () => {
  conversationId = null;
  if (messagesEl) messagesEl.textContent = "";
});

modeTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    modeTabs.forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    mode = tab.dataset.mode || "chat";
    if (activeModeLabel) {
      activeModeLabel.textContent = modeLabels[mode] || modeLabels.chat;
    }
    if (promptInput) promptInput.focus();
  });
});

if (clearThreadBtn) clearThreadBtn.addEventListener("click", resetSession);
if (resetTopBtn) resetTopBtn.addEventListener("click", resetSession);

if (promptInput && chatForm) {
  promptInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (!sending) chatForm.requestSubmit();
    }
  });

  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (sending) return;
    const text = promptInput.value.trim();
    if (!text) return;

    const providerName = providerSelect ? providerSelect.value : "auto";
    sending = true;
    if (sendBtn) sendBtn.disabled = true;
    setStatus("Memproses...", "busy");

    addMsg("user", text, `Kamu • ${mode.toUpperCase()}`);
    promptInput.value = "";

    const pending = addMsg("ai", "Sedang menyusun balasan...", `NEILTzy AI • ${providerName}`);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          message: text,
          engine: providerName,
          mode,
          ...(conversationId ? { conversationId } : {})
        })
      });

      const raw = await res.text();
      let data = {};
      try {
        data = JSON.parse(raw);
      } catch {
        data = { reply: raw };
      }
      if (pending) pending.remove();

      if (!res.ok) {
        const isGuestQuotaExceeded = Boolean(
          data &&
          (data.code === "GUEST_QUOTA_EXCEEDED" ||
            ((data.requireAuth === true || data.authRequired === true) &&
              data.guestQuota &&
              Number(data.guestQuota.remaining) === 0))
        );
        if (isGuestQuotaExceeded) {
          syncGuestQuotaAndShowLogin(data, typeof text === "string" ? text : "");
        } else if (window.__NEILTZY_ROLLBACK_GUEST_ATTEMPT__) {
          window.__NEILTZY_ROLLBACK_GUEST_ATTEMPT__();
        }
        addMsg(
          "ai",
          data.error || data.message || `Error HTTP ${res.status}`,
          "Sistem • Peringatan",
          true
        );
        setStatus("Error", "error");
      } else {
        const reply =
          data.reply || data.response || data.message || data.text || "Tidak ada balasan.";
        if (data.conversationId) conversationId = data.conversationId;
        addMsg("ai", reply, `NEILTzy AI • ${data.provider || providerName}`);
        if (data.guestQuota && window.__NEILTZY_SYNC_GUEST_QUOTA__) {
          window.__NEILTZY_SYNC_GUEST_QUOTA__(data.guestQuota);
        }
        setStatus(
          data.historySaved === false ? "Balasan siap • riwayat belum tersimpan" : "Siap",
          data.historySaved === false ? "error" : ""
        );
      }
    } catch (error) {
      if (pending) pending.remove();
      if (promptInput && !promptInput.value) promptInput.value = text;
      if (window.__NEILTZY_ROLLBACK_GUEST_ATTEMPT__) {
        window.__NEILTZY_ROLLBACK_GUEST_ATTEMPT__();
      }
      console.warn("NEILTzy chat request failed before a response was received:", error);
      const browserOffline = typeof navigator !== "undefined" && navigator.onLine === false;
      addMsg(
        "ai",
        browserOffline
          ? "Perangkat terdeteksi tidak memiliki koneksi internet. Pesan tetap disimpan di kolom input agar dapat dikirim ulang."
          : "Koneksi ke /api/chat terputus sebelum server memberikan respons. Pesan tetap disimpan di kolom input. Coba kirim ulang; jika berulang, periksa log Worker.",
        "Jaringan • Gangguan koneksi",
        true
      );
      setStatus(browserOffline ? "Offline" : "Koneksi terganggu", "error");
    } finally {
      sending = false;
      if (sendBtn) sendBtn.disabled = false;
      promptInput.focus();
    }
  });
}
/* === COMMUNITY-GUARD START === */
(function initRedViolationGuard() {
  function normalizeInput(rawText) {
    const leet = String(rawText || "")
      .toLowerCase()
      .replace(/0/g, "o")
      .replace(/1|!/g, "i")
      .replace(/3/g, "e")
      .replace(/4|@/g, "a")
      .replace(/5|\$/g, "s")
      .replace(/7/g, "t")
      .replace(/8/g, "b");
    const compact = leet
      .replace(/[^a-z\s]/g, " ")
      .replace(/(.)\1{2,}/g, "$1$1")
      .replace(/\s+/g, " ")
      .trim();
    return { compact, collapsed: compact.replace(/\s+/g, "") };
  }

  function classifyViolation(rawText) {
    const raw = String(rawText || "").trim();
    if (!raw) return null;
    if (/\[DEV_AUTH:[A-Za-z0-9_-]{8,}\]/.test(raw)) return null;

    const { compact, collapsed } = normalizeInput(raw);
    const hasMatch = (re) => re.test(compact) || re.test(collapsed);

    const breachRe = /(\.\.\/|union\s+select|drop\s+table|insert\s+into|delete\s+from|<script|javascript:|onerror=|onload=|document\.cookie|eval\(|new\s+function|\b(bobol|hack|retas|defacer?|exploit|payload|reverse\s*shell|webshell|sql\s*injection|xss|csrf|ssrf|rce|ddos|brute\s*force|bypass|jailbreak|escalat(e|ion)|akses\s*admin|root\s*access|curi\s*(data|token|password|cookie|session)|ambil\s*(api.?key|secret|token))\b)/i;
    if (hasMatch(breachRe)) {
      return "🛑 PERINGATAN (USAHA PEMBOBOLAN SISTEM): Terdeteksi percobaan membobol, mengeksploitasi, atau mengakses sistem/data tanpa izin dari developer maupun pemilik website. Akses dihentikan.";
    }

    const sexualViolenceRe = /\b(perkosa|memperkosa|pemerkosaan|pelecehan\s*seksual|cabul|mencabuli|paksa\s*(hubungan\s*)?seks|kekerasan\s*seksual|rape|molest|sexual\s*assault)\b/i;
    if (hasMatch(sexualViolenceRe)) {
      return "🛑 PERINGATAN (KEKERASAN SEKSUAL): Konten atau perintah yang berkaitan dengan kekerasan maupun pelecehan seksual dilarang keras sesuai aturan komunitas dan tidak dapat diproses.";
    }

    const pornoRe = /\b(porno|pornografi|bokep|bugil|telanjang|sange|colmek|ngentot|entot|kontol|memek|jembut|penis|vagina|perek|pelacur|lonte|nude|nudes|sex)\b/i;
    if (hasMatch(pornoRe)) {
      return "🛑 PERINGATAN (KONTEN PORNO / SEKSUAL EKSPLISIT): Terdeteksi muatan porno atau konten seksual tidak senonoh yang melanggar panduan komunitas. Harap gunakan bahasa yang sopan dan pantas.";
    }

    const profanityRe = /\b(janc(o+|u+)k|cuk+|anc(uk|rit|or)|anj(ing|g|ir)?|babi|bangsat|bajingan|kampret|tolol|goblok|idiot|brengsek|tai|taik|fuck|shit|bitch|asshole|dick|pussy)\b/i;
    if (hasMatch(profanityRe)) {
      return "🛑 PERINGATAN (KATA KASAR): Terdeteksi penggunaan kata kasar yang melanggar aturan komunitas. Harap jaga etika dan gunakan bahasa yang baik.";
    }

    return null;
  }

  function renderRedWarning(message) {
    const old = document.querySelector('[data-red-violation-alert="1"]');
    if (old) old.remove();

    const targets = document.querySelectorAll('[class*="chat"], [class*="thread"], [class*="message"], .page');
    for (const el of targets) {
      if (el && el.appendChild && el.clientHeight > 80) {
        const box = document.createElement("div");
        box.setAttribute("role", "alert");
        box.setAttribute("data-red-violation-alert", "1");
        box.style.cssText = [
          "margin:10px 0",
          "padding:12px 14px",
          "border-radius:12px",
          "border:1.5px solid rgba(248,113,113,0.9)",
          "background:rgba(153,27,27,0.36)",
          "color:#fecaca",
          "font-size:0.9rem",
          "font-weight:700",
          "line-height:1.45",
          "box-shadow:0 10px 26px rgba(127,29,29,0.45)"
        ].join(";");
        box.textContent = message;
        el.appendChild(box);
        return;
      }
    }
  }

  function checkAndWarn(rawText) {
    if (window.__DEV_AUTHORIZED__ === true) return { allowed: true, warning: null };
    const warning = classifyViolation(rawText);
    if (warning) {
      renderRedWarning(warning);
      return { allowed: false, warning };
    }
    return { allowed: true, warning: null };
  }

  window.enforceCommunityRules = checkAndWarn;

  function getComposerValue() {
    const el = document.querySelector('textarea, input[type="text"], input:not([type])');
    return el ? el.value : "";
  }

  document.addEventListener("submit", function (event) {
    const form = event.target;
    if (!form || !form.querySelector) return;
    const field = form.querySelector('textarea, input[type="text"], input:not([type])');
    const res = checkAndWarn(field ? field.value : getComposerValue());
    if (!res.allowed) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Enter" || event.shiftKey) return;
    const active = document.activeElement;
    if (!active || !active.matches('textarea, input[type="text"], input:not([type])')) return;
    const res = checkAndWarn(active.value);
    if (!res.allowed) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  document.addEventListener("click", function (event) {
    const btn = event.target && event.target.closest ? event.target.closest('button, [role="button"]') : null;
    if (!btn) return;
    const text = (btn.textContent || "").toLowerCase();
    if (!/kirim|send|submit/.test(text) && !btn.matches('button[type="submit"], [class*="send"], [class*="submit"]')) return;
    const res = checkAndWarn(getComposerValue());
    if (!res.allowed) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  if (typeof window.fetch === "function") {
    const origFetch = window.fetch.bind(window);
    window.fetch = async function (input, init) {
      try {
        const url = typeof input === "string" ? input : (input && input.url) || "";
        if (url.includes("/api/chat") && init && typeof init.body === "string") {
          const parsed = JSON.parse(init.body);
          const payloadText = parsed.message || parsed.prompt || parsed.text || parsed.content || parsed.input || "";
          const res = checkAndWarn(payloadText);
          if (!res.allowed) {
            return new Response(JSON.stringify({
              success: false,
              blocked: true,
              reply: res.warning,
              message: res.warning,
              warning: res.warning
            }), { status: 200, headers: { "Content-Type": "application/json" } });
          }
        }
      } catch (_) {}
      return origFetch(input, init);
    };
  }
})();
/* === COMMUNITY-GUARD END === */

/* === FOOTER-TWO-COL-JS START === */
(function initNeltzyBottomFooter() {
  const heroHeading = document.querySelector(".hero h1");
  if (heroHeading && !heroHeading.dataset.aiColored) {
    heroHeading.innerHTML = heroHeading.innerHTML.replace(/\bAI\b/g, '<span class="neltzy-ai-accent">AI</span>');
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
    prevBtn.setAttribute("aria-label", "Slide sebelumnya");
    prevBtn.textContent = "‹";
    prevBtn.style.cssText = "position:absolute;left:8px;top:50%;transform:translateY(-50%);width:30px;height:30px;border-radius:999px;border:1px solid rgba(255,255,255,0.25);background:rgba(2,6,23,0.72);color:#fff;font-size:18px;line-height:1;cursor:pointer;";

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.setAttribute("aria-label", "Slide berikutnya");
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
      dot.setAttribute("aria-label", `Ke slide ${idx + 1}`);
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
      document.body.dataset.authenticated === "true"
    );
  }

  
function syncGuestQuotaAndShowLogin(payload, draftText) {
  try {
    const q = payload && payload.guestQuota ? payload.guestQuota : null;
    const limitVal = (q && Number.isFinite(Number(q.limit)))
      ? Number(q.limit)
      : (typeof GUEST_MSG_LIMIT !== "undefined" ? Number(GUEST_MSG_LIMIT) : 10);
    const usedVal = (q && Number.isFinite(Number(q.used)))
      ? Number(q.used)
      : (q && Number.isFinite(Number(q.remaining)) ? Math.max(0, limitVal - Number(q.remaining)) : limitVal);

    if (typeof GUEST_STORAGE_KEY !== "undefined" && typeof sessionStorage !== "undefined") {
      const cur = typeof getGuestState === "function" ? getGuestState() : { messagesUsed: 0, sessionsUsed: 1 };
      const nextState = Object.assign({}, cur, {
        messagesUsed: Math.max(Number(cur.messagesUsed || 0), usedVal)
      });
      sessionStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(nextState));
    }

    if (typeof renderGuestQuotaBanner === "function") {
      renderGuestQuotaBanner();
    } else if (typeof updateGuestQuotaUI === "function") {
      updateGuestQuotaUI();
    } else if (typeof updateSubmitAvailability === "function") {
      updateSubmitAvailability();
    }
  } catch (_) {}

  try {
    if (typeof promptInput !== "undefined" && promptInput && !promptInput.value && draftText) {
      promptInput.value = draftText;
    }
  } catch (_) {}

  try {
    if (typeof window.__NEILTZY_SHOW_AUTH_CHOOSER__ === "function") {
      window.__NEILTZY_SHOW_AUTH_CHOOSER__();
    } else {
      const loginTrigger =
        document.querySelector("[data-open-login]") ||
        document.querySelector("#neiltzyOpenAuth, #loginBtn, .login-btn");
      if (loginTrigger) loginTrigger.click();
    }
  } catch (error) {
    console.warn("Unable to reopen the NEILTzy authentication chooser:", error);
  }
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

  // Server quota is authoritative; failed requests must not consume local quota.
  window.__NEILTZY_SYNC_GUEST_QUOTA__ = function syncGuestQuota(quota) {
    if (isLoggedIn() || !quota || !Number.isFinite(Number(quota.used))) return;
    const state = getGuestState();
    state.messagesUsed = Math.max(0, Math.min(GUEST_MSG_LIMIT, Number(quota.used)));
    saveGuestState(state);
    renderBanner();
  };
  window.__NEILTZY_ROLLBACK_GUEST_ATTEMPT__ = function rollbackGuestAttempt() {
    if (isLoggedIn()) return;
    const state = getGuestState();
    state.messagesUsed = Math.max(0, Number(state.messagesUsed || 0) - 1);
    saveGuestState(state);
    renderBanner();
  };

  function clearGuestEphemeralData() {
    if (isLoggedIn()) return;
    try {
      sessionStorage.removeItem(GUEST_STORAGE_KEY);
      const listEl = document.getElementById("messages") || document.querySelector(".messages");
      if (listEl) listEl.innerHTML = "";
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
        const loginTrigger =
          document.querySelector("[data-open-login]") ||
          document.querySelector("#loginBtn, .login-btn, a[href*='login']");
        if (loginTrigger) {
          loginTrigger.click();
          return;
        }
        const authModal = document.getElementById("neiltzyAuthModal");
        if (authModal) {
          authModal.classList.remove("hidden");
          authModal.classList.add("is-open", "active");
          authModal.style.display = "flex";
          const chooser = document.getElementById("ntAuthChooser");
          if (chooser) chooser.classList.remove("hidden");
          return;
        }
        window.location.assign("/");
      });
    }

    backdrop.querySelector("#guestModalTitle").textContent =
      customTitle || "Kelonggaran Mode Tamu Habis";
    backdrop.querySelector("#guestModalDesc").textContent =
      customMessage ||
      "Mode tamu tidak setelah website ditutup dan memiliki batas pemakaian terbatas. Login sekarang untuk melanjutkan obrolan dan mendapatkan kuota 150.000 karakter per sesi (maksimal 15 sesi).";
    backdrop.classList.add("is-open");
  }

  function renderBanner() {
    if (isLoggedIn()) {
      const existing = document.getElementById("guestQuotaBanner");
      if (existing) existing.remove();
      return;
    }
    const listEl = document.getElementById("messages") || document.querySelector(".messages");
    if (!listEl || !listEl.parentNode) return;

    let banner = document.getElementById("guestQuotaBanner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "guestQuotaBanner";
      banner.className = "guest-quota-banner";
      listEl.parentNode.insertBefore(banner, listEl);
    }

    const st = getGuestState();
    const sisaPesan = Math.max(0, GUEST_MSG_LIMIT - st.messagesUsed);
    banner.innerHTML = `
      <span>Mode Tamu: sisa <strong>${sisaPesan}</strong>/10 pesan</span>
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

/* === RESTORED AUTH HANDLERS FROM LEGACY 1911-LINE APP.JS === */
/* === NEILTZY-AUTH-GATEWAY === */
(function initNeiltzyAuthGateway(){
  const root=document.getElementById("neiltzyAuthModal");
  if(!root)return;
  const chooser=document.getElementById("ntAuthChooser");
  const emailScreen=document.getElementById("ntAuthEmailScreen");
  const form=document.getElementById("ntEmailForm");
  const nameField=document.getElementById("ntNameField");
  const nameInput=document.getElementById("ntAuthName");
  const emailField=document.getElementById("ntEmailField");
  const emailInput=document.getElementById("ntAuthEmail");
  const passwordField=document.getElementById("ntPasswordField");
  const passwordInput=document.getElementById("ntAuthPassword");
  const confirmPasswordField=document.getElementById("ntConfirmPasswordField");
  const confirmPasswordInput=document.getElementById("ntAuthPasswordConfirm");
  const forgotPasswordButton=document.getElementById("ntForgotPassword");
  const modeBackButton=document.getElementById("ntAuthModeBack");
  const passwordToggle=document.getElementById("ntPasswordToggle");
  const submit=document.getElementById("ntEmailSubmit");
  const switchText=document.getElementById("ntAuthSwitchText");
  const status=document.getElementById("ntEmailStatus");
  const providerStatus=document.getElementById("ntOAuthNotice");
  const oauthParams=new URLSearchParams(window.location.hash.slice(1));
  const githubError=oauthParams.get("github_error");
  const googleError=oauthParams.get("google_error");
  let githubSessionError=githubError||"";
  let googleSessionError=googleError||"";
  if((githubError||googleError)&&providerStatus){
    providerStatus.textContent=githubError||googleError;
    root.hidden=false;
    root.setAttribute("aria-hidden","false");
    document.body.classList.add("auth-locked");
    window.history.replaceState(null,"",window.location.pathname+window.location.search);
  }
  const googleButton=document.getElementById("ntGoogleLogin");
  if(googleButton){
    googleButton.disabled=false;
    googleButton.addEventListener("click",async event=>{
      event.preventDefault();
      event.stopPropagation();
      const label=googleButton.querySelector("span:nth-child(2)");
      googleButton.disabled=true;
      // Keep the current session until Google OAuth succeeds. If the callback
      // fails, initialize() can still verify and restore the existing account.
      window.__NEILTZY_USER__=window.__NEILTZY_USER__||null;
      if(label)label.textContent="Menghubungkan ke Google…";
      // Use the Cloudflare Worker Google OAuth route.
      window.location.assign("/api/auth/google");
    });
  }
  const githubButton=document.getElementById("ntGithubLogin");
  if(githubButton){
    githubButton.disabled=false;
    githubButton.removeAttribute("disabled");
    githubButton.addEventListener("click",event=>{
      event.preventDefault();
      event.stopPropagation();
      const label=githubButton.querySelector("span:nth-child(2)");
      if(label)label.textContent="Menghubungkan ke GitHub…";
      window.location.assign("/api/auth/github");
    });
  }
  const logoutButton=document.getElementById("neiltzyOpenAuth");
  const accountWrap=document.getElementById("neiltzyAccountWrap");
  const accountToggle=document.getElementById("neiltzyAccountToggle");
  const accountPanel=document.getElementById("neiltzyAccountPanel");
  const accountName=document.getElementById("neiltzyAccountName");
  const accountEmail=document.getElementById("neiltzyAccountEmail");
  const accountRole=document.getElementById("neiltzyAccountRole");
  const presence=document.getElementById("neiltzyPresence");
  const presenceText=document.getElementById("neiltzyPresenceText");
  const captchaContainer=document.getElementById("ntCaptchaContainer");
  let mode="signup";
  let resetToken="";
  let captchaChallenge=null;
  let captchaPassToken="";
  let captchaLoading=false;
  let captchaVerifying=false;
  let captchaEmail="";
  let authConfig=null;
  let authInitializationPromise=null;


  // Single reactive auth state: UI access follows verified identity, while the
  // D1 application session is tracked independently and may finish afterwards.
  const authState={status:"loading",user:null,error:null,appSession:"pending",lastSeenAt:null};
  window.__NEILTZY_AUTH_STATE__=authState;
  function publishAuthState(status,user=null,error=null){
    authState.status=status;
    authState.user=user||null;
    authState.error=error||null;
    document.body.dataset.authStatus=status;
    window.dispatchEvent(new CustomEvent("neiltzy:auth-state",{detail:{...authState}}));
  }
  function setAppSessionState(state,message=""){
    authState.appSession=state;
    if(state==="active")authState.lastSeenAt=new Date().toISOString();
    if(accountRole&&authState.user){
      accountRole.textContent=state==="active"
        ?(authState.user.role==="developer"?"Developer":"Akun terverifikasi")
        :"Akun terverifikasi • sesi aplikasi tertunda";
    }
    if(state==="pending"){
      ensureSessionRetryButton();
      if(sessionRetryButton)sessionRetryButton.hidden=false;
    }else if(sessionRetryButton){
      sessionRetryButton.hidden=true;
    }
    // Status autentikasi aplikasi tidak ditampilkan pada badge percakapan.
    // Badge chat hanya menunjukkan kesiapan/error proses chat.
    window.dispatchEvent(new CustomEvent("neiltzy:app-session-state",{detail:{state,message}}));
  }
  async function fetchWithTimeout(url,options={},timeoutMs=10000){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
      return await fetch(url,{...options,signal:controller.signal});
    }finally{
      clearTimeout(timer);
    }
  }
  let heartbeatTimer=null;
  let heartbeatPromise=null;
  async function heartbeatAppSession(){
    if(heartbeatPromise)return heartbeatPromise;
    heartbeatPromise=(async()=>{
      try{
        const result=await postAuth({action:"heartbeat"});
        authState.lastSeenAt=result.lastSeenAt||new Date().toISOString();
        setAppSessionState("active");
        if(presence){presence.dataset.state="online";presence.setAttribute("aria-label","Status akun: Online");}
        if(presenceText)presenceText.textContent="Online";
        return true;
      }catch(error){
        const expired=error.status===401||/tidak valid|kedaluwarsa/i.test(error.message||"");
        const blocked=error.status===403||error.blocked===true;
        if(expired||blocked){
          localStorage.removeItem("neiltzy_token");
          localStorage.removeItem("auth_token");
          if(heartbeatTimer){clearInterval(heartbeatTimer);heartbeatTimer=null;}
          authState.appSession="none";
          authState.lastSeenAt=null;
          publishAuthState("guest",null,error.message||null);
          setAppSessionState("none");
          delete window.__NEILTZY_USER__;
          delete document.body.dataset.authenticated;
          if(presence){presence.dataset.state="offline";presence.setAttribute("aria-label","Status akun: Offline");}
          if(presenceText)presenceText.textContent="Offline";
          if(accountWrap)accountWrap.hidden=true;
          window.dispatchEvent(new CustomEvent("neiltzy:loggedout"));
          document.body.classList.add("auth-locked");
          root.hidden=false;
          root.setAttribute("aria-hidden","false");
          showChooser();
          if(blocked)showStatus(error.message||"Akun dibatasi. Hubungi tim NEILTzy AI untuk pemeriksaan.");
        }else{
          // A network outage is not proof of an invalid credential. Keep the session
          // pending and retry later instead of signing out legitimate users.
          setAppSessionState("pending","Pemeriksaan keamanan tertunda; koneksi akan dicoba kembali.");
        }
        console.warn("Session heartbeat failed:",error);
        return false;
      }
    })();
    try{return await heartbeatPromise;}
    finally{heartbeatPromise=null;}
  }
  function startSessionHeartbeat(){
    if(heartbeatTimer)clearInterval(heartbeatTimer);
    heartbeatAppSession();
    heartbeatTimer=setInterval(()=>{
      if(document.visibilityState==="visible")heartbeatAppSession();
    },120000);
  }
  document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="visible"&&authState.status==="authenticated")heartbeatAppSession();
  });

  let sessionRetryButton=null;
  function ensureSessionRetryButton(){
    if(!accountPanel||sessionRetryButton)return;
    sessionRetryButton=document.createElement("button");
    sessionRetryButton.type="button";
    sessionRetryButton.className="ghost-btn";
    sessionRetryButton.textContent="Sinkronkan sesi aplikasi";
    sessionRetryButton.hidden=true;
    sessionRetryButton.addEventListener("click",async()=>{
      if(sessionRetryButton.disabled)return;
      sessionRetryButton.disabled=true;
      sessionRetryButton.textContent="Menyinkronkan…";
      try{
        if(await heartbeatAppSession())return;
        throw new Error("Sesi aplikasi belum dapat diverifikasi. Periksa koneksi lalu coba lagi.");
      }catch(error){
        setAppSessionState("pending",error.message||"Sesi aplikasi belum dapat disinkronkan.");
      }finally{
        sessionRetryButton.disabled=false;
        sessionRetryButton.textContent="Sinkronkan sesi aplikasi";
      }
    });
    accountPanel.appendChild(sessionRetryButton);
  }

  const passwordRules=document.getElementById("ntPasswordRules");
  const passwordRuleChecks={
    length:value=>value.length>=8,
    lower:value=>/[a-z]/.test(value),
    upper:value=>/[A-Z]/.test(value),
    number:value=>/[0-9]/.test(value),
    special:value=>/[^A-Za-z0-9\s]/.test(value),
    space:value=>! /\s/.test(value)
  };
  function passwordPolicy(value){
    return Object.values(passwordRuleChecks).every(check=>check(value));
  }
  function updatePasswordRules(){
    if(!passwordRules)return;
    const value=passwordInput.value;
    passwordRules.hidden=(mode!=="signup"&&mode!=="reset")||(!value&&document.activeElement!==passwordInput);
    let allValid=true;
    for(const [rule,check] of Object.entries(passwordRuleChecks)){
      const item=passwordRules.querySelector('[data-rule="'+rule+'"]');
      const valid=check(value);
      allValid=allValid&&valid;
      if(item){
        item.classList.toggle("is-valid",valid);
        item.classList.toggle("is-invalid",value.length>0&&!valid);
        item.setAttribute("aria-label",(valid?"Terpenuhi: ":"Belum terpenuhi: ")+item.textContent);
      }
    }
    passwordRules.classList.toggle("all-valid",allValid);
    return allValid;
  }
  function emailLooksValid(value){
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function updateSubmitAvailability(){
    if(mode==="signup"){
      const passwordValid=updatePasswordRules()===true;
      const email=emailInput.value.trim().toLowerCase();
      const fieldsValid=Boolean(nameInput.value.trim()&&emailLooksValid(email)&&passwordValid);
      if(!fieldsValid){
        captchaChallenge=null;captchaPassToken="";captchaEmail="";
        if(captchaContainer)captchaContainer.hidden=true;
        const question=document.getElementById("ntCaptchaQuestion");
        const feedback=document.getElementById("ntCaptchaFeedback");
        if(question)question.textContent="Tantangan akan muncul setelah semua data valid.";
        if(feedback)feedback.textContent="";
      }else{
        if(captchaEmail&&captchaEmail!==email){captchaChallenge=null;captchaPassToken="";captchaEmail="";}
        const captchaPassed=Boolean(captchaPassToken&&captchaEmail===email);
        if(captchaContainer)captchaContainer.hidden=captchaPassed;
        if(!captchaPassed&&!captchaChallenge&&!captchaLoading)loadInternalCaptcha(email);
      }
      submit.disabled=!(fieldsValid&&Boolean(captchaPassToken)&&captchaEmail===email);
    }else if(mode==="forgot"){
      if(captchaContainer)captchaContainer.hidden=true;
      submit.disabled=!emailLooksValid(emailInput.value.trim());
    }else if(mode==="reset"){
      if(captchaContainer)captchaContainer.hidden=true;
      const passwordValid=updatePasswordRules()===true;
      submit.disabled=!(Boolean(resetToken)&&passwordValid&&confirmPasswordInput.value===passwordInput.value);
    }else{
      if(captchaContainer)captchaContainer.hidden=true;
      submit.disabled=!(emailLooksValid(emailInput.value.trim())&&passwordInput.value.length>0);
    }
  }
  function showStatus(message,success=false){
    status.textContent=message||"";
    status.classList.toggle("success",Boolean(success));
  }
  function submitLabel(){
    return mode==="signup"?"Register":mode==="forgot"?"Kirim tautan reset":mode==="reset"?"Simpan password baru":"Get Started";
  }
  function setBusy(busy){
    if(busy)submit.disabled=true;
    else updateSubmitAvailability();
    submit.textContent=busy
      ?(mode==="signup"?"Creating account…":mode==="forgot"?"Mengirim instruksi…":mode==="reset"?"Menyimpan password…":"Signing in…")
      :submitLabel();
  }
  function showChooser(){
    if (typeof root !== "undefined" && root) {
      root.hidden = false;
      root.classList.remove("hidden");
      root.style.display = "";
      root.setAttribute("aria-hidden", "false");
    }
    document.body.classList.add("auth-locked");
    if (chooser) chooser.hidden = false;
    if (emailScreen) emailScreen.hidden = true;
    showStatus("");
  }
  // Expose only the narrow UI action needed by the separate guest-quota module.
  window.__NEILTZY_SHOW_AUTH_CHOOSER__ = showChooser;
  function showEmail(nextMode){
    mode=nextMode;
    chooser.hidden=true;
    emailScreen.hidden=false;
    document.getElementById("ntEmailTitle").textContent=
      mode==="signup"?"Create your account":mode==="forgot"?"Forgot Password":mode==="reset"?"Reset Password":"Sign In";
    document.getElementById("ntEmailSubtitle").textContent=
      mode==="signup"?"Buat akun NEILTzy AI untuk melanjutkan.":
      mode==="forgot"?"Masukkan email akun NEILTzy AI. Jika terdaftar, instruksi reset akan dikirim.":
      mode==="reset"?"Buat password baru untuk akun NEILTzy AI.":
      "Masuk menggunakan email dan password akunmu.";
    nameField.hidden=mode!=="signup";
    nameInput.required=mode==="signup";
    emailField.hidden=mode==="reset";
    emailInput.required=mode!=="reset";
    passwordField.hidden=mode==="forgot";
    passwordInput.required=mode==="signup"||mode==="signin"||mode==="reset";
    confirmPasswordField.hidden=mode!=="reset";
    confirmPasswordInput.required=mode==="reset";
    passwordInput.autocomplete=(mode==="signup"||mode==="reset")?"new-password":"current-password";
    passwordInput.minLength=(mode==="signup"||mode==="reset")?8:1;
    passwordInput.placeholder=mode==="reset"?"Password baru NEILTzy AI":mode==="signup"?"Buat password NEILTzy AI":"Password NEILTzy AI";
    if(passwordRules)passwordRules.hidden=(mode!=="signup"&&mode!=="reset")||(!passwordInput.value&&document.activeElement!==passwordInput);
    if(passwordToggle){
      passwordToggle.hidden=mode==="forgot";
      passwordInput.type="password";
      passwordToggle.setAttribute("aria-pressed","false");
      passwordToggle.setAttribute("aria-label","Tampilkan password");
      passwordToggle.title="Tampilkan password";
    }
    forgotPasswordButton.hidden=mode!=="signin";
    modeBackButton.hidden=mode!=="forgot"&&mode!=="reset";
    submit.textContent=submitLabel();
    updatePasswordRules();
    updateSubmitAvailability();
    switchText.hidden=mode==="forgot"||mode==="reset";
    switchText.replaceChildren();
    if(mode==="signup"||mode==="signin"){
      const switchLabel=document.createTextNode(mode==="signup"?"Already have an account? ":"Belum punya akun? ");
      const switchButton=document.createElement("button");
      switchButton.type="button";
      switchButton.className="nt-auth-switch-link";
      switchButton.textContent=mode==="signup"?"Masuk":"Buat akun";
      switchButton.addEventListener("click",()=>showEmail(mode==="signup"?"signin":"signup"));
      switchText.append(switchLabel,switchButton);
    }
    captchaContainer.hidden=mode!=="signup";
    showStatus("");
    updateSubmitAvailability();
  }
  function finishLogin(data){
    // Never expose the application as authenticated until the Worker has
    // issued and verified the HttpOnly-backed application session.
    if(!data||!data.user)throw new Error("Sesi aplikasi belum berhasil diverifikasi.");
    localStorage.removeItem("neiltzy_token");
    localStorage.removeItem("auth_token");
    authState.user={...data.user,role:data.role||data.user.role||"user"};
    window.__NEILTZY_USER__=authState.user;
    if(accountName)accountName.textContent=authState.user.name||authState.user.email||"Pengguna";
    if(accountEmail)accountEmail.textContent=authState.user.email||"";
    if(accountRole)accountRole.textContent=data.isDeveloper||data.role==="developer"?"Developer":"Akun terverifikasi";
    if(accountWrap)accountWrap.hidden=false;
    publishAuthState("authenticated",authState.user);
    setAppSessionState("active");
    if(presence){presence.dataset.state="online";presence.setAttribute("aria-label","Status akun: Online");}
    if(presenceText)presenceText.textContent="Online";
    startSessionHeartbeat();
    document.body.dataset.authenticated="true";
    if(logoutButton)logoutButton.textContent="Keluar";
    document.body.classList.remove("auth-locked");
    root.hidden=true;
    root.setAttribute("aria-hidden","true");
    window.dispatchEvent(new CustomEvent("neiltzy:authenticated",{detail:authState.user}));
    window.location.replace("/dashboard.html");
  }
  async function postAuth(payload){
    const response=await fetchWithTimeout("/api/auth",{
      method:"POST",
      credentials:"same-origin",
      cache:"no-store",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(payload)
    },12000);
    const data=await response.json().catch(()=>({success:false,error:"Respons server tidak valid."}));
    if(!response.ok||!data.success){
      const error=new Error(data.error||"Autentikasi gagal.");
      error.code=data.code||"AUTH_ERROR";
      error.status=response.status;
      throw error;
    }
    return data;
  }
  function waitForSessionRetry(delayMs){
    return new Promise(resolve=>setTimeout(resolve,delayMs));
  }
  async function verifySessionWithRetry(){
    const delays=[0,500,1200];
    let lastError=null;
    for(let attempt=0;attempt<delays.length;attempt++){
      if(delays[attempt])await waitForSessionRetry(delays[attempt]);
      try{
        return await postAuth({action:"session"});
      }catch(error){
        lastError=error;
        // Missing/expired credentials are definitive. Retry only transport,
        // rate-limit, and server failures that may be temporary during OAuth return.
        const transient=!error.status||error.status===408||error.status===425||error.status===429||error.status>=500;
        if(!transient||attempt===delays.length-1)throw error;
        console.warn("Session verification temporarily unavailable; retrying.",{
          attempt:attempt+1,status:error.status||0,code:error.code||"NETWORK_ERROR"
        });
      }
    }
    throw lastError||new Error("Sesi belum dapat diverifikasi.");
  }
  async function loadInternalCaptcha(email, options={}){
    if(captchaLoading||captchaVerifying||captchaChallenge||captchaPassToken)return;
    captchaLoading=true;captchaEmail=email;
    const question=document.getElementById("ntCaptchaQuestion");
    const feedback=document.getElementById("ntCaptchaFeedback");
    const verifyButton=document.getElementById("ntCaptchaVerify");
    if(question)question.textContent="Menyiapkan verifikasi…";
    if(feedback&&!options.preserveFeedback)feedback.textContent="";
    if(verifyButton)verifyButton.disabled=true;
    try{
      const result=await postAuth({action:"captcha_challenge",email});
      if(captchaEmail!==email)return;
      captchaChallenge=result.challengeId;
      if(question)question.textContent=result.question;
    }catch(error){
      if(question)question.textContent="CAPTCHA tidak dapat dimuat. Periksa koneksi lalu coba lagi.";
      captchaChallenge="unavailable";
      if(feedback)feedback.textContent=error.message||"Tantangan tidak tersedia.";
    }finally{
      captchaLoading=false;
      if(verifyButton){verifyButton.disabled=false;verifyButton.textContent=captchaChallenge==="unavailable"?"Coba lagi":"Verifikasi";}
      updateSubmitAvailability();
    }
  }
  async function verifyInternalCaptcha(){
    const answer=document.getElementById("ntCaptchaAnswer");
    const feedback=document.getElementById("ntCaptchaFeedback");
    const verifyButton=document.getElementById("ntCaptchaVerify");
    if(!answer)return;
    if(!answer.value.trim()){
      if(feedback)feedback.textContent="Masukkan jawaban CAPTCHA terlebih dahulu.";
      answer.focus();
      return;
    }
    if(!captchaChallenge||captchaChallenge==="unavailable"){
      if(feedback)feedback.textContent="Tantangan belum siap. Meminta tantangan baru…";
      captchaChallenge=null;
      await loadInternalCaptcha(emailInput.value.trim().toLowerCase());
      return;
    }
    if(captchaVerifying)return;
    captchaVerifying=true;
    if(verifyButton){verifyButton.disabled=true;verifyButton.textContent="Memeriksa…";}
    if(feedback)feedback.textContent="Memeriksa jawaban…";
    try{
      const result=await postAuth({action:"captcha_verify",challengeId:captchaChallenge,answer:answer.value,email:emailInput.value.trim()});
      captchaPassToken=result.captchaPassToken;
      captchaChallenge=null;answer.value="";
      if(captchaContainer)captchaContainer.hidden=true;
      if(feedback)feedback.textContent="";
      showStatus("Verifikasi berhasil. Pendaftaran siap dikirim.",true);
    }catch(error){
      captchaChallenge=null;captchaPassToken="";
      if(feedback)feedback.textContent=error.message||"Jawaban belum sesuai. Silakan coba lagi.";
    }finally{
      captchaVerifying=false;
      if(verifyButton){verifyButton.disabled=false;verifyButton.textContent="Verifikasi";}
      updateSubmitAvailability();
      if(!captchaPassToken)loadInternalCaptcha(emailInput.value.trim().toLowerCase(),{preserveFeedback:true});
    }
  }
  async function initialize(){
    const query=new URLSearchParams(window.location.search);
    const incomingResetToken=query.get("reset_token")||"";
    if(incomingResetToken){
      resetToken=incomingResetToken;
      window.history.replaceState(null,"",window.location.pathname);
      document.body.classList.add("auth-locked");
      root.hidden=false;
      root.setAttribute("aria-hidden","false");
      showEmail("reset");
      return;
    }
    publishAuthState("loading",null,null);
    try {
      authConfig=await postAuth({action:"config"});
    } catch(error) {
      console.warn("Authentication configuration unavailable:",error);
      authConfig={providers:{google:false,googleDirect:false,googleFallback:false,github:false}};
    }
    try{
      const data=await verifySessionWithRetry();
      localStorage.removeItem("neiltzy_token");
      localStorage.removeItem("auth_token");
      finishLogin(data);
      return;
    }catch(error){
      if(error.status>=500||error.status===429||!error.status){
        console.warn("Session remains unverified after retry; preserving credentials for the next page load.",{
          status:error.status||0,code:error.code||"NETWORK_ERROR"
        });
      }
      if(googleError)googleSessionError=googleError;
      if(githubError)githubSessionError=githubError;
      if(!googleSessionError&&!githubSessionError&&(error.status>=500||error.status===429||!error.status)){
        googleSessionError="Koneksi pemeriksaan sesi sedang terganggu. Muat ulang halaman untuk mencoba kembali.";
      }
    }
    publishAuthState("guest",null,googleSessionError||githubSessionError||null);
    document.body.classList.add("auth-locked");
    root.hidden=false;
    root.setAttribute("aria-hidden","false");
    updateSubmitAvailability();
    if(googleButton){
      const directConfigured=Boolean(authConfig.providers&&authConfig.providers.googleDirect);
      const configured=directConfigured;
      googleButton.disabled=!configured;
      googleButton.dataset.configured=configured?"true":"false";
      googleButton.dataset.fallbackConfigured="false";
      let badge=googleButton.querySelector(".nt-auth-soon");
      if(!badge){badge=document.createElement("span");badge.className="nt-auth-soon";googleButton.appendChild(badge);}
      badge.textContent=directConfigured?"Ready":"Belum tersedia";
      googleButton.setAttribute("aria-label",configured?"Sign in with Google":"Google sign-in belum dikonfigurasi");
    }
    if(githubButton){
      const configured=Boolean(authConfig.providers&&authConfig.providers.github);
      githubButton.disabled=false;
      githubButton.dataset.configured=configured?"true":"false";
      let badge=githubButton.querySelector(".nt-auth-soon");
      if(!badge){badge=document.createElement("span");badge.className="nt-auth-soon";githubButton.appendChild(badge);}
      badge.textContent=configured?"Ready":"Not configured";
      githubButton.setAttribute("aria-label",configured?"Sign in with GitHub":"GitHub sign-in belum dikonfigurasi");
    }
    if(providerStatus){
      providerStatus.textContent=googleSessionError
        ?"Login Google belum selesai: "+googleSessionError
        :githubSessionError
          ?"Login GitHub belum selesai: "+githubSessionError
          :(authConfig.providers.google&&authConfig.providers.github
            ?"Masuk dengan email, Google, atau GitHub."
            :authConfig.providers.google
              ?"Masuk dengan email atau akun Google."
              :authConfig.providers.github
                ?"Masuk dengan email atau akun GitHub."
                :"Masuk dengan email. Login Google dan GitHub aktif setelah konfigurasi OAuth tersedia.");
    }
  }
  
function ensureChatHeaderMenuButton() {
  if (typeof document === "undefined") return;
  const existing = document.getElementById("neiltzyChatMenuBtn");
  const headerBar =
    document.querySelector("header") ||
    document.querySelector(".chat-header") ||
    document.querySelector(".topbar") ||
    Array.from(document.querySelectorAll("div, nav")).find((el) =>
      typeof el.textContent === "string" && el.textContent.includes("Smart Fallback")
    );
  if (!headerBar) return;
  let btn = existing;
  if (!btn) {
    btn = document.createElement("button");
    btn.id = "neiltzyChatMenuBtn";
    btn.type = "button";
    btn.setAttribute("aria-label", "Buka menu navigasi");
    btn.textContent = "Menu";
    btn.style.cssText =
      "margin-right:8px;padding:6px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.06);color:inherit;font-size:12px;font-weight:600;cursor:pointer;flex-shrink:0;";
    headerBar.prepend(btn);
  }
  if (!btn.dataset.neiltzyMenuBound) {
    btn.dataset.neiltzyMenuBound = "1";
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const drawer =
        document.getElementById("sidebar") ||
        document.querySelector("[data-sidebar]") ||
        document.querySelector(".sidebar") ||
        document.querySelector(".drawer");
      if (drawer) {
        drawer.classList.toggle("open");
        drawer.classList.toggle("active");
        drawer.hidden = false;
      } else if (typeof window !== "undefined") {
        window.location.assign("/dashboard");
      }
    });
  }
}
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensureChatHeaderMenuButton, { once: true });
  } else {
    ensureChatHeaderMenuButton();
  }
}

if(logoutButton)logoutButton.addEventListener("click",async()=>{
    if(logoutButton.disabled)return;
    logoutButton.disabled=true;
    const previousLabel=logoutButton.textContent;
    logoutButton.textContent="Mengakhiri sesi…";
    try{
      const response=await fetchWithTimeout("/api/auth",{
        method:"POST",
        credentials:"same-origin",
        cache:"no-store",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"logout"})
      },8000);
      const data=await response.json().catch(()=>null);
      if(!response.ok||!data?.success)throw new Error(data?.error||"Server belum mengonfirmasi pencabutan sesi.");
      localStorage.removeItem("neiltzy_token");localStorage.removeItem("auth_token");
      if(heartbeatTimer){clearInterval(heartbeatTimer);heartbeatTimer=null;}
      authState.appSession="none";authState.lastSeenAt=null;publishAuthState("guest",null,null);
      setAppSessionState("none");
      delete window.__NEILTZY_USER__;delete document.body.dataset.authenticated;
      if(presence){presence.dataset.state="offline";presence.setAttribute("aria-label","Status akun: Offline");}
      if(presenceText)presenceText.textContent="Offline";
      window.dispatchEvent(new CustomEvent("neiltzy:loggedout"));
      if(accountWrap)accountWrap.hidden=true;
      if(accountPanel)accountPanel.hidden=true;
      if(accountToggle)accountToggle.setAttribute("aria-expanded","false");
      if(accountName)accountName.textContent="Pengguna";
      if(accountEmail)accountEmail.textContent="";
      if(accountRole)accountRole.textContent="Akun terverifikasi";
      document.body.classList.add("auth-locked");root.hidden=false;root.setAttribute("aria-hidden","false");
      logoutButton.disabled=false;logoutButton.textContent="Masuk / Daftar";showChooser();
    }catch(error){
      console.warn("NEILTzy server logout could not be confirmed:",error);
      logoutButton.disabled=false;logoutButton.textContent=previousLabel;
      if (typeof showToast === "function") {
    showToast("Logout belum berhasil karena server belum mengonfirmasi pencabutan sesi. Sesi tetap dipertahankan.", "warn");
  } else if (typeof console !== "undefined" && typeof console.warn === "function") {
    console.warn("Logout belum berhasil karena server belum mengonfirmasi pencabutan sesi. Sesi tetap dipertahankan.");
  }
    }
  });
  if(accountToggle&&accountPanel){
    accountToggle.addEventListener("click",()=>{
      const willOpen=accountPanel.hidden;
      accountPanel.hidden=!willOpen;
      accountToggle.setAttribute("aria-expanded",String(willOpen));
    });
    document.addEventListener("click",event=>{
      if(accountWrap&&!accountWrap.contains(event.target)){
        accountPanel.hidden=true;
        accountToggle.setAttribute("aria-expanded","false");
      }
    });
    document.addEventListener("keydown",event=>{
      if(event.key==="Escape"){
        accountPanel.hidden=true;
        accountToggle.setAttribute("aria-expanded","false");
      }
    });
  }
  document.getElementById("ntChooseEmail").addEventListener("click",()=>showEmail("signin"));
  document.getElementById("ntCreateAccountOutside").addEventListener("click",()=>{
    // Register NEILTzy users through the existing email registration flow.
    showEmail("signup");
  });
  document.getElementById("ntAuthBack").addEventListener("click",showChooser);
  forgotPasswordButton.addEventListener("click",()=>showEmail("forgot"));
  modeBackButton.addEventListener("click",()=>{
    resetToken="";
    if(mode==="reset")window.history.replaceState(null,"",window.location.pathname);
    showEmail("signin");
  });
  confirmPasswordInput.addEventListener("input",updateSubmitAvailability);
  if(passwordToggle){
    passwordToggle.addEventListener("click",()=>{
      const reveal=passwordInput.type==="password";
      passwordInput.type=reveal?"text":"password";
      passwordToggle.setAttribute("aria-pressed",String(reveal));
      passwordToggle.setAttribute("aria-label",reveal?"Sembunyikan password":"Tampilkan password");
      passwordToggle.title=reveal?"Sembunyikan password":"Tampilkan password";
      passwordInput.focus();
    });
  }
  passwordInput.addEventListener("focus",()=>{
    if(mode==="signup"||mode==="reset")updatePasswordRules();
  });
  [nameInput,emailInput,passwordInput,confirmPasswordInput].forEach(input=>input.addEventListener("input",()=>{
    if(input===passwordInput)updatePasswordRules();
    updateSubmitAvailability();
    if(status.textContent)showStatus("");
  }));
  emailInput.addEventListener("change",()=>{
    emailInput.value=emailInput.value.trim().toLowerCase();
    updateSubmitAvailability();
    if(status.textContent)showStatus("");
  });
  const captchaVerifyButton=document.getElementById("ntCaptchaVerify");
  if(captchaVerifyButton)captchaVerifyButton.addEventListener("click",()=>{
    if(captchaChallenge==="unavailable"){captchaChallenge=null;loadInternalCaptcha(emailInput.value.trim().toLowerCase());return;}
    verifyInternalCaptcha();
  });
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const email=emailInput.value.trim();
    const password=passwordInput.value;
    const name=nameInput.value.trim();
    if(mode==="forgot"&&!emailLooksValid(email)){
      showStatus("Masukkan alamat email yang valid.");
      return;
    }
    if(mode==="reset"){
      const passwordValid=updatePasswordRules()===true;
      if(!passwordValid){showStatus("Password baru belum memenuhi seluruh persyaratan.");return;}
      if(password!==confirmPasswordInput.value){showStatus("Konfirmasi password belum cocok.");return;}
      if(!resetToken){showStatus("Tautan reset tidak tersedia. Minta tautan baru.");return;}
    }
    if(mode==="signin"&&(!email||!password)){showStatus("Masukkan email dan password.");return;}
    if(mode==="signup"){
      const passwordValid=updatePasswordRules()===true;
      if(!name||!emailLooksValid(email)||!passwordValid){
        updateSubmitAvailability();
        const message=!name?"Nama wajib diisi.":!emailLooksValid(email)?"Format email tidak valid. Periksa kembali alamat email (contoh: nama@email.com).":"Password belum memenuhi seluruh persyaratan.";
        showStatus(message);
        return;
      }
      if(!captchaPassToken||captchaEmail!==email.toLowerCase()){
        showStatus("Selesaikan CAPTCHA NEILTzy AI terlebih dahulu.");
        updateSubmitAvailability();
        return;
      }
    }
    setBusy(true);
    showStatus(mode==="signup"?"Menyiapkan akun…":mode==="forgot"?"Meminta instruksi reset…":mode==="reset"?"Memperbarui password…":"Menghubungi Worker untuk memeriksa sesi masuk…");
    try{
      if(mode==="forgot"){
        const result=await postAuth({action:"password_reset_request",email});
        showStatus(result.message||"Jika email terdaftar, instruksi reset akan dikirim.",true);
        return;
      }
      if(mode==="reset"){
        const result=await postAuth({action:"password_reset_complete",token:resetToken,password});
        resetToken="";
        passwordInput.value="";
        confirmPasswordInput.value="";
        window.history.replaceState(null,"",window.location.pathname);
        showEmail("signin");
        showStatus(result.message||"Password berhasil diperbarui. Silakan masuk.",true);
        return;
      }
      const data=await postAuth({action:mode==="signup"?"register":"login",name,email,password,captchaPassToken});
      captchaPassToken="";
      finishLogin(data);
    }catch(error){
      const safeMsg=/endpoint tidak ditemukan/i.test(String(error&&error.message||""))?"Layanan login sedang disiapkan, silakan coba lagi atau muat ulang halaman.":(error&&error.message)||"Tidak dapat menghubungi layanan autentikasi.";
          showStatus(safeMsg);
      if(mode==="signup"&&error.code==="CAPTCHA_FAILED"){captchaChallenge=null;captchaPassToken="";updateSubmitAvailability();}
    }finally{setBusy(false);}
  });
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&emailScreen&&!emailScreen.hidden)showChooser();
  });
  authInitializationPromise=initialize();
})();
/* === RESTORED AUTH HANDLERS END === */
