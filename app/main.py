from __future__ import annotations

import asyncio
import mimetypes
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles

from .schemas import AnalyzeRequest, DownloadRequest
from .security import UnsafeURLError
from .downloader import analyze_url, start_download, get_job, cancel_job, cleanup_expired_jobs

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR.parent / "static"


@asynccontextmanager
async def lifespan(app: FastAPI):
    async def janitor():
        while True:
            cleanup_expired_jobs()
            await asyncio.sleep(300)
    task = asyncio.create_task(janitor())
    yield
    task.cancel()


app = FastAPI(title="Universal Downloader", version="0.1.0", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/", response_class=HTMLResponse)
async def home():
    return (STATIC_DIR / "index.html").read_text(encoding="utf-8")


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "Universal Downloader"}


@app.post("/api/analyze")
async def analyze(body: AnalyzeRequest):
    try:
        return await analyze_url(body.url)
    except (UnsafeURLError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        raise HTTPException(status_code=502, detail="No se pudo analizar el enlace. Comprueba que sea público y accesible.")


@app.post("/api/download")
async def download(body: DownloadRequest):
    try:
        job = await start_download(body.url, body.output_format)
        return {"id": job.id, "status": job.status, "progress": job.progress}
    except (UnsafeURLError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/jobs/{job_id}")
async def job_status(job_id: str):
    job = get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Descarga no encontrada o expirada.")
    return {"id": job.id, "status": job.status, "progress": round(job.progress, 1), "filename": job.filename, "error": job.error}


@app.get("/api/jobs/{job_id}/file")
async def job_file(job_id: str):
    job = get_job(job_id)
    if not job or job.status != "completed" or not job.path:
        raise HTTPException(status_code=409, detail="El archivo todavía no está listo.")
    path = Path(job.path)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="El archivo temporal ya no está disponible.")
    media_type = mimetypes.guess_type(job.filename or path.name)[0] or "application/octet-stream"
    return FileResponse(path, media_type=media_type, filename=job.filename or path.name, background=None)


@app.delete("/api/jobs/{job_id}")
async def cancel(job_id: str):
    if not cancel_job(job_id):
        raise HTTPException(status_code=409, detail="La descarga ya terminó o no existe.")
    return {"status": "cancelling"}
