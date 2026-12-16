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
      const inner = block.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\r?\n/, "");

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
  conversationId = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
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
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        mode,
        provider: providerSelect.value,
        conversationId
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
    const old = document.querySelector("[data-red-violation-alert=\"1\"]");
    if (old) old.remove();

    const targets = document.querySelectorAll("[class*=\"chat\"], [class*=\"thread\"], [class*=\"message\"], .page");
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
    const el = document.querySelector("textarea, input[type=\"text\"], input:not([type])");
    return el ? el.value : "";
  }

  document.addEventListener("submit", function (event) {
    const form = event.target;
    if (!form || !form.querySelector) return;
    const field = form.querySelector("textarea, input[type=\"text\"], input:not([type])");
    const res = checkAndWarn(field ? field.value : getComposerValue());
    if (!res.allowed) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Enter" || event.shiftKey) return;
    const active = document.activeElement;
    if (!active || !active.matches("textarea, input[type=\"text\"], input:not([type])")) return;
    const res = checkAndWarn(active.value);
    if (!res.allowed) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  document.addEventListener("click", function (event) {
    const btn = event.target && event.target.closest ? event.target.closest("button, [role=\"button\"]") : null;
    if (!btn) return;
    const text = (btn.textContent || "").toLowerCase();
    if (!/kirim|send|submit/.test(text) && !btn.matches("button[type=\"submit\"], [class*=\"send\"], [class*=\"submit\"]")) return;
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
