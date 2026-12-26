(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const sidebar = $("#sidebar"), backdrop = $("#backdrop");
  const toggleSidebarBtn = $("#toggleSidebarBtn"), closeSidebarBtn = $("#closeSidebarBtn");
  const newChatBtn = $("#newChatBtn"), conversationList = $("#conversationList");
  const messagesEl = $("#messages"), welcomeScreen = $("#welcomeScreen");
  const chatForm = $("#chatForm"), promptInput = $("#promptInput");
  const sendBtn = $("#sendBtn"), engineSelect = $("#engineSelect");
  const statusBadge = $("#statusBadge"), logoutBtn = $("#logoutBtn");

  if (!messagesEl || !chatForm || !promptInput || !sendBtn) {
    console.error("NEILTzy Chat: elemen inti workspace tidak ditemukan.");
    return;
  }

  let activeConversationId = "";
  let activeMode = "general";
  let isSending = false;
  let conversationLoadVersion = 0;

<<<<<<< HEAD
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
=======
  const setStatus = (label) => {
    if (!statusBadge) return;
    statusBadge.replaceChildren();
    const dot = document.createElement("i");
    statusBadge.append(dot, document.createTextNode(" " + label));
>>>>>>> 7c207532892d04f21e6f4c18d3a9e1a5a0f777bf
  };

  const escapeHtml = (value) => String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  const classifyImportance = (value) => {
    const clean = String(value || "").trim();
    if (/^(penting|wajib|kritis|peringatan|warning|error|perhatian)\s*:/i.test(clean))
      return { level: "critical", label: "Penting / Kritis" };
    if (/^(koreksi|perbaikan|fix|catatan kode|terjemahan|ringkasan)\s*:/i.test(clean))
      return { level: "highlight", label: "Sorotan / Koreksi" };
    return { level: "normal", label: "" };
  };

  const renderMarkdown = (value) => {
    const safeText = escapeHtml(value);
    if (typeof marked !== "undefined" && typeof marked.parse === "function") {
      try { return marked.parse(safeText, { breaks: true, gfm: true }); }
      catch (error) { console.warn("Markdown renderer fallback:", error); }
    }
    return safeText
      .replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\n/g, "<br>");
  };

  const copyText = async (value) => {
    const text = String(value == null ? "" : value);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    const copied = document.execCommand("copy");
    helper.remove();
    if (!copied) throw new Error("Clipboard tidak tersedia.");
  };

  const enhanceRenderedMessage = (container) => {
    if (!container) return;
    $$("pre code", container).forEach((codeEl) => {
      if (codeEl.dataset.neiltzyEnhanced === "1") return;
      codeEl.dataset.neiltzyEnhanced = "1";
      if (typeof hljs !== "undefined" && !codeEl.classList.contains("hljs")) {
        try { hljs.highlightElement(codeEl); }
        catch (error) { console.warn("Code highlighting dilewati:", error); }
      }
      const pre = codeEl.parentElement;
      if (!pre || (pre.parentElement && pre.parentElement.classList.contains("cw-code-block"))) return;
      const card = document.createElement("div");
      card.className = "cw-code-block";
      const head = document.createElement("div");
      head.className = "cw-code-head";
      const label = document.createElement("span");
      const langClass = Array.from(codeEl.classList).find((name) => name.indexOf("language-") === 0);
      label.textContent = (langClass ? langClass.slice(9) : "code").toUpperCase();
      const copyButton = document.createElement("button");
      copyButton.type = "button";
      copyButton.className = "cw-copy-btn";
      copyButton.textContent = "Salin kode";
      copyButton.addEventListener("click", async () => {
        try { await copyText(codeEl.textContent || ""); copyButton.textContent = "Tersalin!"; }
        catch (_) { copyButton.textContent = "Gagal menyalin"; }
        window.setTimeout(() => { copyButton.textContent = "Salin kode"; }, 1500);
      });
      head.append(label, copyButton);
      pre.parentNode.insertBefore(card, pre);
      card.append(head, pre);
    });

    $$("p, blockquote", container).forEach((element) => {
      if (element.closest(".cw-code-block") || element.dataset.neiltzyTagged === "1") return;
      element.dataset.neiltzyTagged = "1";
      const info = classifyImportance(element.textContent || "");
      if (info.level === "normal") return;
      element.classList.add("neiltzy-callouts", "neiltzy-callouts--" + info.level);
      const pill = document.createElement("span");
      pill.className = "neiltzy-pill";
      pill.textContent = info.label;
      element.prepend(pill);
    });
  };

  const appendMessage = (role, content, metaLabel) => {
    if (welcomeScreen) welcomeScreen.style.display = "none";
    const wrap = document.createElement("div");
    wrap.className = "cw-msg " + (role === "user" ? "user" : "assistant");
    const bubble = document.createElement("div");
    bubble.className = "cw-bubble";
    if (role === "assistant") {
      bubble.innerHTML = renderMarkdown(content);
      enhanceRenderedMessage(bubble);
    } else {
      bubble.textContent = String(content == null ? "" : content);
    }
    wrap.appendChild(bubble);

    if (role === "assistant") {
      const meta = document.createElement("div");
      meta.className = "cw-msg-meta";
      if (metaLabel) {
        const label = document.createElement("span");
        label.textContent = metaLabel;
        meta.appendChild(label);
      }
      const copyButton = document.createElement("button");
      copyButton.type = "button";
      copyButton.className = "cw-copy-btn";
      copyButton.textContent = "Salin jawaban";
      copyButton.addEventListener("click", async () => {
        try { await copyText(content); copyButton.textContent = "Tersalin!"; }
        catch (_) { copyButton.textContent = "Gagal menyalin"; }
        window.setTimeout(() => { copyButton.textContent = "Salin jawaban"; }, 1500);
      });
      meta.appendChild(copyButton);
      wrap.appendChild(meta);
    }
    messagesEl.appendChild(wrap);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return wrap;
  };

  const openSidebar = () => {
    if (sidebar) sidebar.classList.add("open");
    if (backdrop) backdrop.classList.add("open");
  };
  const closeSidebar = () => {
    if (sidebar) sidebar.classList.remove("open");
    if (backdrop) backdrop.classList.remove("open");
  };
  const autoResize = () => {
    promptInput.style.height = "auto";
    promptInput.style.height = Math.min(promptInput.scrollHeight, 180) + "px";
  };
<<<<<<< HEAD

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
=======
>>>>>>> 7c207532892d04f21e6f4c18d3a9e1a5a0f777bf
  const resetChatView = () => {
    if (isSending) return;
    activeConversationId = "";
    conversationLoadVersion += 1;
    messagesEl.replaceChildren();
    if (welcomeScreen) {
      welcomeScreen.style.display = "";
      messagesEl.appendChild(welcomeScreen);
    }
    $$(".cw-conv-item").forEach((item) => item.classList.remove("active"));
    closeSidebar();
    setStatus("READY");
    promptInput.focus();
  };

  const parseResponse = async (response) => {
    let payload = {};
    try { payload = await response.json(); } catch (_) {}
    if (!response.ok) {
      const error = new Error(payload.error || payload.message || ("Permintaan gagal (HTTP " + response.status + ")."));
      error.status = response.status;
      error.payload = payload;
      throw error;
    }
    return payload;
  };

  const loadConversations = async () => {
    if (!conversationList) return;
    const version = ++conversationLoadVersion;
    conversationList.textContent = "Memuat riwayat...";
    try {
      const response = await fetch("/api/conversations", {
        method: "GET", credentials: "same-origin", headers: { "Accept": "application/json" }
      });
      const data = await parseResponse(response);
      if (version !== conversationLoadVersion) return;
      const list = Array.isArray(data.conversations) ? data.conversations :
        (Array.isArray(data.data && data.data.conversations) ? data.data.conversations : []);
      conversationList.replaceChildren();
      if (!list.length) {
        const empty = document.createElement("div");
        empty.className = "cw-conv-empty";
        empty.textContent = "Belum ada percakapan tersimpan.";
        conversationList.appendChild(empty);
        return;
      }
      list.forEach((conversation) => {
        const item = document.createElement("div");
        item.className = "cw-conv-item" + (conversation.id === activeConversationId ? " active" : "");
        item.setAttribute("role", "button");
        item.setAttribute("tabindex", "0");
        const title = document.createElement("span");
        title.className = "cw-conv-title";
        title.textContent = conversation.title || "Percakapan Baru";
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "cw-conv-del";
        deleteButton.title = "Hapus percakapan";
        deleteButton.setAttribute("aria-label", "Hapus percakapan");
        deleteButton.textContent = "✕";
        const activate = () => selectConversation(conversation.id);
        item.addEventListener("click", activate);
        item.addEventListener("keydown", (event) => {
          if (event.target === item && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault(); activate();
          }
        });
        deleteButton.addEventListener("click", async (event) => {
          event.stopPropagation();
          if (isSending || !window.confirm("Hapus percakapan ini?")) return;
          deleteButton.disabled = true;
          try {
            const response = await fetch("/api/conversations?id=" + encodeURIComponent(conversation.id), {
              method: "DELETE", credentials: "same-origin", headers: { "Accept": "application/json" }
            });
            await parseResponse(response);
            if (activeConversationId === conversation.id) resetChatView();
            await loadConversations();
          } catch (error) {
            window.alert(error.message || "Percakapan gagal dihapus.");
            deleteButton.disabled = false;
          }
        });
        item.append(title, deleteButton);
        conversationList.appendChild(item);
      });
    } catch (error) {
      if (version !== conversationLoadVersion) return;
      conversationList.replaceChildren();
      const empty = document.createElement("div");
      empty.className = "cw-conv-empty";
      empty.textContent = error.status === 401 ? "Silakan login kembali." : "Gagal memuat riwayat percakapan.";
      conversationList.appendChild(empty);
      if (error.status === 401) window.location.assign("/");
    }
  };

  const selectConversation = async (id) => {
    if (!id || isSending) return;
    activeConversationId = id;
    closeSidebar();
    setStatus("LOADING");
    try {
      const response = await fetch("/api/messages?conversationId=" + encodeURIComponent(id), {
        method: "GET", credentials: "same-origin", headers: { "Accept": "application/json" }
      });
      const data = await parseResponse(response);
      const list = Array.isArray(data.messages) ? data.messages :
        (Array.isArray(data.data && data.data.messages) ? data.data.messages : []);
      messagesEl.replaceChildren();
      if (!list.length && welcomeScreen) {
        welcomeScreen.style.display = "";
        messagesEl.appendChild(welcomeScreen);
      } else {
        list.forEach((message) => appendMessage(message.role === "user" ? "user" : "assistant", message.content || ""));
      }
      $$(".cw-conv-item").forEach((item) => item.classList.remove("active"));
      await loadConversations();
    } catch (error) {
      appendMessage("assistant", error.message || "Gagal memuat percakapan.", "Status: error");
      if (error.status === 401) window.location.assign("/");
    } finally {
      if (processingRow && processingRow.parentNode) {
        processingRow.parentNode.removeChild(processingRow);
      }
      setStatus("READY");
    }
  };

<<<<<<< HEAD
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

=======
  const sendMessage = async (event) => {
    event.preventDefault();
    if (isSending) return;
    const message = promptInput.value.trim();
    if (!message) { promptInput.focus(); return; }
    isSending = true;
    sendBtn.disabled = true;
    promptInput.disabled = true;
    setStatus("THINKING");
    appendMessage("user", message);
    promptInput.value = "";
    autoResize();
    const thinkingRow = appendMessage("assistant", "Sedang memproses pesan...", "Status: memproses");
    const provider = engineSelect && engineSelect.value ? engineSelect.value : "auto";
>>>>>>> 7c207532892d04f21e6f4c18d3a9e1a5a0f777bf
    try {
      const response = await fetch("/api/chat", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
<<<<<<< HEAD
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
=======
          message, engine: provider, mode: activeMode,
          ...(activeConversationId ? { conversationId: activeConversationId } : {})
        })
      });
      const data = await parseResponse(response);
      if (thinkingRow.parentNode) thinkingRow.remove();
      const nextId = data.conversationId || data.conversation_id ||
        (data.conversation && data.conversation.id) || "";
      if (nextId) activeConversationId = nextId;
      const reply = data.response || data.reply || data.message || data.text ||
        "Server tidak mengirimkan isi respons.";
      const usedEngine = data.engineLabel || data.provider || data.engine || provider;
      appendMessage("assistant", reply, "Engine: " + usedEngine);
      await loadConversations();
    } catch (error) {
      if (thinkingRow.parentNode) thinkingRow.remove();
      appendMessage("assistant", error.message || "Gagal menghubungi layanan chat.", "Status: error");
      if (error.status === 401) window.location.assign("/");
>>>>>>> 7c207532892d04f21e6f4c18d3a9e1a5a0f777bf
    } finally {
      isSending = false;
      sendBtn.disabled = false;
      promptInput.disabled = false;
      promptInput.focus();
      setStatus("READY");
    }
  };

  if (toggleSidebarBtn) toggleSidebarBtn.addEventListener("click", openSidebar);
  if (closeSidebarBtn) closeSidebarBtn.addEventListener("click", closeSidebar);
  if (backdrop) backdrop.addEventListener("click", closeSidebar);
  if (newChatBtn) newChatBtn.addEventListener("click", resetChatView);

  $$(".cw-mode").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      $$(".cw-mode").forEach((entry) => entry.classList.remove("active"));
      button.classList.add("active");
      activeMode = button.dataset.mode || "general";
      promptInput.focus();
    });
  });
  $$(".cw-starter").forEach((button) => {
    button.addEventListener("click", () => {
      promptInput.value = button.dataset.prompt || "";
      promptInput.focus();
      autoResize();
    });
  });

  promptInput.addEventListener("input", autoResize);
  promptInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (typeof chatForm.requestSubmit === "function") chatForm.requestSubmit();
      else chatForm.dispatchEvent(new Event("submit", { cancelable: true }));
    }
  });
  chatForm.addEventListener("submit", sendMessage);

<<<<<<< HEAD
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
=======
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      if (!window.confirm("Yakin ingin keluar dari akun?")) return;
      logoutBtn.disabled = true;
      const previousText = logoutBtn.textContent;
      logoutBtn.textContent = "Keluar...";
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timeout = controller ? window.setTimeout(() => controller.abort(), 10000) : null;
      try {
        const response = await fetch("/api/auth/logout", {
          method: "POST", credentials: "same-origin",
          ...(controller ? { signal: controller.signal } : {})
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload || payload.success === false)
          throw new Error((payload && payload.error) || "Server belum mengonfirmasi logout.");
        try { localStorage.removeItem("neiltzy_token"); localStorage.removeItem("auth_token"); } catch (_) {}
        window.location.assign("/");
      } catch (error) {
        window.alert(error.name === "AbortError"
          ? "Logout melewati batas waktu. Sesi belum dipastikan dicabut; silakan coba lagi."
          : "Logout gagal: " + (error.message || "server belum mengonfirmasi logout."));
      } finally {
        if (timeout) window.clearTimeout(timeout);
        logoutBtn.disabled = false;
        logoutBtn.textContent = previousText;
      }
    });
  }

  loadConversations();
})();
>>>>>>> 7c207532892d04f21e6f4c18d3a9e1a5a0f777bf
