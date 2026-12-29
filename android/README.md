# JDownloader para Android

Aplicación Android nativa (WebView) para abrir una instancia HTTPS del backend.

## Importante
La APK es el cliente Android. El backend debe estar desplegado en un servidor HTTPS accesible desde el teléfono. Al abrir la app, introduce la URL base del servidor. No introduzcas localhost: desde el teléfono, localhost apunta al propio teléfono.

## Compilar localmente
Requisitos: JDK 17, Android SDK y Gradle 8.9.

Desde esta carpeta:
```bash
gradle assembleDebug
```
APK: `app/build/outputs/apk/debug/app-debug.apk`

## Compilación en GitHub
Cada push que cambie `android/**` ejecuta **Build JDownloader APK**. El workflow publica el APK como artefacto y como archivo APK directo en un GitHub Release.

La compilación debug sirve para pruebas y no está firmada para distribución en Play Store.