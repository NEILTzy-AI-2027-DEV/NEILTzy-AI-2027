function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function classifyImportance(text) {
  const clean = String(text || "").trim();
  if (/^(penting|wajib|kritis|peringatan|warning|error|perhatian)\s*:/i.test(clean)) {
    return { level: "critical", label: "Penting / Kritis" };
  }
  if (/^(koreksi|perbaikan|fix|catatan kode|terjemahan|ringkasan)\s*:/i.test(clean)) {
    return { level: "highlight", label: "Sorotan / Koreksi" };
  }
  return { level: "normal", label: "" };
}

function enhanceRenderedChatContainer(containerEl) {
  if (!containerEl) return;

  // 1. Highlight semua blok kode & tambahkan header bahasa + tombol copy
  containerEl.querySelectorAll("pre code").forEach((codeEl) => {
    if (codeEl.dataset.enhanced === "1") return;
    codeEl.dataset.enhanced = "1";

    const preEl = codeEl.parentElement;
    if (!preEl || preEl.parentElement?.classList.contains("neiltzy-code-card")) return;

    const langMatch = [...codeEl.classList]
      .map((c) => c.replace(/^language-/, ""))
      .find((c) => c && c !== "hljs");
    const langLabel = (langMatch || "code").toUpperCase();

    if (typeof hljs !== "undefined" && !codeEl.classList.contains("hljs")) {
      try {
        if (langMatch && hljs.getLanguage(langMatch)) {
          hljs.highlightElement(codeEl);
        } else {
          hljs.highlightElement(codeEl);
        }
      } catch (_) {}
    }

    const wrapper = document.createElement("div");
    wrapper.className = "neiltzy-code-card";

    const header = document.createElement("div");
    header.className = "neiltzy-code-header";

    const badge = document.createElement("span");
    badge.className = "neiltzy-code-lang";
    badge.textContent = langLabel;

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "neiltzy-code-copy";
    copyBtn.textContent = "Salin Kode";
    copyBtn.addEventListener("click", async () => {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(content);
      copyBtn.textContent = "Tersalin!";
      setTimeout(() => (copyBtn.textContent = "Salin jawaban"), 1500);
    }
  } catch (_) {}
});

    header.appendChild(badge);
    header.appendChild(copyBtn);

    preEl.parentNode.insertBefore(wrapper, preEl);
    wrapper.appendChild(header);
    wrapper.appendChild(preEl);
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

      if (role === "assistant") {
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

  if (typeof toggleSidebarBtn !== "undefined" && toggleSidebarBtn) toggleSidebarBtn.addEventListener("click", openSidebar);
  if (typeof closeSidebarBtn !== "undefined" && closeSidebarBtn) closeSidebarBtn.addEventListener("click", closeSidebar);
  backdrop.addEventListener("click", closeSidebar);

  document.querySelectorAll(".cw-mode").forEach((btn) => {
  if (btn.dataset.chatModeBound === "1") return;
  btn.dataset.chatModeBound = "1";
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    document.querySelectorAll(".cw-mode").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeMode = btn.dataset.mode || "general";
    if (typeof promptInput !== "undefined" && promptInput) {
      promptInput.focus();
    }
  });
});
  });

  // 2. Tandai paragraf / blockquote dengan indikasi warna & badge transparan
  containerEl.querySelectorAll("p, blockquote").forEach((el) => {
    if (el.closest(".neiltzy-code-card") || el.dataset.tagged === "1") return;
    el.dataset.tagged = "1";

    const info = classifyImportance(el.textContent || "");
    if (info.level !== "normal") {
      el.classList.add("neiltzy-callouts", `neiltzy-callouts--${info.level}`);
      const pill = document.createElement("span");
      pill.className = "neiltzy-pill";
      pill.textContent = info.label;
      el.prepend(pill);
    }
  });
}

function renderAiMarkdown(markdownText, targetEl) {
  if (!targetEl) return;
  const raw = String(markdownText || "");
  if (typeof marked !== "undefined" && typeof marked.parse === "function") {
    targetEl.innerHTML = marked.parse(raw);
  } else {
    targetEl.innerHTML = `<pre>${escapeHtml(raw)}</pre>`;
  }
  enhanceRenderedChatContainer(targetEl);
}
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
      if (processingRow && processingRow.parentNode) {
        processingRow.parentNode.removeChild(processingRow);
      }
      setStatus("READY");
    }
  };

  if (typeof promptInput !== "undefined" && promptInput && promptInput.dataset.enterKeyBound !== "1") {
  promptInput.dataset.enterKeyBound = "1";
  promptInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (chatForm && typeof chatForm.requestSubmit === "function") {
        chatForm.requestSubmit();
      } else if (chatForm) {
        chatForm.dispatchEvent(new Event("submit", { cancelable: true }));
      }
    }
  });
}

if (chatForm && chatForm.dataset.chatSubmitBound !== "1") {
  chatForm.dataset.chatSubmitBound = "1";
  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const message = (promptInput && promptInput.value ? promptInput.value : "").trim();
    if (!message) {
      if (promptInput) promptInput.focus();
      return;
    }

    if (sendBtn) sendBtn.disabled = true;
    if (promptInput) {
      promptInput.value = "";
      promptInput.disabled = true;
    }

    appendMessage("user", message);

    const processingRow = typeof appendMessage === "function"
      ? appendMessage("assistant", "Sedang memproses pesan...", "Status: memproses")
      : null;

    try {
      const provider = engineSelect && engineSelect.value ? engineSelect.value : "auto";
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          message,
          engine: provider,
          mode: activeMode,
          ...(typeof currentConversationId !== "undefined" && currentConversationId
            ? { conversationId: currentConversationId }
            : {})
        })
      });

      let data = {};
      try {
        data = await res.json();
      } catch (_) {
        data = {};
      }

      if (!res.ok) {
        const errMsg = data.error || data.message || `Permintaan gagal (HTTP ${res.status}).`;
        appendMessage("assistant", errMsg, "Status: error");
        return;
      }

      const nextConvId = data.conversationId || data.conversation_id || (data.conversation && data.conversation.id) || "";
      if (nextConvId && typeof currentConversationId !== "undefined") {
        currentConversationId = nextConvId;
      }
      const reply = data.response || data.reply || data.message || data.text || data.error || "Tidak ada respons dari server.";
      const usedEngine = data.provider || data.engine || provider;
      appendMessage("assistant", reply, `Engine: ${usedEngine}`);
    } catch (err) {
      const netMsg = (err && err.message) ? err.message : "Gagal menghubungi layanan chat.";
      appendMessage("assistant", netMsg, "Status: jaringan");
    } finally {
      if (promptInput) {
        promptInput.disabled = false;
        promptInput.focus();
      }
      if (sendBtn) sendBtn.disabled = false;
    }
  });
}

if (typeof logoutBtn !== "undefined" && logoutBtn && logoutBtn.dataset.logoutBound !== "1") {
  logoutBtn.dataset.logoutBound = "1";
  logoutBtn.addEventListener("click", async () => {
    const confirmed = window.confirm("Yakin ingin keluar dari akun?");
    if (!confirmed) return;

    logoutBtn.disabled = true;
    const prevText = logoutBtn.textContent;
    logoutBtn.textContent = "Keluar...";

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 10000) : null;

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
        ...(controller ? { signal: controller.signal } : {})
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload || payload.success === false) {
        throw new Error((payload && payload.error) || "Server belum mengonfirmasi pencabutan sesi.");
      }
      localStorage.removeItem("neiltzy_token");
      localStorage.removeItem("auth_token");
      window.location.assign("/");
    } catch (err) {
      const msg = err && err.name === "AbortError"
        ? "Logout gagal: permintaan melewati batas waktu. Sesi belum dicabut; coba lagi."
        : "Logout gagal: " + ((err && err.message) || "server belum mengonfirmasi pencabutan sesi.");
      window.alert(msg);
    } finally {
      if (timer) clearTimeout(timer);
      logoutBtn.disabled = false;
      logoutBtn.textContent = prevText;
    }
  });
}

loadConversations();
})();
