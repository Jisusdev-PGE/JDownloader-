import pytest

from app.security import UnsafeURLError, validate_url_syntax


def test_accepts_public_http_url_syntax():
    assert validate_url_syntax("https://example.com/file.zip") == "https://example.com/file.zip"


@pytest.mark.parametrize("url", [
    "file:///etc/passwd",
    "ftp://example.com/file",
    "http://localhost/admin",
    "http://user:pass@example.com/file",
    "",
])
def test_rejects_unsupported_or_local_urls(url):
    with pytest.raises(UnsafeURLError):
        validate_url_syntax(url)
