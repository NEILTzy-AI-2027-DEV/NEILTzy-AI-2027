(() => {
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("backdrop");
  const toggleSidebarBtn = document.getElementById("toggleSidebarBtn");
  const closeSidebarBtn = document.getElementById("closeSidebarBtn");
  const newChatBtn = document.getElementById("newChatBtn");
  const conversationList = document.getElementById("conversationList");
  const messagesEl = document.getElementById("messages");
  const welcomeScreen = document.getElementById("welcomeScreen");
  const chatForm = document.getElementById("chatForm");
  const promptInput = document.getElementById("promptInput");
  const sendBtn = document.getElementById("sendBtn");
  const engineSelect = document.getElementById("engineSelect");
  const statusBadge = document.getElementById("statusBadge");
  const logoutBtn = document.getElementById("logoutBtn");

  let activeConversationId = "";
  let activeMode = "general";
  let isSending = false;

  const setStatus = (label) => {
    statusBadge.innerHTML = `<i></i> ${label}`;
  };

  const escapeHtml = (str) =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const highlightCode = (code, lang) => {
    const cleanLang = (lang || "").trim().toLowerCase();
    try {
      if (typeof hljs !== "undefined") {
        if (cleanLang && hljs.getLanguage(cleanLang)) {
          return hljs.highlight(code, { language: cleanLang, ignoreIllegals: true }).value;
        }
        return hljs.highlightAuto(code).value;
      }
    } catch (_) {}
    return escapeHtml(code);
  };

  const highlightCode = (code, lang) => {
    const cleanLang = (lang || "").trim().toLowerCase();
    try {
      if (typeof hljs !== "undefined") {
        if (cleanLang && hljs.getLanguage(cleanLang)) {
          return hljs.highlight(code, { language: cleanLang, ignoreIllegals: true }).value;
        }
        return hljs.highlightAuto(code).value;
      }
    } catch (_) {}
    return escapeHtml(code);
  };

  const renderMarkdown = (text) => {
    const raw = String(text ?? "");
    const codeBlocks = [];

    const withPlaceholders = raw.replace(/```([^\`\n]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codeBlocks.length;
      const label = (lang || "").trim() || "code";
      const highlighted = highlightCode(code.replace(/\n$/, ""), label);
      codeBlocks.push(
        "<div class=\"cw-code-block\"><div class=\"cw-code-head\"><span>" +
          escapeHtml(label) +
          "</span><button type=\"button\" class=\"cw-copy-btn\" data-copy-code=\"" +
          idx +
          "\">Salin kode</button></div><pre><code class=\"hljs language-" +
          escapeHtml(label) +
          "\">" +
          highlighted +
          "</code></pre></div>"
      );
      return "@@CODEBLOCK_" + idx + "@@";
    });

    let html = "";
    try {
      if (typeof marked !== "undefined" && typeof marked.parse === "function") {
        html = marked.parse(withPlaceholders, { breaks: true, gfm: true });
      } else {
        html = escapeHtml(withPlaceholders)
          .replace(/`([^`]+)`/g, "<code>$1</code>")
          .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
          .replace(/\n/g, "<br>");
      }
    } catch (_) {
      html = escapeHtml(withPlaceholders).replace(/\n/g, "<br>");
    }

    html = String(html).replace(/@@CODEBLOCK_(\d+)@@/g, (_, idx) => codeBlocks[Number(idx)] ?? "");
    return { html };
  };

  const rendered = renderMarkdown(content);
      bubble.innerHTML = rendered.html;
      bubble.querySelectorAll("[data-copy-code]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const codeEl = btn.closest(".cw-code-block")?.querySelector("code");
          if (!codeEl) return;
          await navigator.clipboard.writeText(codeEl.textContent || "");
          btn.textContent = "Tersalin!";
          setTimeout(() => (btn.textContent = "Salin kode"), 1500);
        });
      });
    } else {
      bubble.textContent = content;
    }

    wrap.appendChild(bubble);

    if (role === "assistant") {
      const meta = document.createElement("div");
      meta.className = "cw-msg-meta";
      if (metaLabel) {
        const span = document.createElement("span");
        span.textContent = metaLabel;
        meta.appendChild(span);
      }
      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "cw-copy-btn";
      copyBtn.textContent = "Salin jawaban";
      copyBtn.addEventListener("click", async () => {
        await navigator.clipboard.writeText(content);
        copyBtn.textContent = "Tersalin!";
        setTimeout(() => (copyBtn.textContent = "Salin jawaban"), 1500);
      });
      meta.appendChild(copyBtn);
      wrap.appendChild(meta);
    }

    messagesEl.appendChild(wrap);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return wrap;
  };

  const openSidebar = () => {
    sidebar.classList.add("open");
    backdrop.classList.add("open");
  };

  const closeSidebar = () => {
    sidebar.classList.remove("open");
    backdrop.classList.remove("open");
  };

  toggleSidebarBtn.addEventListener("click", openSidebar);
  closeSidebarBtn.addEventListener("click", closeSidebar);
  backdrop.addEventListener("click", closeSidebar);

  document.querySelectorAll(".cw-mode").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".cw-mode").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeMode = btn.dataset.mode || "general";
    });
  });

  document.querySelectorAll(".cw-starter").forEach((btn) => {
    btn.addEventListener("click", () => {
      promptInput.value = btn.dataset.prompt || "";
      promptInput.focus();
      autoResize();
    });
  });

  const autoResize = () => {
    promptInput.style.height = "auto";
    promptInput.style.height = `${Math.min(promptInput.scrollHeight, 180)}px`;
  };

  promptInput.addEventListener("input", autoResize);
  promptInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      chatForm.requestSubmit();
    }
  });

  const resetChatView = () => {
    activeConversationId = "";
    messagesEl.innerHTML = "";
    if (welcomeScreen) {
      welcomeScreen.style.display = "";
      messagesEl.appendChild(welcomeScreen);
    }
    document.querySelectorAll(".cw-conv-item").forEach((el) => el.classList.remove("active"));
    closeSidebar();
  };

  newChatBtn.addEventListener("click", resetChatView);

  const loadConversations = async () => {
    try {
      const res = await fetch("/api/conversations", { credentials: "same-origin" });
      if (res.status === 401) {
        window.location.href = "/";
        return;
      }
      const data = await res.json();
      const list = data.conversations || data.data?.conversations || [];
      conversationList.innerHTML = "";

      if (!list.length) {
        conversationList.innerHTML = `<div class="cw-conv-empty">Belum ada percakapan tersimpan.</div>`;
        return;
      }

      list.forEach((conv) => {
        const item = document.createElement("div");
        item.className = `cw-conv-item${conv.id === activeConversationId ? " active" : ""}`;
        item.innerHTML = `<span class="cw-conv-title"></span><button type="button" class="cw-conv-del" title="Hapus">✕</button>`;
        item.querySelector(".cw-conv-title").textContent = conv.title || "Percakapan Baru";

        item.addEventListener("click", () => selectConversation(conv.id));
        item.querySelector(".cw-conv-del").addEventListener("click", async (e) => {
          e.stopPropagation();
          if (!confirm("Hapus percakapan ini?")) return;
          await fetch(`/api/conversations?id=${encodeURIComponent(conv.id)}`, {
            method: "DELETE",
            credentials: "same-origin"
          });
          if (activeConversationId === conv.id) resetChatView();
          await loadConversations();
        });

        conversationList.appendChild(item);
      });
    } catch {
      conversationList.innerHTML = `<div class="cw-conv-empty">Gagal memuat percakapan.</div>`;
    }
  };

  const selectConversation = async (id) => {
    activeConversationId = id;
    closeSidebar();
    setStatus("LOADING");
    try {
      const res = await fetch(`/api/messages?conversationId=${encodeURIComponent(id)}`, {
        credentials: "same-origin"
      });
      const data = await res.json();
      const msgs = data.messages || data.data?.messages || [];
      messagesEl.innerHTML = "";
      if (!msgs.length && welcomeScreen) {
        welcomeScreen.style.display = "";
        messagesEl.appendChild(welcomeScreen);
      } else {
        msgs.forEach((m) => appendMessage(m.role === "user" ? "user" : "assistant", m.content || ""));
      }
      document.querySelectorAll(".cw-conv-item").forEach((el) => el.classList.remove("active"));
      await loadConversations();
    } finally {
      setStatus("READY");
    }
  };

  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isSending) return;
    const message = promptInput.value.trim();
    if (!message) return;

    isSending = true;
    sendBtn.disabled = true;
    promptInput.value = "";
    autoResize();
    appendMessage("user", message);
    const thinkingEl = appendMessage("assistant", "Sedang memproses jawaban...");
    setStatus("THINKING");

    try {
      const provider = engineSelect.value;
      const res = await fetch("/api/chat", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          conversationId: activeConversationId || undefined,
          engine: provider,
          mode: activeMode
        })
      });

      if (res.status === 401) {
        window.location.href = "/";
        return;
      }

      const data = await res.json();
      thinkingEl.remove();

      const reply = data.response || data.reply || data.message || data.text || data.error || "Tidak ada respons dari server.";
      const usedEngine = data.provider || data.engine || provider;
      if (data.conversationId) {
        activeConversationId = data.conversationId;
      }

      appendMessage("assistant", reply, `Engine: ${usedEngine}`);
      await loadConversations();
    } catch {
      thinkingEl.remove();
      appendMessage("assistant", "Gagal menghubungi server AI. Silakan coba lagi.");
    } finally {
      isSending = false;
      sendBtn.disabled = false;
      setStatus("READY");
    }
  });

  logoutBtn.addEventListener("click", async () => {
    if (!confirm("Keluar dari akun NEILTzy AI?")) return;
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    window.location.href = "/";
  });

  loadConversations();
})();
