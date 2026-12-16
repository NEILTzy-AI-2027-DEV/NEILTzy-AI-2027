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
