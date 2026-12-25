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
      const rawCode = codeEl.textContent || "";
      try {
        await navigator.clipboard.writeText(rawCode);
        copyBtn.textContent = "Tersalin ✓";
        setTimeout(() => (copyBtn.textContent = "Salin Kode"), 1600);
      } catch (_) {
        copyBtn.textContent = "Gagal";
        setTimeout(() => (copyBtn.textContent = "Salin Kode"), 1600);
      }
    });

    header.appendChild(badge);
    header.appendChild(copyBtn);

    preEl.parentNode.insertBefore(wrapper, preEl);
    wrapper.appendChild(header);
    wrapper.appendChild(preEl);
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
