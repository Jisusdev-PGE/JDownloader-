# JDownloader

Descargador de archivos mediante enlaces directos y fuentes autorizadas.

## 📱 Android APK

La compilación más reciente se publica como archivo **.apk** en [Releases](https://github.com/Jisusdev-PGE/JDownloader-/releases/latest). Descarga `JDownloader-debug.apk` directamente, sin extraer un ZIP.

> La app Android es un cliente WebView y necesita conectarse a una instancia del backend desplegada con HTTPS. El APK por sí solo no incluye el servidor.

## Estado

Versión 1.0.0 en desarrollo. El MVP prioriza descargas HTTP/HTTPS directas, análisis de metadatos, subida de archivos y conversiones locales opcionales.

## Requisitos

- Python 3.11+
- FFmpeg (opcional, para conversiones multimedia)

## Desarrollo

Consulta `docs/ARCHITECTURE.md` y `docs/SECURITY.md`.

```bash
python -m venv .venv
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Abre http://127.0.0.1:8000.

## Alcance seguro

No evade DRM, autenticación, paywalls ni controles de acceso. Descarga únicamente contenido al que tengas autorización.