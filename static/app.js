const $ = (id) => document.getElementById(id);
const form = $("analyze-form");
const input = $("url-input");
const analyzeBtn = $("analyze-btn");
const uploadForm = $("upload-form");
const fileInput = $("file-input");
const uploadBtn = $("upload-btn");
const results = $("results");
const notice = $("notice");
const transfer = $("transfer");
const downloadBtn = $("download-btn");
const cancelBtn = $("cancel-btn");
let analyzed = null;
let selectedFormat = "original";
let activeJob = null;
let pollTimer = null;

function showNotice(message, success = false) {
  notice.textContent = message;
  notice.className = "notice" + (success ? " success" : "");
  notice.classList.remove("hidden");
}
function hideNotice(){ notice.classList.add("hidden"); }
function prettyType(type){ return ({video:"Vídeo",audio:"Audio",image:"Imagen",document:"Documento",archive:"Archivo comprimido",other:"Archivo"})[type] || "Archivo"; }
function showFile(data){
  analyzed = data; selectedFormat = "original";
  $("file-name").textContent = data.title || data.filename || "Video sin título";
  $("file-meta").textContent = prettyType(data.type) + " · " + data.mime_type;
  $("file-size").textContent = data.size_label || "Tamaño desconocido";
  $("file-host").textContent = data.provider || "";
  const video = $("video-preview"), image = $("image-preview"), placeholder = $("media-placeholder");
  video.pause(); video.removeAttribute("src"); video.load();
  image.removeAttribute("src");
  video.classList.add("hidden"); image.classList.add("hidden"); placeholder.classList.remove("hidden");
  if(data.type === "video" && data.source === "url" && data.url){
    video.src = data.url;
    video.classList.remove("hidden"); placeholder.classList.add("hidden");
    video.onloadedmetadata = () => { try { video.currentTime = Math.min(0.15, video.duration || 0.15); } catch {} };
    video.onerror = () => { video.classList.add("hidden"); placeholder.classList.remove("hidden"); };
  } else if(data.type === "image" && data.source === "url" && data.url){
    image.src = data.url; image.classList.remove("hidden"); placeholder.classList.add("hidden");
    image.onerror = () => { image.classList.add("hidden"); placeholder.classList.remove("hidden"); };
  } else {
    placeholder.textContent = ({video:"▶",audio:"♫",image:"▧",document:"▤",archive:"▣",other:"◇"})[data.type] || "◇";
  }
  const options = $("format-options"); options.innerHTML = "";
  (data.options || [{format:"original",label:"Archivo original"}]).forEach(option=>{
    const button = document.createElement("button");
    button.type="button"; button.className="format-option"+(option.format==="original"?" selected":"");
    button.textContent = option.label;
    button.addEventListener("click",()=>{
      selectedFormat=option.format;
      options.querySelectorAll("button").forEach(x=>x.classList.remove("selected"));
      button.classList.add("selected");
    });
    options.append(button);
  });
  downloadBtn.disabled = false;
  results.classList.remove("hidden");
}
function loadHistory(){
  const history = JSON.parse(localStorage.getItem("ud-history") || "[]");
  const list = $("history"); list.innerHTML = "";
  if(!history.length){ list.innerHTML = '<div class="empty-history">Tus descargas completadas aparecerán aquí.</div>'; return; }
  history.slice(0,8).forEach(item => {
    const row = document.createElement("div"); row.className = "history-item";
    const name = document.createElement("strong"); name.textContent = item.name;
    const meta = document.createElement("span"); meta.textContent = item.format + " · " + item.date;
    row.append(name,meta); list.append(row);
  });
}
function saveHistory(name,format){
  const history = JSON.parse(localStorage.getItem("ud-history") || "[]");
  history.unshift({name,format,date:new Date().toLocaleString()});
  localStorage.setItem("ud-history",JSON.stringify(history.slice(0,20))); loadHistory();
}
$("clear-history").addEventListener("click",()=>{localStorage.removeItem("ud-history");loadHistory();});

form.addEventListener("submit", async (event)=>{
  event.preventDefault(); hideNotice(); results.classList.add("hidden"); transfer.classList.add("hidden");
  analyzeBtn.disabled = true; analyzeBtn.querySelector("span").textContent = "Analizando...";
  try{
    const response = await fetch("/api/analyze",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:input.value.trim()})});
    const data = await response.json();
    if(!response.ok) throw new Error(data.detail || "No se pudo analizar el enlace.");
    data.source = "url";
    showFile(data);
  }catch(error){showNotice(error.message);}
  finally{analyzeBtn.disabled=false;analyzeBtn.querySelector("span").textContent="Analizar enlace";}
});

uploadForm.addEventListener("submit", async (event)=>{
  event.preventDefault(); hideNotice();
  const file = fileInput.files[0];
  if(!file){showNotice("Selecciona un archivo primero.");return;}
  uploadBtn.disabled=true; uploadBtn.textContent="Subiendo...";
  try{
    const body = new FormData(); body.append("file",file);
    const response = await fetch("/api/upload",{method:"POST",body});
    const data = await response.json();
    if(!response.ok) throw new Error(data.detail || "No se pudo subir el archivo.");
    data.source = "upload";
    showFile(data);
    showNotice("Archivo recibido. Ya puedes descargarlo desde aquí.",true);
  }catch(error){showNotice(error.message);}
  finally{uploadBtn.disabled=false;uploadBtn.innerHTML='Subir archivo <b>↑</b>';}
});

downloadBtn.addEventListener("click",async()=>{
  if(!analyzed) return;
  hideNotice(); downloadBtn.disabled=true;
  try{
    if(analyzed.source === "upload"){
      const response = await fetch("/api/jobs/"+analyzed.id+"/file");
      if(!response.ok) throw new Error("No se pudo recuperar el archivo subido.");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href=objectUrl; a.download=analyzed.filename;
      document.body.append(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(objectUrl),30000);
      saveHistory(analyzed.filename,"ARCHIVO SUBIDO");
      showNotice("Archivo descargado correctamente.",true);
      return;
    }
    const response=await fetch("/api/download",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:analyzed.url,output_format:selectedFormat})});
    const data=await response.json();
    if(!response.ok) throw new Error(data.detail || "No se pudo iniciar la descarga.");
    activeJob=data.id; transfer.classList.remove("hidden");
    $("progress-bar").style.width="0%"; $("progress-label").textContent="0%";
    $("transfer-title").textContent="Descargando archivo"; $("transfer-message").textContent="Conectando con el servidor...";
    pollTimer=setInterval(pollJob,700);
  }catch(error){showNotice(error.message);}
  finally{downloadBtn.disabled=false;}
});

async function pollJob(){
  if(!activeJob) return;
  try{
    const response=await fetch("/api/jobs/"+activeJob); const job=await response.json();
    if(!response.ok) throw new Error(job.detail || "No se pudo consultar la descarga.");
    $("progress-bar").style.width=job.progress+"%"; $("progress-label").textContent=Math.round(job.progress)+"%";
    $("transfer-title").textContent=job.status==="converting"?"Convirtiendo archivo":job.status==="completed"?"Descarga completada":"Descargando archivo";
    $("transfer-message").textContent=job.status==="converting"?"Procesando el formato solicitado...":job.status==="downloading"?"Recibiendo datos del servidor...":job.status==="completed"?"Preparando el archivo...":"";
    if(job.status==="completed"){
      clearInterval(pollTimer); pollTimer=null;
      const fileResponse=await fetch("/api/jobs/"+activeJob+"/file");
      if(!fileResponse.ok) throw new Error("No se pudo recuperar el archivo.");
      const blob=await fileResponse.blob(); const objectUrl=URL.createObjectURL(blob);
      const a=document.createElement("a"); a.href=objectUrl; a.download=job.filename || analyzed.filename;
      document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(objectUrl),30000);
      saveHistory(job.filename || analyzed.filename,selectedFormat.toUpperCase());
      showNotice("Archivo descargado correctamente.",true); cancelBtn.textContent="Listo"; activeJob=null;
    }else if(["error","cancelled"].includes(job.status)){
      clearInterval(pollTimer); pollTimer=null; activeJob=null; showNotice(job.error || "La descarga fue cancelada.");
    }
  }catch(error){clearInterval(pollTimer);pollTimer=null;activeJob=null;showNotice(error.message);}
}
cancelBtn.addEventListener("click",async()=>{
  if(!activeJob) return;
  try{await fetch("/api/jobs/"+activeJob,{method:"DELETE"});}catch{}
  if(pollTimer) clearInterval(pollTimer); pollTimer=null; activeJob=null;
  transfer.classList.add("hidden"); showNotice("Descarga cancelada.");
});
loadHistory();
