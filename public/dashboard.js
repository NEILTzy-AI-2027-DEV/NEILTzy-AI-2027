(()=>{const $=id=>document.getElementById(id);const token=localStorage.getItem("neiltzy_token")||localStorage.getItem("auth_token");if(!token){location.replace("/");return;}const names={overview:"Overview",chat:"AI Chat",coding:"AI Coding",creative:"Creative Studio",prompts:"Prompt Generator",research:"AI Research",projects:"Projects & Files",developer:"Developer Center",history:"History",account:"Account & Profile",settings:"Settings",admin:"Admin Mode"};function show(view){if(!names[view])view="overview";document.querySelectorAll(".nd-page").forEach(p=>p.classList.toggle("active",p.id==="page-"+view));document.querySelectorAll("#nav button").forEach(b=>b.classList.toggle("active",b.dataset.view===view));$("crumb").textContent=names[view];setMobileMenu(false);history.replaceState(null,"","#"+view);}document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>show(b.dataset.view)));document.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>show(b.dataset.open)));const menuButton=$("menu"),sidePanel=$("side");
function setMobileMenu(open){
  if(!menuButton||!sidePanel)return;
  sidePanel.classList.toggle("open",open);
  menuButton.setAttribute("aria-expanded",String(open));
  menuButton.setAttribute("aria-label",open?"Tutup menu navigasi":"Buka menu navigasi");
  menuButton.textContent=open?"✕":"☰";
}
menuButton?.addEventListener("click",event=>{
  event.preventDefault();
  setMobileMenu(!sidePanel.classList.contains("open"));
});
document.addEventListener("keydown",event=>{if(event.key==="Escape")setMobileMenu(false);});
document.addEventListener("click",event=>{
  if(window.matchMedia("(max-width: 900px)").matches&&sidePanel?.classList.contains("open")&&!sidePanel.contains(event.target)&&!menuButton?.contains(event.target))setMobileMenu(false);
});$("profileButton").addEventListener("click",()=>show("account"));$("logout").addEventListener("click",async()=>{const button=$("logout");if(button.disabled)return;button.disabled=true;const activeToken=(localStorage.getItem("neiltzy_token")||localStorage.getItem("auth_token")||"").trim();try{if(activeToken){const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),8000);try{const response=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"logout",token:activeToken}),keepalive:true,signal:controller.signal});const result=await response.json().catch(()=>null);if(!response.ok||!result?.success)throw new Error(result?.error||"Server belum mengonfirmasi pencabutan sesi.");}finally{clearTimeout(timeout);}}}catch(error){console.warn("NEILTzy server logout could not be confirmed:",error);}finally{localStorage.removeItem("neiltzy_token");localStorage.removeItem("auth_token");location.replace("/");}});$("makePrompt").addEventListener("click",()=>{const goal=$("promptGoal").value.trim();if(!goal){$("promptGoal").focus();return;}const context=$("promptContext").value.trim();$("promptResult").value="Bertindaklah sebagai ahli "+$("promptModel").value+".\n\nTUJUAN:\n"+goal+"\n\nKONTEKS DAN KEBUTUHAN:\n"+(context||"Minta klarifikasi jika informasi penting belum tersedia.")+"\n\nINSTRUKSI:\n1. Analisis kebutuhan sebelum menjawab.\n2. Berikan hasil yang akurat, terstruktur, dan dapat diterapkan.\n3. Nyatakan asumsi dan keterbatasan.\n4. Gunakan format yang mudah dipahami.\n5. Jangan mengarang fakta atau sumber.");});$("copyPrompt").addEventListener("click",async()=>{const v=$("promptResult").value;if(!v)return;try{await navigator.clipboard.writeText(v);$("copyPrompt").textContent="Tersalin ✓";}catch(e){$("promptResult").select();document.execCommand("copy");$("copyPrompt").textContent="Tersalin ✓";}});$("researchPrepare").addEventListener("click",()=>{const t=$("researchTopic").value.trim();$("researchOutput").textContent=t?"KERANGKA RISET: "+t+"\n\n1. Definisi dan latar belakang\n2. Pertanyaan utama\n3. Fakta dan data yang perlu diverifikasi\n4. Perspektif dan perbandingan\n5. Risiko, peluang, dan dampak\n6. Kesimpulan berbasis bukti\n\nFokus: "+$("researchFocus").value+"\n\nCatatan: ini kerangka awal, bukan hasil pencarian sumber.":"Masukkan topik riset terlebih dahulu.";});$("themeSelect").addEventListener("change",e=>document.body.classList.toggle("high-contrast",e.target.value==="contrast"));
const chatModes={chat:{label:"CONVERSATION",title:"Chat dengan NEILTzy AI",placeholder:"Tuliskan pertanyaan atau instruksi yang ingin kamu kerjakan…",action:"Kirim pesan",feedback:"Mode Chat dipilih. Koneksi percakapan dashboard mandiri belum dipasang; workspace chat utama tetap dapat dibuka dari halaman awal."},image:{label:"IMAGE GENERATION",title:"Generate Image",placeholder:"Contoh: Buat ilustrasi futuristik kota Surabaya saat senja, gaya sinematik…",action:"Generate Image",feedback:"Mode Generate Image dipilih. UI siap, tetapi provider dan endpoint generasi gambar belum terhubung. Belum ada gambar yang dibuat."},video:{label:"VIDEO GENERATION",title:"Generate Video",placeholder:"Contoh: Video sinematik 8 detik tentang ombak laut saat matahari terbit…",action:"Generate Video",feedback:"Mode Generate Video dipilih. UI siap, tetapi provider dan endpoint generasi video belum terhubung. Belum ada video yang dibuat."}};
let activeChatMode="chat";
function setChatMode(mode){
  if(!chatModes[mode])return;
  activeChatMode=mode;
  const config=chatModes[mode];
  document.querySelectorAll("[data-chat-mode]").forEach(button=>{const active=button.dataset.chatMode===mode;button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active));});
  $("ndChatModeLabel").textContent=config.label;
  $("ndChatTitle").textContent=config.title;
  $("ndChatPrompt").placeholder=config.placeholder;
  $("ndChatSubmit").innerHTML=config.action+" <b>↗</b>";
  $("ndImageOptions").hidden=mode!=="image";
  $("ndVideoOptions").hidden=mode!=="video";
  $("ndChatFeedback").textContent=config.feedback;
}
document.querySelectorAll("[data-chat-mode]").forEach(button=>button.addEventListener("click",()=>setChatMode(button.dataset.chatMode)));
$("ndChatSubmit").addEventListener("click",()=>{
  const prompt=$("ndChatPrompt").value.trim();
  if(!prompt){$("ndChatPrompt").focus();$("ndChatFeedback").textContent="Masukkan prompt terlebih dahulu.";return;}
  const messages={chat:"Prompt sudah disiapkan, tetapi pengiriman dari panel dashboard belum terhubung ke endpoint chat. Gunakan workspace utama melalui tautan di bawah.",image:"Prompt dan rasio gambar sudah dipilih. Generasi belum dijalankan karena provider gambar dan endpoint backend belum tersedia.",video:"Prompt, rasio, dan durasi video sudah dipilih. Generasi belum dijalankan karena provider video dan endpoint backend belum tersedia."};
  $("ndChatFeedback").textContent=messages[activeChatMode];
});
$("ndChatClear").addEventListener("click",()=>{$("ndChatPrompt").value="";$("ndChatFeedback").textContent="Prompt dibersihkan. Mode "+(activeChatMode==="chat"?"Chat":activeChatMode==="image"?"Generate Image":"Generate Video")+" tetap dipilih.";});

function initDeveloperPhotoEditor(userStoragePrefix){
// One-tap photo replacement for the dashboard hero and all module cards.
const photoTargets=[{id:"hero",el:document.querySelector(".nd-hero"),key:userStoragePrefix+"photo_hero",kind:"hero"},...Array.from(document.querySelectorAll(".nd-tile")).map((el,i)=>({id:"tile-"+(i+1),el,key:userStoragePrefix+"photo_tile_"+(i+1),kind:"tile"}))].filter(x=>x.el);
const photoPicker=document.createElement("input");photoPicker.type="file";photoPicker.accept="image/*";photoPicker.hidden=true;document.body.appendChild(photoPicker);
let activePhotoTarget=null;
function applyPhoto(target,data){if(target.kind==="hero"){target.el.style.backgroundImage="linear-gradient(90deg,rgba(5,17,29,.96) 0%,rgba(7,25,40,.88) 48%,rgba(8,18,32,.25) 100%),url("+JSON.stringify(data)+")";}else{target.el.style.setProperty("--tile-photo","url("+JSON.stringify(data)+")");}}
photoTargets.forEach(target=>{const saved=localStorage.getItem(target.key);if(saved)applyPhoto(target,saved);const button=document.createElement("button");button.type="button";button.className="nd-photo-edit";button.textContent="▧ Ganti foto";button.setAttribute("aria-label","Ganti foto "+(target.kind==="hero"?"banner utama":"modul "+target.id));button.addEventListener("click",()=>{activePhotoTarget=target;photoPicker.click();});target.el.appendChild(button);});
photoPicker.addEventListener("change",()=>{const file=photoPicker.files&&photoPicker.files[0];if(!file||!activePhotoTarget)return;if(!file.type.startsWith("image/")){alert("Pilih file gambar.");return;}const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const max=activePhotoTarget.kind==="hero"?1800:1000,scale=Math.min(1,max/Math.max(img.width,img.height)),canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);const data=canvas.toDataURL("image/webp",.78);try{localStorage.setItem(activePhotoTarget.key,data);applyPhoto(activePhotoTarget,data);}catch(e){alert("Foto terlalu besar untuk penyimpanan browser. Pilih gambar yang lebih kecil.");}};img.onerror=()=>alert("Gambar tidak dapat dibaca.");img.src=reader.result;};reader.readAsDataURL(file);photoPicker.value="";});

}
let bootRunning=false;
function showSessionRecovery(message){
  let panel=document.getElementById("nd-session-recovery");
  if(!panel){
    panel=document.createElement("div");panel.id="nd-session-recovery";panel.setAttribute("role","status");
    panel.style.cssText="position:fixed;z-index:99999;left:50%;top:18px;transform:translateX(-50%);width:min(92vw,520px);padding:16px 18px;border:1px solid rgba(148,163,184,.35);border-radius:14px;background:#101827;color:#f8fafc;box-shadow:0 12px 36px rgba(0,0,0,.35);font:14px/1.5 system-ui,sans-serif";
    const text=document.createElement("div");text.id="nd-session-recovery-message";
    const button=document.createElement("button");button.type="button";button.textContent="Coba sinkronkan lagi";button.style.cssText="margin-top:10px;padding:9px 14px;border:0;border-radius:8px;background:#38bdf8;color:#082f49;font-weight:700";
    button.addEventListener("click",()=>boot());panel.append(text,button);document.body.appendChild(panel);
  }
  document.getElementById("nd-session-recovery-message").textContent="Session masih tersimpan, tetapi server belum dapat dijangkau. "+message+" Token tidak dihapus. Periksa koneksi atau coba sinkronkan kembali.";
}
async function requestVerifiedSession(){
  let lastError=null;
  for(let attempt=0;attempt<3;attempt++){
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),9000);
    try{
      const response=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"session",token}),signal:controller.signal});
      const data=await response.json().catch(()=>null);
      if(response.ok&&data?.success&&data.user)return data;
      const error=new Error(data?.error||"Server belum dapat memverifikasi session.");
      error.status=response.status;
      error.retryable=response.status===408||response.status===429||response.status>=500;
      throw error;
    }catch(error){
      lastError=error;
      if(error.name==="AbortError"||!error.status)error.retryable=true;
      if(!error.retryable||attempt===2)throw error;
      await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
    }finally{clearTimeout(timeout);}
  }
  throw lastError||new Error("Session belum dapat diverifikasi.");
}
async function boot(){
  if(bootRunning)return;bootRunning=true;
  try{
    const d=await requestVerifiedSession();
    const recovery=document.getElementById("nd-session-recovery");if(recovery)recovery.remove();
    const u=d.user;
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
let securityCheckRunning=false;
setInterval(async()=>{
  if(securityCheckRunning||document.visibilityState!=="visible")return;
  const currentToken=localStorage.getItem("neiltzy_token")||localStorage.getItem("auth_token");
  if(!currentToken){location.replace("/");return;}
  securityCheckRunning=true;
  try{
    const response=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"heartbeat",token:currentToken})});
    const data=await response.json().catch(()=>({}));
    if(response.status===401||response.status===403||data.blocked){
      localStorage.removeItem("neiltzy_token");
      localStorage.removeItem("auth_token");
      alert(data.error||"Sesi berakhir atau akun sedang dibatasi. Silakan masuk kembali.");
      location.replace("/");
    }
  }catch(error){
    // Temporary network failures do not revoke a locally stored session.
    console.warn("NEILTzy session security check unavailable:",error);
  }finally{securityCheckRunning=false;}
},120000);
})();