# Seguridad

- Solo HTTP y HTTPS.
- Rechazo de localhost y de direcciones IP no globales tras resolver DNS.
- Redirecciones limitadas y cada destino se valida antes de solicitarlo.
- No se siguen redirecciones automáticamente en HTTPX.
- Límite máximo por defecto: 512 MiB (configurable con MAX_FILE_BYTES).
- No se ejecuta ningún archivo descargado.
- Los archivos temporales se guardan fuera de la carpeta pública y se limpian tras una hora.
- No se aceptan URLs con credenciales embebidas.
- No se intenta evadir DRM, paywalls, autenticación ni controles de acceso.

## Despliegue
Ejecuta detrás de HTTPS y un proxy con límites de tamaño y tiempo. Para producción, sustituye el almacenamiento de trabajos en memoria por una cola y almacenamiento temporal aislado; limita la tasa de solicitudes y configura cuotas por usuario. No expongas el servicio públicamente sin autenticación y protección contra abuso.
