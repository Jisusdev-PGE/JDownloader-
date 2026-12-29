const $ = (id) => document.getElementById(id);
const form = $("analyze-form");
const input = $("url-input");
const analyzeBtn = $("analyze-btn");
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
function loadHistory(){
  const history = JSON.parse(localStorage.getItem("ud-history") || "[]");
  const list = $("history");
  list.innerHTML = "";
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
    analyzed = data; selectedFormat = "original";
    $("file-name").textContent = data.filename;
    $("file-meta").textContent = prettyType(data.type) + " · " + data.mime_type;
    $("file-size").textContent = data.size_label;
    $("file-host").textContent = data.provider || "";
    $("file-icon").textContent = ({video:"▶",audio:"♫",image:"▧",document:"▤",archive:"▣",other:"◇"})[data.type] || "◇";
    const options = $("format-options"); options.innerHTML = "";
    data.options.forEach(option=>{
      const button = document.createElement("button"); button.type="button"; button.className="format-option"+(option.format==="original"?" selected":"");
      button.textContent = option.label; button.addEventListener("click",()=>{
        selectedFormat=option.format; options.querySelectorAll("button").forEach(x=>x.classList.remove("selected")); button.classList.add("selected");
      }); options.append(button);
    });
    results.classList.remove("hidden");
  }catch(error){showNotice(error.message);}
  finally{analyzeBtn.disabled=false;analyzeBtn.querySelector("span").textContent="Analizar enlace";}
});

downloadBtn.addEventListener("click",async()=>{
  if(!analyzed) return;
  hideNotice(); downloadBtn.disabled=true;
  try{
    const response=await fetch("/api/download",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:analyzed.url,output_format:selectedFormat})});
    const data=await response.json(); if(!response.ok) throw new Error(data.detail || "No se pudo iniciar la descarga.");
    activeJob=data.id; transfer.classList.remove("hidden"); $("progress-bar").style.width="0%"; $("progress-label").textContent="0%"; $("transfer-title").textContent="Descargando archivo"; $("transfer-message").textContent="Conectando con el servidor...";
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
      const fileResponse=await fetch("/api/jobs/"+activeJob+"/file"); if(!fileResponse.ok) throw new Error("No se pudo recuperar el archivo.");
      const blob=await fileResponse.blob(); const objectUrl=URL.createObjectURL(blob);
      const a=document.createElement("a"); a.href=objectUrl; a.download=job.filename || analyzed.filename; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(objectUrl),30000);
      saveHistory(job.filename || analyzed.filename,selectedFormat.toUpperCase()); showNotice("Archivo descargado correctamente.",true); cancelBtn.textContent="Listo"; activeJob=null;
    }else if(["error","cancelled"].includes(job.status)){
      clearInterval(pollTimer); pollTimer=null; activeJob=null; showNotice(job.error || "La descarga fue cancelada.");
    }
  }catch(error){clearInterval(pollTimer);pollTimer=null;activeJob=null;showNotice(error.message);}
}
cancelBtn.addEventListener("click",async()=>{
  if(!activeJob) return;
  try{await fetch("/api/jobs/"+activeJob,{method:"DELETE"});}catch{}
  if(pollTimer) clearInterval(pollTimer); pollTimer=null; activeJob=null; transfer.classList.add("hidden"); showNotice("Descarga cancelada.");
});
loadHistory();
