(() => {
  const APP_VERSION = "v1.0.0";
  const MAX_UPLOAD_BYTES = 512 * 1024; // 512 KB agar UI tetap responsif
  const ALLOWED_EXTS = [
    ".txt", ".md", ".markdown", ".json", ".csv",
    ".js", ".mjs", ".ts", ".jsx", ".tsx", ".py", ".html", ".css"
  ];
  const STORAGE_DRAFTS_KEY = "neiltzy_dashboard_drafts_v1";

  const $ = (id) => document.getElementById(id);

  function setStatus(el, text, isError = false) {
    if (!el) return;
    el.textContent = text;
    el.dataset.state = isError ? "error" : "ok";
  }

  function applyTheme(value) {
    const isContrast = value === "contrast" || value === "high-contrast";
    document.body.classList.toggle("high-contrast", isContrast);
    if (value) {
      document.body.dataset.theme = value;
      try {
        localStorage.setItem("neiltzy_theme", value);
      } catch (_) {}
    }
  }
  document.querySelectorAll("[data-view]").forEach((b) => {
    b.addEventListener("click", () => show(b.dataset.view));
  });
  document.querySelectorAll("[data-open]").forEach((b) => {
    b.addEventListener("click", () => show(b.dataset.open));
  });
  const menuEl = $("menu");
if (menuEl && !menuEl.dataset.sideMenuBound) {
  menuEl.dataset.sideMenuBound = "1";
  menuEl.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const sideEl = $("side");
    if (!sideEl) return;
    sideEl.hidden = false;
    const isOpen = sideEl.classList.toggle("open");
    menuEl.setAttribute("aria-expanded", String(isOpen));
  });
}
if (!document.body.dataset.sideOutsideBound) {
  document.body.dataset.sideOutsideBound = "1";
  document.addEventListener("click", (e) => {
    const sideEl = $("side");
    const btnEl = $("menu");
    if (!sideEl || !sideEl.classList.contains("open")) return;
    const clickedInsideSide = sideEl.contains(e.target);
    const clickedMenuBtn = btnEl && btnEl.contains(e.target);
    if (!clickedInsideSide && !clickedMenuBtn) {
      sideEl.classList.remove("open");
      if (btnEl) btnEl.setAttribute("aria-expanded", "false");
    }
  });
}
  $("profileButton")?.addEventListener("click", () => show("account"));

  function show(view) {
    if (view === "chat") {
      window.location.assign("/chat.html");
      return;
    }
    const target = document.getElementById("page-" + String(view || ""));
    if (!target) return false;
    document.querySelectorAll(".nd-page").forEach((page) => page.classList.toggle("active", page === target));
    document.querySelectorAll("[data-view]").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
    const crumb = $("crumb");
    const activeButton = document.querySelector(`[data-view="${view}"]`);
    if (crumb && activeButton) crumb.textContent = activeButton.textContent.trim();
    $("side")?.classList.remove("open");
    return true;
  }

  function initVersionBadge() {
    const versionTargets = document.querySelectorAll("[data-app-version], #appVersion");
    versionTargets.forEach((el) => {
      el.textContent = APP_VERSION;
    });
  }

  function initTheme() {
    const themeSelect = $("themeSelect");
    let savedTheme = "";
    try {
      savedTheme = localStorage.getItem("neiltzy_theme") || "";
    } catch (_) {}

    if (themeSelect) {
      if (savedTheme && [...themeSelect.options].some((opt) => opt.value === savedTheme)) {
        themeSelect.value = savedTheme;
      }
      if (!themeSelect.dataset.bound) {
        themeSelect.dataset.bound = "1";
        themeSelect.addEventListener("change", (e) => {
          applyTheme(e.target.value);
        });
      }
      applyTheme(themeSelect.value);
    } else if (savedTheme) {
      applyTheme(savedTheme);
    }
  }

  async function copyTextSafe(text, buttonEl, statusEl) {
    const value = String(text || "");
    if (!value.trim()) {
      setStatus(statusEl, "Belum ada teks untuk disalin.", true);
      return;
    }

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(value);
      } else {
        throw new Error("Clipboard API unavailable");
      }
      if (buttonEl) {
        const prev = buttonEl.dataset.origLabel || buttonEl.textContent;
        buttonEl.dataset.origLabel = prev;
        buttonEl.textContent = "Tersalin ✓";
        setTimeout(() => {
          if (buttonEl) buttonEl.textContent = prev;
        }, 1800);
      }
      setStatus(statusEl, "Teks berhasil disalin.");
    } catch (_) {
      try {
        const helper = document.createElement("textarea");
        helper.value = value;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        document.execCommand("copy");
        document.body.removeChild(helper);
        if (buttonEl) {
          const prev = buttonEl.dataset.origLabel || buttonEl.textContent;
          buttonEl.textContent = "Tersalin ✓";
          setTimeout(() => {
            if (buttonEl) buttonEl.textContent = prev;
          }, 1800);
        }
        setStatus(statusEl, "Teks berhasil disalin.");
      } catch (err) {
        setStatus(statusEl, `Gagal menyalin: ${err.message || err}`, true);
      }
    }
  }

  function downloadTextFile(filename, content, mimeType = "text/markdown;charset=utf-8") {
    const text = String(content || "");
    if (!text.trim()) return false;
    const blob = new Blob([text], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }

  function saveDraftLocally(entry) {
    try {
      const current = JSON.parse(localStorage.getItem(STORAGE_DRAFTS_KEY) || "[]");
      const next = [{ ...entry, savedAt: new Date().toISOString() }, ...current].slice(0, 20);
      localStorage.setItem(STORAGE_DRAFTS_KEY, JSON.stringify(next));
    } catch (_) {}
  }

  function initFileContextUpload() {
    const fileInput = $("promptContextFile") || $("contextFileUpload");
    const contextArea = $("promptContext");
    const statusEl = $("dashboardStatus") || $("fileUploadStatus");

    if (!fileInput || fileInput.dataset.bound) return;
    fileInput.dataset.bound = "1";

    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;

      const lowerName = file.name.toLowerCase();
      const isAllowed = ALLOWED_EXTS.some((ext) => lowerName.endsWith(ext)) || file.type.startsWith("text/");
      if (!isAllowed) {
        setStatus(statusEl, `Format ${file.name} belum didukung. Gunakan teks/kode (.txt, .md, .json, .js, .py, dll).`, true);
        fileInput.value = "";
        return;
      }

      if (file.size > MAX_UPLOAD_BYTES) {
        setStatus(statusEl, `Ukuran ${file.name} melebihi batas 512 KB.`, true);
        fileInput.value = "";
        return;
      }

      fileInput.disabled = true;
      setStatus(statusEl, `Membaca ${file.name}...`);

      const reader = new FileReader();
      reader.onload = () => {
        const rawContent = String(reader.result || "");
        const block = `\n\n--- FILE: ${file.name} (${APP_VERSION}) ---\n${rawContent}\n--- AKHIR FILE ---`;
        if (contextArea) {
          contextArea.value = (contextArea.value || "").trim()
            ? `${contextArea.value.trim()}${block}`
            : block.trim();
          contextArea.dispatchEvent(new Event("input", { bubbles: true }));
        }
        saveDraftLocally({ type: "uploaded-file", name: file.name, preview: rawContent.slice(0, 400) });
        setStatus(statusEl, `Konteks dari ${file.name} berhasil ditambahkan.`);
        fileInput.disabled = false;
        fileInput.value = "";
      };

      reader.onerror = () => {
        setStatus(statusEl, `Gagal membaca file ${file.name}.`, true);
        fileInput.disabled = false;
        fileInput.value = "";
      };

      reader.readAsText(file);
    });
  }

  function initPromptAndResearch() {
    const makePromptBtn = $("makePrompt");
    const promptGoalEl = $("promptGoal");
    const promptContextEl = $("promptContext");
    const promptModelEl = $("promptModel");
    const promptResultEl = $("promptResult");
    const copyPromptBtn = $("copyPrompt");
    const savePromptBtn = $("savePromptBtn") || $("downloadPromptBtn");

    const researchBtn = $("researchPrepare");
    const researchTopicEl = $("researchTopic");
    const researchFocusEl = $("researchFocus");
    const researchOutputEl = $("researchOutput");
    const saveResearchBtn = $("saveResearchBtn") || $("downloadResearchBtn");
    const statusEl = $("dashboardStatus");

    if (makePromptBtn && !makePromptBtn.dataset.bound) {
      makePromptBtn.dataset.bound = "1";
      makePromptBtn.addEventListener("click", () => {
        const goal = (promptGoalEl && promptGoalEl.value ? promptGoalEl.value : "").trim();
        if (!goal) {
          if (promptGoalEl && typeof promptGoalEl.focus === "function") promptGoalEl.focus();
          setStatus(statusEl, "Masukkan tujuan prompt terlebih dahulu.", true);
          return;
        }

        const context = (promptContextEl && promptContextEl.value ? promptContextEl.value : "").trim();
        const role = (promptModelEl && promptModelEl.value ? promptModelEl.value : "asisten teknis ahli").trim();

        const result = [
          `Bertindaklah sebagai ${role} (NEILTzy AI ${APP_VERSION}).`,
          "",
          "TUJUAN:",
          goal,
          "",
          "KONTEKS DAN KEBUTUHAN:",
          context || "Minta klarifikasi jika informasi penting belum tersedia.",
          "",
          "INSTRUKSI:",
          "1. Analisis kebutuhan sebelum menjawab.",
          "2. Berikan hasil yang akurat, terstruktur, dan dapat diterapkan.",
          "3. Nyatakan asumsi dan keterbatasan secara jelas.",
          "4. Gunakan format yang mudah dipahami.",
          "5. Jangan mengarang fakta atau sumber."
        ].join("\n");

        if (promptResultEl) {
          promptResultEl.value = result;
          promptResultEl.dispatchEvent(new Event("input", { bubbles: true }));
        }
        saveDraftLocally({ type: "prompt", goal, content: result });
        setStatus(statusEl, "Prompt berhasil disusun.");
      });
    }

    if (copyPromptBtn && !copyPromptBtn.dataset.bound) {
      copyPromptBtn.dataset.bound = "1";
      copyPromptBtn.addEventListener("click", async () => {
        const currentVal = promptResultEl ? promptResultEl.value : "";
        await copyTextSafe(currentVal, copyPromptBtn, statusEl);
      });
    }

    if (savePromptBtn && !savePromptBtn.dataset.bound) {
      savePromptBtn.dataset.bound = "1";
      savePromptBtn.addEventListener("click", () => {
        const currentVal = (promptResultEl && promptResultEl.value ? promptResultEl.value : "").trim();
        if (!currentVal) {
          setStatus(statusEl, "Buat prompt terlebih dahulu sebelum menyimpan file.", true);
          return;
        }
        saveDraftLocally({ type: "prompt-export", content: currentVal });
        downloadTextFile(`neiltzy-prompt-${Date.now()}.md`, currentVal);
        setStatus(statusEl, "Prompt tersimpan ke riwayat lokal dan file .md diunduh.");
      });
    }

    if (researchBtn && !researchBtn.dataset.bound) {
      researchBtn.dataset.bound = "1";
      researchBtn.addEventListener("click", () => {
        const topic = (researchTopicEl && researchTopicEl.value ? researchTopicEl.value : "").trim();
        if (!topic) {
          if (researchTopicEl && typeof researchTopicEl.focus === "function") researchTopicEl.focus();
          setStatus(statusEl, "Masukkan topik riset terlebih dahulu.", true);
          return;
        }

        const focus = (researchFocusEl && researchFocusEl.value ? researchFocusEl.value : "").trim();
        const outline = [
          `KERANGKA RISET: ${topic} (${APP_VERSION})`,
          "",
          "1. Definisi dan latar belakang",
          "2. Pertanyaan utama",
          "3. Fakta dan data yang perlu diverifikasi",
          "4. Perspektif dan perbandingan",
          "5. Risiko, peluang, dan dampak",
          "6. Kesimpulan berbasis bukti",
          "",
          `Fokus: ${focus || "Umum dan menyeluruh"}`,
          "",
          "Catatan: Ini kerangka awal, bukan hasil pencarian sumber otomatis."
        ].join("\n");

        if (researchOutputEl) {
          researchOutputEl.value = outline;
          researchOutputEl.dispatchEvent(new Event("input", { bubbles: true }));
        }
        saveDraftLocally({ type: "research", topic, content: outline });
        setStatus(statusEl, "Kerangka riset berhasil dibuat.");
      });
    }

    if (saveResearchBtn && !saveResearchBtn.dataset.bound) {
      saveResearchBtn.dataset.bound = "1";
      saveResearchBtn.addEventListener("click", () => {
        const currentVal = (researchOutputEl && researchOutputEl.value ? researchOutputEl.value : "").trim();
        if (!currentVal) {
          setStatus(statusEl, "Buat kerangka riset terlebih dahulu sebelum menyimpan file.", true);
          return;
        }
        saveDraftLocally({ type: "research-export", content: currentVal });
        downloadTextFile(`neiltzy-riset-${Date.now()}.md`, currentVal);
        setStatus(statusEl, "Kerangka riset tersimpan ke riwayat lokal dan file .md diunduh.");
      });
    }
  }


  async function loadAccountCard() {
    const status = $("idCardStatus"), message = $("idCardMessage"), visual = $("idCardVisual");
    const printButton = $("idCardPrint");
    if (!status || !message || !visual) return;
    status.textContent = "Memverifikasi…";
    message.textContent = "Mengambil catatan kartu dari server NEILTzy.";
    visual.hidden = true;
    if (printButton) printButton.disabled = true;
    try {
      const response = await fetch("/api/auth", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "account_card" })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.success || !payload.card) {
        throw new Error(payload?.error || "Kartu tidak dapat diverifikasi. Silakan masuk kembali.");
      }
      const card = payload.card;
      $("idCardName").textContent = card.name || "Pengguna NEILTzy";
      $("idCardEmail").textContent = card.email || "—";
      $("idCardAccountId").textContent = card.accountId || "—";
      $("idCardSerial").textContent = card.serial || "—";
      $("idCardIssued").textContent = card.issuedAt ? new Date(card.issuedAt).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—";
      $("idCardState").textContent = card.status === "active" ? "ACTIVE" : "INACTIVE";
      visual.hidden = false;
      status.textContent = card.status === "active" ? "SERVER VERIFIED" : "NONAKTIF";
      message.textContent = "Kartu ditemukan pada Account Vault dan cocok dengan akun yang sedang Sign In.";
      if (printButton) printButton.disabled = card.status !== "active";
    } catch (error) {
      status.textContent = "BELUM TERVERIFIKASI";
      message.textContent = error?.message || "Terjadi kendala saat memverifikasi kartu.";
    }
  }

  $("idCardRefresh")?.addEventListener("click", loadAccountCard);
  $("idCardPrint")?.addEventListener("click", () => {
    if (!$("idCardVisual") || $("idCardVisual").hidden) return;
    window.print();
  });

  async function requestVerifiedSession() {
    let attempt = 0;
    const options = {
      credentials: "same-origin",
      body: JSON.stringify({ action: "session" }),
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json" }
    };
    const tryFetch = () => fetch("/api/auth", options).catch((err) => (
      attempt++ < 2 ? tryFetch() : Promise.reject(err)
    ));
    return tryFetch();
  }

  async function loadAccountProfile() {
    const status = $("accountProvider");
    const setText = (id, value) => {
      const element = $(id);
      if (element) element.textContent = value;
    };
    const setValue = (id, value) => {
      const element = $(id);
      if (element && "value" in element) element.value = value;
    };

    if (status) status.textContent = "Memuat identitas akun…";
    try {
      const response = await requestVerifiedSession();
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.success || payload.status !== "authenticated" || !payload.user) {
        throw new Error(payload?.error || "Sesi akun tidak dapat diverifikasi.");
      }

      const user = payload.user;
      const name = String(user.name || "").trim();
      const email = String(user.email || "").trim();
      const displayName = name || "Pengguna NEILTzy";

      setText("accountName", displayName);
      setText("accountEmail", email || "Email belum tersedia");
      setText("accountProvider", "Sesi akun terverifikasi");
      setText("welcomeName", displayName);
      setText("miniName", displayName);
      setText("miniEmail", email || "—");

      setValue("fieldName", name);
      setValue("fieldEmail", email);
      const identities = Array.isArray(payload.identities) ? payload.identities : [];
      const googleIdentity = identities.find((identity) => identity.provider === "google" || identity.provider === "supabase-google");
      const githubIdentity = identities.find((identity) => identity.provider === "github");
      setValue("fieldGoogle", googleIdentity
        ? [googleIdentity.displayName || "Terhubung", googleIdentity.email || "", googleIdentity.emailVerified ? "email terverifikasi" : "email belum terverifikasi"].filter(Boolean).join(" • ")
        : "Belum terhubung");
      setValue("fieldGithub", githubIdentity
        ? (githubIdentity.username ? "@" + githubIdentity.username : "Terhubung")
        : "Belum terhubung");
      setValue("fieldGithubVerification", githubIdentity
        ? [githubIdentity.email || "", githubIdentity.emailVerified ? "email terverifikasi" : "email belum terverifikasi"].filter(Boolean).join(" • ")
        : "Belum terhubung");
      if (status) {
        const linkedProviders = [];
        if (googleIdentity) linkedProviders.push("Google terhubung");
        if (githubIdentity) linkedProviders.push("GitHub terhubung");
        status.textContent = linkedProviders.length
          ? "Sesi akun terverifikasi • " + linkedProviders.join(" • ")
          : "Sesi akun terverifikasi";
      }

      const initials = (name || email || "U").trim().charAt(0).toUpperCase();
      setText("accountAvatar", initials);
      setText("miniAvatar", initials);
      setText("profileButton", initials);
    } catch (error) {
      if (status) status.textContent = "Profil belum dapat dimuat";
      setText("accountName", "Profil belum tersedia");
      setText("accountEmail", "Data profil belum berhasil diambil dari server.");
      console.warn("NEILTzy account profile could not be loaded:", error);
    }
  }

function openLogoutModal() {
  return new Promise((resolve) => {
    const modal = document.createElement("div");
    modal.className = "nd-logout-modal";
    modal.setAttribute?.("role", "dialog");
    modal.setAttribute?.("aria-modal", "true");
    modal.setAttribute?.("aria-labelledby", "nd-logout-title");
    modal.tabIndex = -1;

    const panel = document.createElement("section");
    panel.className = "nd-logout-dialog";
    const title = document.createElement("h2");
    title.id = "nd-logout-title";
    title.textContent = "Keluar dari NEILTzy AI?";
    const description = document.createElement("p");
    description.textContent = "Sesi akun akan dicabut dari server. Kamu perlu masuk kembali untuk membuka workspace.";
    const actions = document.createElement("div");
    actions.className = "nd-logout-actions";

    const stayBtn = document.createElement("button");
    stayBtn.type = "button";
    stayBtn.className = "nd-logout-cancel";
    stayBtn.textContent = "Tinggal di dashboard";
    const logoutBtn = document.createElement("button");
    logoutBtn.type = "button";
    logoutBtn.className = "nd-logout-confirm";
    logoutBtn.textContent = "Keluar";

    let settled = false;
    const finish = (choice) => {
      if (settled) return;
      settled = true;
      modal.remove();
      resolve(choice);
    };
    stayBtn.addEventListener("click", () => finish(false));
    logoutBtn.addEventListener("click", () => finish(true));
    modal.addEventListener("click", (event) => {
      if (event.target === modal) finish(false);
    });
    modal.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault?.();
        finish(false);
      }
    });

    actions.appendChild(stayBtn);
    actions.appendChild(logoutBtn);
    panel.appendChild(title);
    panel.appendChild(description);
    panel.appendChild(actions);
    modal.appendChild(panel);
    document.body?.appendChild(modal);
    stayBtn.focus?.();
  });
}

async function handleDashboardLogout() {
  const logoutButton = document.getElementById("logout");
  if (logoutButton?.disabled) return;
  const previousLabel = logoutButton?.textContent || "Quit or Leave";
  if (logoutButton) { logoutButton.disabled = true; logoutButton.textContent = "Memproses…"; }
  try {
    const confirmed = await openLogoutModal();
    if (!confirmed) return;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    let response;
    try {
      response = await fetch("/api/auth", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeoutId);
    }
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.success) throw new Error(result?.error || "Server belum mengonfirmasi pencabutan sesi.");
    localStorage.removeItem("neiltzy_token");
    localStorage.removeItem("auth_token");
    window.location.assign("/");
  } catch (error) {
    console.warn("NEILTzy dashboard logout could not be confirmed:", error);
    const message = error?.name === "AbortError"
      ? "Logout belum berhasil: permintaan melewati batas waktu. Status sesi belum dapat dipastikan; periksa koneksi lalu coba lagi."
      : "Logout belum berhasil karena server belum mengonfirmasi pencabutan sesi. Sesi tetap dipertahankan. Periksa koneksi lalu coba lagi.";
    window.alert(message);
  } finally {
    if (logoutButton) { logoutButton.disabled = false; logoutButton.textContent = previousLabel; }
  }
}

function initDashboard() {
    initVersionBadge();
    initTheme();
    loadAccountProfile();
    loadAccountCard();
    initFileContextUpload();
    initPromptAndResearch();
    const logoutButton = $("logout");
    if (logoutButton && !logoutButton.dataset.bound) {
      logoutButton.dataset.bound = "1";
      logoutButton.addEventListener("click", handleDashboardLogout);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDashboard, { once: true });
  } else {
    initDashboard();
  }
})();
