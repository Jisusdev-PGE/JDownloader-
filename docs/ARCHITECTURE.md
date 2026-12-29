# Arquitectura

## Componentes
- **Frontend:** HTML, CSS y JavaScript sin framework; consume la API JSON.
- **API:** FastAPI expone análisis, creación/consulta/cancelación de trabajos y entrega de archivos.
- **Inspección:** HTTP HEAD; si el servidor no lo soporta, prueba GET y lee solo una pequeña porción.
- **Descarga:** HTTPX transmite por bloques a un directorio temporal con límite de tamaño.
- **Conversión:** FFmpeg opcional. En esta versión solo se ofrecen conversiones de audio detectado por MIME y únicamente cuando FFmpeg está instalado.
- **Limpieza:** tarea periódica elimina trabajos y archivos temporales antiguos.

## API
- POST /api/analyze
- POST /api/download
- GET /api/jobs/{id}
- GET /api/jobs/{id}/file
- DELETE /api/jobs/{id}
- GET /api/health

## Límites del MVP
No existe extracción específica de redes sociales, streaming segmentado, descifrado ni descarga de plataformas. Un servidor que no exponga un enlace de archivo descargable no es compatible con esta versión. El progreso se calcula con Content-Length; si el servidor no lo informa, la transferencia se muestra sin porcentaje estimado hasta finalizar.
