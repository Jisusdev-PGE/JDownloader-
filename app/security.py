"""URL validation and SSRF protections for remote downloads."""
from __future__ import annotations

import ipaddress
import socket
from urllib.parse import urlsplit, urlunsplit

ALLOWED_SCHEMES = {"http", "https"}
MAX_URL_LENGTH = 4096


class UnsafeURLError(ValueError):
    pass


def validate_url_syntax(raw_url: str) -> str:
    if not raw_url or len(raw_url) > MAX_URL_LENGTH:
        raise UnsafeURLError("La URL está vacía o es demasiado larga.")
    try:
        parsed = urlsplit(raw_url.strip())
        port = parsed.port
    except ValueError as exc:
        raise UnsafeURLError("La URL no tiene un formato válido.") from exc
    if parsed.scheme.lower() not in ALLOWED_SCHEMES:
        raise UnsafeURLError("Solo se permiten enlaces HTTP y HTTPS.")
    if not parsed.hostname or parsed.username or parsed.password:
        raise UnsafeURLError("La URL debe tener un host público y no incluir credenciales.")
    if port is not None and not (1 <= port <= 65535):
        raise UnsafeURLError("Puerto no válido.")
    if parsed.hostname.lower() in {"localhost", "localhost.localdomain"}:
        raise UnsafeURLError("No se permiten direcciones locales.")
    return urlunsplit((parsed.scheme.lower(), parsed.netloc, parsed.path or "/", parsed.query, ""))


def validate_public_host(url: str) -> None:
    """Resolve the host and reject any non-public IP before making a request."""
    safe_url = validate_url_syntax(url)
    host = urlsplit(safe_url).hostname
    assert host
    try:
        records = socket.getaddrinfo(host, None, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise UnsafeURLError("No se pudo resolver el dominio.") from exc
    if not records:
        raise UnsafeURLError("El dominio no tiene direcciones válidas.")
    for record in records:
        address = ipaddress.ip_address(record[4][0].split("%")[0])
        if not address.is_global:
            raise UnsafeURLError("Por seguridad, no se permiten hosts privados o reservados.")
