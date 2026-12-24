(() => {
  const $ = (id) => document.getElementById(id);
  const names = {
    overview: "Overview",
    chat: "AI Chat",
    coding: "AI Coding",
    creative: "Creative Studio",
    prompts: "Prompt Generator",
    research: "AI Research",
    projects: "Projects & Files",
    developer: "Developer Center",
    history: "History",
    account: "Account & Profile",
    settings: "Settings",
    admin: "Admin Mode",
  };

  function show(view) {
    if (!names[view]) view = "overview";
    // The full conversation workspace is a dedicated page, not a dashboard placeholder.
    if (view === "chat") {
      window.location.assign("/chat.html");
      return;
    }
    document.querySelectorAll(".nd-page").forEach((p) =>
      p.classList.toggle("active", p.id === "page-" + view)
    );
    document.querySelectorAll("#nav button").forEach((b) =>
      b.classList.toggle("active", b.dataset.view === view)
    );
    $("crumb").textContent = names[view];
    $("side").classList.remove("open");
    history.replaceState(null, "", "#" + view);
  }

  document.querySelectorAll("[data-view]").forEach((b) =>
    b.addEventListener("click", () => show(b.dataset.view))
  );
  document.querySelectorAll("[data-open]").forEach((b) =>
    b.addEventListener("click", () => show(b.dataset.open))
  );
  $("menu").addEventListener("click", () => $("side").classList.toggle("open"));
  $("profileButton").addEventListener("click", () => show("account"));
})();

function openLogoutModal() {
  return new Promise((resolve) => {
    const existing = document.getElementById("neiltzyLogoutModal");
    if (existing) existing.remove();

    const backdrop = document.createElement("div");
    backdrop.id = "neiltzyLogoutModal";
    backdrop.style.cssText =
      "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(4,10,18,.72);backdrop-filter:blur(4px);";

    const box = document.createElement("div");
    box.style.cssText =
      "width:100%;max-width:360px;padding:20px;border-radius:14px;background:#0b1522;border:1px solid rgba(119,188,220,.28);color:#e8fbff;box-shadow:0 20px 50px rgba(0,0,0,.55);";

    const title = document.createElement("h3");
    title.textContent = "Keluar dari Dashboard?";
    title.style.cssText = "margin:0 0 8px;font-size:17px;";

    const desc = document.createElement("p");
    desc.textContent =
      "Sesi aktif akan diakhiri di server jika Anda memilih Keluar. Pilih tindakan yang Anda inginkan:";
    desc.style.cssText =
      "margin:0 0 18px;font-size:13px;line-height:1.5;color:#a9dce8;";

    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;gap:10px;justify-content:flex-end;";

    const stayBtn = document.createElement("button");
    stayBtn.type = "button";
    stayBtn.textContent = "Tinggal di dashboard";
    stayBtn.style.cssText =
      "flex:1;padding:10px 12px;border-radius:9px;border:1px solid rgba(119,188,220,.35);background:rgba(20,43,61,.55);color:#d8f3fa;font-size:12px;font-weight:600;cursor:pointer;";

    const exitBtn = document.createElement("button");
    exitBtn.type = "button";
    exitBtn.textContent = "Keluar";
    exitBtn.style.cssText =
      "flex:1;padding:10px 12px;border-radius:9px;border:1px solid rgba(255,110,110,.45);background:rgba(160,32,48,.75);color:#fff;font-size:12px;font-weight:700;cursor:pointer;";

    const cleanup = (choice) => {
      backdrop.remove();
      resolve(choice);
    };

    stayBtn.addEventListener("click", () => cleanup(false));
    exitBtn.addEventListener("click", () => cleanup(true));
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) cleanup(false);
    });

    actions.append(stayBtn, exitBtn);
    box.append(title, desc, actions);
    backdrop.appendChild(box);
    document.body.appendChild(backdrop);
    stayBtn.focus();
  });
}

const logoutBtn = document.getElementById("logout");
if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    if (logoutBtn.disabled) return;
    const confirmed = await openLogoutModal();
    if (!confirmed) return;

    logoutBtn.disabled = true;
    const previousLabel = logoutBtn.textContent;
    logoutBtn.textContent = "Mengakhiri sesi...";
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(
          result?.error || "Server belum mengonfirmasi pencabutan sesi."
        );
      }
      localStorage.removeItem("neiltzy_token");
      localStorage.removeItem("auth_token");
      location.replace("/");
    } catch (error) {
      console.warn("NEILTzy server logout could not be confirmed:", error);
      logoutBtn.disabled = false;
      logoutBtn.textContent = previousLabel;
      alert(
        "Logout belum berhasil: " +
          (error?.message || "Sesi server belum tercabut.")
      );
    }
  });
}

function initDeveloperPhotoEditor(userStoragePrefix) {
  // One-tap photo replacement for the dashboard hero and all module cards.
  const photoTargets = [
    {
      id: "hero",
      el: document.querySelector(".nd-hero"),
      key: userStoragePrefix + "photo_hero",
      kind: "hero",
    },
    ...Array.from(document.querySelectorAll(".nd-tile")).map((el, i) => ({
      id: "tile-" + (i + 1),
      el,
      key: userStoragePrefix + "photo_tile_" + (i + 1),
      kind: "tile",
    })),
  ].filter((x) => x.el);

  const photoPicker = document.createElement("input");
  photoPicker.type = "file";
  photoPicker.accept = "image/*";
  photoPicker.hidden = true;
  document.body.appendChild(photoPicker);

  let activePhotoTarget = null;
  function applyPhoto(target, data) {
    if (target.kind === "hero") {
      target.el.style.backgroundImage =
        "linear-gradient(90deg,rgba(5,17,29,.96) 0%,rgba(7,25,40,.88) 48%,rgba(8,18,32,.25) 100%),url(" +
        JSON.stringify(data) +
        ")";
    } else {
      target.el.style.setProperty(
        "--tile-photo",
        "url(" + JSON.stringify(data) + ")"
      );
    }
  }
});$("makePrompt").addEventListener("click",()=>{const goal=$("promptGoal").value.trim();if(!goal){$("promptGoal").focus();return;}const context=$("promptContext").value.trim();$("promptResult").value="Bertindaklah sebagai ahli "+$("promptModel").value+".\n\nTUJUAN:\n"+goal+"\n\nKONTEKS DAN KEBUTUHAN:\n"+(context||"Minta klarifikasi jika informasi penting belum tersedia.")+"\n\nINSTRUKSI:\n1. Analisis kebutuhan sebelum menjawab.\n2. Berikan hasil yang akurat, terstruktur, dan dapat diterapkan.\n3. Nyatakan asumsi dan keterbatasan.\n4. Gunakan format yang mudah dipahami.\n5. Jangan mengarang fakta atau sumber.";});$("copyPrompt").addEventListener("click",async()=>{const v=$("promptResult").value;if(!v)return;try{await navigator.clipboard.writeText(v);$("copyPrompt").textContent="Tersalin ✓";}catch(e){$("promptResult").select();document.execCommand("copy");$("copyPrompt").textContent="Tersalin ✓";}});$("researchPrepare").addEventListener("click",()=>{const t=$("researchTopic").value.trim();$("researchOutput").textContent=t?"KERANGKA RISET: "+t+"\n\n1. Definisi dan latar belakang\n2. Pertanyaan utama\n3. Fakta dan data yang perlu diverifikasi\n4. Perspektif dan perbandingan\n5. Risiko, peluang, dan dampak\n6. Kesimpulan berbasis bukti\n\nFokus: "+$("researchFocus").value+"\n\nCatatan: ini kerangka awal, bukan hasil pencarian sumber.":"Masukkan topik riset terlebih dahulu.";});$("themeSelect").addEventListener("change",e=>document.body.classList.toggle("high-contrast",e.target.value==="contrast"));
function initDeveloperPhotoEditor(userStoragePrefix){
// One-tap photo replacement for the dashboard hero and all module cards.
const photoTargets=[{id:"hero",el:document.querySelector(".nd-hero"),key:userStoragePrefix+"photo_hero",kind:"hero"},...Array.from(document.querySelectorAll(".nd-tile")).map((el,i)=>({id:"tile-"+(i+1),el,key:userStoragePrefix+"photo_tile_"+(i+1),kind:"tile"}))].filter(x=>x.el);
const photoPicker=document.createElement("input");photoPicker.type="file";photoPicker.accept="image/*";photoPicker.hidden=true;document.body.appendChild(photoPicker);
let activePhotoTarget=null;
function applyPhoto(target,data){if(target.kind==="hero"){target.el.style.backgroundImage="linear-gradient(90deg,rgba(5,17,29,.96) 0%,rgba(7,25,40,.88) 48%,rgba(8,18,32,.25) 100%),url("+JSON.stringify(data)+")";}else{target.el.style.setProperty("--tile-photo","url("+JSON.stringify(data)+")");}}
photoTargets.forEach(target=>{const saved=localStorage.getItem(target.key);if(saved)applyPhoto(target,saved);const button=document.createElement("button");button.type="button";button.className="nd-photo-edit";button.textContent="▧ Ganti foto";button.setAttribute("aria-label","Ganti foto "+(target.kind==="hero"?"banner utama":"modul "+target.id));button.addEventListener("click",()=>{activePhotoTarget=target;photoPicker.click();});target.el.appendChild(button);});
photoPicker.addEventListener("change",()=>{const file=photoPicker.files&&photoPicker.files[0];if(!file||!activePhotoTarget)return;if(!file.type.startsWith("image/")){alert("Pilih file gambar.");return;}const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const max=activePhotoTarget.kind==="hero"?1800:1000,scale=Math.min(1,max/Math.max(img.width,img.height)),canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);const data=canvas.toDataURL("image/webp",.78);try{localStorage.setItem(activePhotoTarget.key,data);applyPhoto(activePhotoTarget,data);}catch(e){alert("Foto terlalu besar untuk penyimpanan browser. Pilih gambar yang lebih kecil.");}};img.onerror=()=>alert("Gambar tidak dapat dibaca.");img.src=reader.result;};reader.readAsDataURL(file);photoPicker.value="";});

  photoTargets.forEach((target) => {
    const saved = localStorage.getItem(target.key);
    if (saved) applyPhoto(target, saved);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "nd-photo-edit";
    button.textContent = "▧ Ganti foto";
    button.setAttribute(
      "aria-label",
      "Ganti foto " +
        (target.kind === "hero" ? "banner utama" : "modul " + target.id)
    );
    button.id = target.id;
    button.addEventListener("click", () => {
      activePhotoTarget = target;
      photoPicker.click();
    });
    target.el.appendChild(button);
  });

  photoPicker.addEventListener("change", () => {
    const file = photoPicker.files && photoPicker.files[0];
    if (!file || !activePhotoTarget) return;
    if (!file.type.startsWith("image/")) {
      alert("Pilih file gambar.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = activePhotoTarget.kind === "hero" ? 1800 : 1000;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas
          .getContext("2d")
          .drawImage(img, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL("image/webp", 0.78);
        try {
          localStorage.setItem(activePhotoTarget.key, data);
          applyPhoto(activePhotoTarget, data);
        } catch (e) {
          alert(
            "Foto terlalu besar untuk penyimpanan browser. Pilih gambar yang lebih kecil."
          );
        }
      };
      img.onerror = () => alert("Gambar tidak dapat dibaca.");
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    photoPicker.value = "";
  });
}

let bootRunning = false;
function showSessionRecovery(message) {
  let panel = document.getElementById("nd-session-recovery");
  if (!panel) {
    panel = document.createElement("div");
    panel.id = "nd-session-recovery";
    panel.setAttribute("role", "status");
    panel.style.cssText =
      "position:fixed;z-index:99999;left:50%;top:18px;transform:translateX(-50%);width:min(92vw,520px);padding:16px 18px;border:1px solid rgba(148,163,184,.35);border-radius:14px;background:#101827;color:#f8fafc;box-shadow:0 12px 36px rgba(0,0,0,.35);font:14px/1.5 system-ui,sans-serif";
    const text = document.createElement("div");
    text.id = "nd-session-recovery-message";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Coba sinkronkan lagi";
    button.style.cssText =
      "margin-top:10px;padding:9px 14px;border:0;border-radius:8px;background:#38bdf8;color:#082f49;font-weight:700";
    button.addEventListener("click", () => {
      boot();
    });
    panel.append(text, button);
    document.body.appendChild(panel);
  }
  document.getElementById("nd-session-recovery-message").textContent =
    "Session masih tersimpan, tetapi server belum dapat dijangkau. " +
    message +
    " Token tidak dihapus. Periksa koneksi atau coba sinkronkan kembali.";
}

async function requestVerifiedSession() {
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "session" }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.success && data.user) return data;
      const error = new Error(
        data?.error || "Server belum dapat memverifikasi session."
      );
      error.status = response.status;
      error.retryable =
        response.status === 408 ||
        response.status === 429 ||
        response.status >= 500;
      throw error;
    } catch (error) {
      lastError = error;
      if (error.name === "AbortError" || !error.status) error.retryable = true;
      if (!error.retryable || attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError || new Error("Session belum dapat diverifikasi.");
}

async function initGoogleDriveIntegration(){
  const statusEl=document.getElementById("gdriveStatus"),connectBtn=document.getElementById("gdriveConnect"),filesBtn=document.getElementById("gdriveFiles"),disconnectBtn=document.getElementById("gdriveDisconnect"),listEl=document.getElementById("gdriveFilesList");
  if(!statusEl||!connectBtn)return;
  async function refresh(){
    statusEl.textContent="Memeriksa status koneksi…";
    try{
      const response=await fetch("/api/integrations/google-drive/status",{credentials:"same-origin",cache:"no-store"});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Status tidak tersedia");
      statusEl.textContent=data.connected?"Terhubung sebagai "+(data.accountEmail||"akun Google"):"Belum terhubung";
      connectBtn.textContent=data.connected?"Hubungkan ulang":"Hubungkan Google Drive";
      filesBtn.hidden=!data.connected;disconnectBtn.hidden=!data.connected;
    }catch(error){statusEl.textContent="Status belum dapat diperiksa. "+error.message;}
  }
  connectBtn.addEventListener("click",()=>{location.assign("/api/integrations/google-drive/connect");});
  filesBtn.addEventListener("click",async()=>{
    filesBtn.disabled=true;listEl.textContent="Memuat file yang diizinkan…";
    try{
      const response=await fetch("/api/integrations/google-drive/files",{credentials:"same-origin",cache:"no-store"});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Gagal memuat file");
      listEl.replaceChildren();
      if(!data.files.length){listEl.textContent="Belum ada file yang dibagikan atau dibuat melalui NEILTzy.";return;}
      const ul=document.createElement("ul");
      for(const file of data.files){
        const li=document.createElement("li"),name=document.createElement("span");
        name.textContent=file.name||"Tanpa nama";li.appendChild(name);
        if(typeof file.webViewLink==="string"){
          try{const link=new URL(file.webViewLink);if(link.protocol==="https:"&&link.hostname==="drive.google.com"){const a=document.createElement("a");a.href=link.href;a.target="_blank";a.rel="noopener noreferrer";a.textContent=" Buka";li.appendChild(a);}}catch(_){}
        }
        ul.appendChild(li);
      }
      listEl.appendChild(ul);
    }catch(error){listEl.textContent=error.message;}
    finally{filesBtn.disabled=false;}
  });
  disconnectBtn.addEventListener("click",async()=>{
    if(!confirm("Putuskan koneksi Google Drive untuk akun NEILTzy ini?"))return;
    disconnectBtn.disabled=true;
    try{const response=await fetch("/api/integrations/google-drive/disconnect",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:"{}"});const data=await response.json();if(!response.ok||!data.success)throw new Error(data.error||"Gagal memutuskan koneksi");listEl.replaceChildren();await refresh();}
    catch(error){alert(error.message);}
    finally{disconnectBtn.disabled=false;}
  });
  await refresh();
}
async function boot(){
  if(bootRunning)return;bootRunning=true;
  try{
    const d=await requestVerifiedSession();
    const recovery=document.getElementById("nd-session-recovery");if(recovery)recovery.remove();
    const u=d.user;
    initGoogleDriveIntegration();
    const userStoragePrefix="nd_user_"+String(u.id||"").replace(/[^a-zA-Z0-9_-]/g,"")+"_";
    if(!u.id)throw new Error("Identitas akun tidak tersedia; penyimpanan profil lokal dinonaktifkan.");
    if(d.isDeveloper===true){document.body.classList.add("nd-developer");initDeveloperPhotoEditor(userStoragePrefix);}
    else{document.body.classList.remove("nd-developer");document.querySelectorAll(".nd-photo-edit").forEach(el=>el.remove());}
    const n=u.name||"Pengguna NEILTzy",email=u.email||"Email tidak tersedia",initial=(n.trim()[0]||"U").toUpperCase();
    ["welcomeName","miniName","accountName"].forEach(id=>$(id).textContent=id==="welcomeName"?n.split(" ")[0]:n);
    ["miniEmail","accountEmail","fieldEmail"].forEach(id=>$(id).textContent=email);
    ["ndAvatar","miniAvatar","accountAvatar"].forEach(id=>$(id).textContent=initial);
    $("fieldName").value=n;$("fieldEmail").value=email;$("fieldGithub").value=u.login||"Tidak tersedia dari data autentikasi";
    $("accountProvider").textContent=u.provider==="github"?"GitHub • Verified":"Verified account";
    $("fieldPhone").value=localStorage.getItem(userStoragePrefix+"phone")||"";$("fieldLocation").value=localStorage.getItem(userStoragePrefix+"location")||"";$("fieldBio").value=localStorage.getItem(userStoragePrefix+"bio")||"";
    ["fieldPhone","fieldLocation","fieldBio"].forEach((id,i)=>$(id).addEventListener("change",e=>localStorage.setItem([userStoragePrefix+"phone",userStoragePrefix+"location",userStoragePrefix+"bio"][i],e.target.value)));
    const view=location.hash.slice(1);if(names[view])show(view);
  }catch(error){
    if(error.retryable){showSessionRecovery(error.message||"Gangguan jaringan sementara.");return;}
    localStorage.removeItem("neiltzy_token");localStorage.removeItem("auth_token");
    alert("Sesi tidak valid atau telah berakhir. Silakan masuk kembali. "+error.message);location.replace("/");
  }finally{bootRunning=false;}
}

boot();

let securityCheckRunning = false;
setInterval(async () => {
  if (securityCheckRunning || document.visibilityState !== "visible") return;
  securityCheckRunning = true;
  try {
    const response = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ action: "heartbeat" }),
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 || response.status === 403 || data.blocked) {
      localStorage.removeItem("neiltzy_token");
      localStorage.removeItem("auth_token");
      alert(
        data.error ||
          "Sesi berakhir atau akun sedang dibatasi. Silakan masuk kembali."
      );
      location.replace("/");
    }
  } catch (error) {
    console.warn("NEILTzy session security check unavailable:", error);
  } finally {
    securityCheckRunning = false;
  }
}, 120000);
