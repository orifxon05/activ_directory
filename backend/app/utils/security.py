"""Password hashing and log redaction. Raw secrets are never returned."""

from __future__ import annotations

import hashlib
import re
import secrets

_SECRET_KEY_RE = re.compile(r"(?i)(password|secret|token|unicodePwd|authorization)")
_SECRET_INLINE_RE = re.compile(
    r"(?i)\b(password|passwd|secret|token|unicodePwd|authorization)\b(\s*[:=]\s*)(\S+)"
)


def hash_password(password: str, *, salt: bytes | None = None) -> str:
    """Hash an operator password with PBKDF2. The raw password is not retained."""
    salt_bytes = salt or secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_bytes, 200_000)
    return f"pbkdf2_sha256${salt_bytes.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    """Compare a password with a stored PBKDF2 hash."""
    try:
        algorithm, salt_hex, digest_hex = stored.split("$", 2)
    except ValueError:
        return False
    if algorithm != "pbkdf2_sha256":
        return False
    candidate = hash_password(password, salt=bytes.fromhex(salt_hex))
    return secrets.compare_digest(candidate, f"{algorithm}${salt_hex}${digest_hex}")


def redact_text(value: str) -> str:
    """Remove inline secret assignments from a log line."""
    return _SECRET_INLINE_RE.sub(r"\1\2[redacted]", value)


def is_sensitive_key(key: str) -> bool:
    """Return True when a field name should never be serialized or logged."""
    return bool(_SECRET_KEY_RE.search(key))
