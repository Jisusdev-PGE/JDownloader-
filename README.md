# Universal Downloader

Aplicación web para analizar y descargar recursos mediante enlaces directos y fuentes autorizadas.

## 📱 Descargar APK para Android

[**Descargar Universal Downloader (APK)**](https://github.com/Jisusdev-PGE/JDownloader-/actions/runs/52558943256)

En la página de GitHub Actions, baja hasta **Artifacts** y descarga `Universal-Downloader-debug`. El archivo es una compilación debug y el artefacto tiene fecha de expiración del 12 de enero de 2027.

> La app Android funciona como cliente WebView y necesita conectarse a una instancia del backend desplegada con HTTPS. El APK por sí solo no incluye el servidor.

## Estado

Primera versión en desarrollo. El MVP prioriza descargas HTTP/HTTPS directas, análisis de metadatos, límites de seguridad y conversiones locales opcionales.

## Requisitos

- Python 3.11+
- FFmpeg (opcional, para conversiones de audio/vídeo)

## Desarrollo

Consulta `docs/ARCHITECTURE.md` y `docs/SECURITY.md` para conocer el diseño y los límites de seguridad.

```bash
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Abre http://127.0.0.1:8000.

## Alcance seguro

No extrae contenido de plataformas que prohíban la descarga, ni evade DRM, autenticación, paywalls o controles de acceso. No se debe usar para descargar contenido sin autorización.
