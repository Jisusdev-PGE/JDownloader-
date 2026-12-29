# Universal Downloader para Android

Esta carpeta contiene una app Android nativa (WebView) que abre la instancia HTTPS del backend FastAPI.

## Importante
La APK es el cliente Android. El backend debe estar desplegado en un servidor HTTPS accesible desde el teléfono. Al abrir la app, introduce la URL base del servidor, por ejemplo `https://descargas.tudominio.com`. No introduzcas una dirección localhost: desde el teléfono, localhost apunta al propio teléfono.

## Compilar localmente
Requisitos: JDK 17, Android SDK y Gradle 8.9.

Desde esta carpeta:
```bash
gradle assembleDebug
```
APK: `app/build/outputs/apk/debug/app-debug.apk`

## Compilación en GitHub
Cada push que cambie `android/**` ejecuta el workflow **Build Android APK**. También puede iniciarse manualmente desde Actions. Descarga el artefacto `Universal-Downloader-debug` de la ejecución completada.

La APK de debug sirve para pruebas y no está firmada para distribución en Play Store.
