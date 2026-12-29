"""Direct-link inspection and bounded download jobs.

This module intentionally does not scrape media platforms or bypass access controls.
"""
from __future__ import annotations

import asyncio
import mimetypes
import os
import re
import shutil
import subprocess
import uuid
from dataclasses import dataclass, asdict
from pathlib import Path
from urllib.parse import unquote, urlsplit
from email.message import Message

import httpx

from .security import validate_public_host, validate_url_syntax, UnsafeURLError

MAX_FILE_BYTES = int(os.getenv("MAX_FILE_BYTES", str(512 * 1024 * 1024)))
MAX_REDIRECTS = 4
TIMEOUT = httpx.Timeout(20.0, read=60.0)
TEMP_DIR = Path(os.getenv("DOWNLOAD_TEMP_DIR", ".tmp_downloads"))
TEMP_DIR.mkdir(parents=True, exist_ok=True)

AUDIO_OUTPUTS = {"mp3", "wav", "flac", "m4a", "ogg"}
AUDIO_MIME_PREFIXES = ("audio/",)
VIDEO_MIME_PREFIXES = ("video/",)


@dataclass
class Job:
    id: str
    status: str = "queued"
    progress: float = 0.0
    filename: str | None = None
    error: str | None = None
    path: str | None = None
    task: asyncio.Task | None = None


JOBS: dict[str, Job] = {}


def _filename_from_headers(url: str, headers: httpx.Headers) -> str:
    disposition = headers.get("content-disposition", "")
    match = re.search(r"filename\*=UTF-8''([^;]+)|filename=\"?([^\";]+)", disposition, re.I)
    candidate = unquote(match.group(1) or match.group(2)) if match else Path(urlsplit(url).path).name
    candidate = re.sub(r"[^A-Za-z0-9._ -]", "_", candidate).strip(" .")
    return (candidate or "download")[:160]


def _mime_from_headers(headers: httpx.Headers, filename: str) -> str:
    content_type = headers.get("content-type", "").split(";")[0].strip().lower()
    if content_type and content_type != "application/octet-stream":
        return content_type
    return mimetypes.guess_type(filename)[0] or "application/octet-stream"


async def _request_checked(client: httpx.AsyncClient, url: str, method: str = "HEAD"):
    current = validate_url_syntax(url)
    for _ in range(MAX_REDIRECTS + 1):
        validate_public_host(current)
        request = client.build_request(method, current)
        response = await client.send(request, stream=True, follow_redirects=False)
        if response.status_code in {301, 302, 303, 307, 308}:
            location = response.headers.get("location")
            await response.aclose()
            if not location:
                raise ValueError("El servidor devolvió una redirección incompleta.")
            current = str(response.url.join(location))
            continue
        return response, current
    raise ValueError("Demasiadas redirecciones.")


async def analyze_url(raw_url: str) -> dict:
    safe_url = validate_url_syntax(raw_url)
    async with httpx.AsyncClient(timeout=TIMEOUT, headers={"User-Agent": "UniversalDownloader/0.1"}) as client:
        try:
            response, final_url = await _request_checked(client, safe_url, "HEAD")
            if response.status_code in {405, 501}:
                await response.aclose()
                response, final_url = await _request_checked(client, safe_url, "GET")
            if response.status_code >= 400:
                raise ValueError(f"El servidor respondió HTTP {response.status_code}.")
            filename = _filename_from_headers(final_url, response.headers)
            mime = _mime_from_headers(response.headers, filename)
            length_header = response.headers.get("content-length")
            size = int(length_header) if length_header and length_header.isdigit() else None
            if size is not None and size > MAX_FILE_BYTES:
                raise ValueError(f"El archivo supera el límite de {MAX_FILE_BYTES // (1024 * 1024)} MB.")
            accept_ranges = "bytes" in response.headers.get("accept-ranges", "").lower()
            options = [{"format": "original", "label": "Archivo original", "available": True}]
            if mime.startswith(AUDIO_MIME_PREFIXES) and shutil.which("ffmpeg"):
                for fmt in sorted(AUDIO_OUTPUTS):
                    if filename.lower().rsplit(".", 1)[-1] != fmt:
                        options.append({"format": fmt, "label": fmt.upper(), "available": True})
            return {
                "url": final_url,
                "provider": urlsplit(final_url).hostname,
                "type": _classify(mime),
                "mime_type": mime,
                "filename": filename,
                "size_bytes": size,
                "size_label": _human_size(size),
                "accept_ranges": accept_ranges,
                "options": options,
                "note": "Metadatos obtenidos del servidor. Solo se muestra el archivo original y conversiones locales compatibles.",
            }
        finally:
            if "response" in locals():
                await response.aclose()


def _classify(mime: str) -> str:
    if mime.startswith("video/"): return "video"
    if mime.startswith("audio/"): return "audio"
    if mime.startswith("image/"): return "image"
    if mime in {"application/pdf"} or mime.startswith("text/") or "document" in mime or "epub" in mime: return "document"
    if "zip" in mime or "compressed" in mime or "rar" in mime: return "archive"
    return "other"


def _human_size(size: int | None) -> str:
    if size is None: return "Desconocido"
    value = float(size)
    for unit in ("B", "KB", "MB", "GB"):
        if value < 1024 or unit == "GB": return f"{value:.1f} {unit}"
        value /= 1024
    return "Desconocido"


async def start_download(raw_url: str, output_format: str = "original") -> Job:
    safe_url = validate_url_syntax(raw_url)
    validate_public_host(safe_url)
    job = Job(id=uuid.uuid4().hex)
    JOBS[job.id] = job
    job.task = asyncio.create_task(_download_worker(job, safe_url, output_format))
    return job


async def _download_worker(job: Job, url: str, output_format: str) -> None:
    source_path = TEMP_DIR / f"{job.id}.source"
    try:
        job.status = "downloading"
        async with httpx.AsyncClient(timeout=TIMEOUT, headers={"User-Agent": "UniversalDownloader/0.1"}) as client:
            response, final_url = await _request_checked(client, url, "GET")
            async with response:
                if response.status_code >= 400:
                    raise ValueError(f"El servidor respondió HTTP {response.status_code}.")
                total = int(response.headers.get("content-length", "0") or 0)
                if total > MAX_FILE_BYTES:
                    raise ValueError("El archivo supera el límite permitido.")
                filename = _filename_from_headers(final_url, response.headers)
                mime = _mime_from_headers(response.headers, filename)
                if output_format != "original" and not (mime.startswith("audio/") and output_format in AUDIO_OUTPUTS and shutil.which("ffmpeg")):
                    raise ValueError("La conversión solicitada no está disponible para este tipo de archivo.")
                received = 0
                with source_path.open("wb") as handle:
                    async for chunk in response.aiter_bytes(64 * 1024):
                        if asyncio.current_task() and asyncio.current_task().cancelling():
                            raise asyncio.CancelledError()
                        received += len(chunk)
                        if received > MAX_FILE_BYTES:
                            raise ValueError("El archivo superó el límite permitido durante la descarga.")
                        handle.write(chunk)
                        job.progress = min(95.0, received / total * 95.0) if total else 0.0
                if not received:
                    raise ValueError("El servidor no entregó contenido descargable.")
        final_path = source_path
        if output_format != "original":
            job.status = "converting"
            final_path = TEMP_DIR / f"{job.id}.{output_format}"
            proc = await asyncio.create_subprocess_exec(
                "ffmpeg", "-nostdin", "-v", "error", "-i", str(source_path),
                "-y", str(final_path), stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.PIPE
            )
            _, stderr = await proc.communicate()
            if proc.returncode != 0:
                raise ValueError("FFmpeg no pudo convertir el archivo: " + stderr.decode(errors="replace")[:240])
            source_path.unlink(missing_ok=True)
        job.path = str(final_path)
        job.filename = final_path.name if output_format != "original" else filename
        job.progress = 100.0
        job.status = "completed"
    except asyncio.CancelledError:
        job.status = "cancelled"
        raise
    except (httpx.HTTPError, OSError, ValueError, UnsafeURLError) as exc:
        job.status = "error"
        job.error = str(exc)
    finally:
        source_path.unlink(missing_ok=True)


def get_job(job_id: str) -> Job | None:
    return JOBS.get(job_id)


def cancel_job(job_id: str) -> bool:
    job = JOBS.get(job_id)
    if not job or not job.task or job.task.done():
        return False
    job.task.cancel()
    if job.path:
        Path(job.path).unlink(missing_ok=True)
    return True


def cleanup_expired_jobs(max_age_seconds: int = 3600) -> None:
    import time
    now = time.time()
    for job_id, job in list(JOBS.items()):
        paths = [Path(job.path)] if job.path else []
        if job.status in {"completed", "error", "cancelled"}:
            for path in paths:
                try:
                    if now - path.stat().st_mtime > max_age_seconds:
                        path.unlink(missing_ok=True)
                        JOBS.pop(job_id, None)
                except FileNotFoundError:
                    JOBS.pop(job_id, None)
