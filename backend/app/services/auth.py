"""Authentication service: Argon2id password hashing, JWT access/refresh tokens."""

from __future__ import annotations

import secrets
from datetime import UTC, datetime, timedelta
from hashlib import sha256
from uuid import UUID, uuid4

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models.admin import AdminSession, AdminUser
from app.repositories import AdminRepository
from app.schemas.auth import (
    AdminLoginResponse,
    AdminUserWithRole,
    RefreshTokenData,
    TokenData,
)

_ACCESS_TOKEN_EXPIRE_MINUTES = 15
_REFRESH_TOKEN_EXPIRE_DAYS = 7
_ISSUER = "oriftech-ad-manager"
_ALGORITHM = "HS256"

_ph = PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=4,
    hash_len=32,
    salt_len=16,
)


def _as_utc(dt: datetime) -> datetime:
    """Normalize a datetime to UTC-aware (SQLite returns naive datetimes)."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


class PasswordService:
    """Argon2id password hashing and verification."""

    @staticmethod
    def hash_password(password: str) -> str:
        """Hash a password using Argon2id."""
        return _ph.hash(password)

    @staticmethod
    def verify_password(password: str, stored_hash: str) -> bool:
        """Verify a password against an Argon2id hash."""
        try:
            _ph.verify(stored_hash, password)
            return True
        except VerifyMismatchError:
            return False


class TokenService:
    """JWT access and refresh token creation and validation."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._secret = (
            settings.app_secret_key.get_secret_value()
            if settings.app_secret_key
            else ""
        )
        if not self._secret:
            raise ValueError("APP_SECRET_KEY must be configured for token service.")

    def create_access_token(
        self,
        *,
        user_id: UUID,
        username: str,
        role: str | None,
        permissions: list[str],
    ) -> tuple[str, int]:
        """Create a short-lived access token."""
        now = datetime.now(UTC)
        expire = now + timedelta(minutes=_ACCESS_TOKEN_EXPIRE_MINUTES)
        payload = {
            "sub": str(user_id),
            "username": username,
            "role": role,
            "permissions": permissions,
            "type": "access",
            "iss": _ISSUER,
            "iat": int(now.timestamp()),
            "exp": int(expire.timestamp()),
        }
        token = jwt.encode(payload, self._secret, algorithm=_ALGORITHM)
        return token, int(expire.timestamp()) - int(now.timestamp())

    def create_refresh_token(
        self,
        *,
        user_id: UUID,
        session_id: UUID,
    ) -> str:
        """Create a long-lived refresh token."""
        now = datetime.now(UTC)
        expire = now + timedelta(days=_REFRESH_TOKEN_EXPIRE_DAYS)
        payload = {
            "sub": str(user_id),
            "type": "refresh",
            "session_id": str(session_id),
            "iss": _ISSUER,
            "iat": int(now.timestamp()),
            "exp": int(expire.timestamp()),
        }
        return jwt.encode(payload, self._secret, algorithm=_ALGORITHM)

    def decode_access_token(self, token: str) -> TokenData:
        """Decode and validate an access token."""
        try:
            payload = jwt.decode(
                token, self._secret, algorithms=[_ALGORITHM], issuer=_ISSUER
            )
        except jwt.ExpiredSignatureError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token has expired.",
                headers={"WWW-Authenticate": "Bearer"},
            ) from exc
        except jwt.InvalidTokenError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token.",
                headers={"WWW-Authenticate": "Bearer"},
            ) from exc

        if payload.get("type") != "access":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token type.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        return TokenData(
            sub=payload["sub"],
            username=payload.get("username", ""),
            role=payload.get("role"),
            permissions=payload.get("permissions", []),
        )

    def decode_refresh_token(self, token: str) -> RefreshTokenData:
        """Decode and validate a refresh token."""
        try:
            payload = jwt.decode(
                token, self._secret, algorithms=[_ALGORITHM], issuer=_ISSUER
            )
        except jwt.ExpiredSignatureError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh token has expired.",
            ) from exc
        except jwt.InvalidTokenError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh token.",
            ) from exc

        if payload.get("type") != "refresh":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token type.",
            )

        return RefreshTokenData(
            sub=payload["sub"],
            session_id=payload["session_id"],
        )


class AuthService:
    """High-level authentication operations."""

    def __init__(self, session: Session, settings: Settings) -> None:
        self._session = session
        self._settings = settings
        self._repo = AdminRepository(session)
        self._tokens = TokenService(settings)

    @staticmethod
    def _audit(
        *,
        actor: str,
        actor_id: str | None,
        action: str,
        target_object: str,
        detail: str,
        result: str = "success",
        metadata: dict | None = None,
    ) -> None:
        """Write an authentication audit event (never includes credentials)."""
        from app.services.audit import record_audit

        record_audit(
            actor=actor,
            actor_id=actor_id,
            action=action,
            category="Authentication",
            target_object=target_object,
            detail=detail,
            result=result,
            metadata=metadata,
        )

    def authenticate(self, *, username: str, password: str) -> AdminUser:
        """Validate credentials and return the user, or raise 401."""
        user = self._session.scalar(
            select(AdminUser).where(AdminUser.username == username)
        )
        if user is None:
            self._audit(
                actor=username,
                actor_id=None,
                action="ADMIN_LOGIN_FAILED",
                target_object=username,
                detail="Login failed: unknown username.",
                result="failed",
                metadata={"reason": "unknown_user"},
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid username or password.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        if not user.is_active:
            self._audit(
                actor=user.username,
                actor_id=str(user.id),
                action="ADMIN_LOGIN_FAILED",
                target_object=user.username,
                detail="Login failed: account is disabled.",
                result="failed",
                metadata={"reason": "account_disabled"},
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account is disabled.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        if user.locked_until is not None and _as_utc(user.locked_until) > datetime.now(UTC):
            self._audit(
                actor=user.username,
                actor_id=str(user.id),
                action="ADMIN_ACCOUNT_LOCKED",
                target_object=user.username,
                detail="Login denied: account is temporarily locked.",
                result="failed",
                metadata={"reason": "locked"},
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is temporarily locked due to failed login attempts.",
            )

        if not PasswordService.verify_password(password, user.password_hash):
            self._record_failed_attempt(user)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid username or password.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        self._record_success(user)
        self._audit(
            actor=user.username,
            actor_id=str(user.id),
            action="ADMIN_LOGIN_SUCCEEDED",
            target_object=user.username,
            detail="Administrator authenticated successfully.",
            result="success",
        )
        return user

    def _record_failed_attempt(self, user: AdminUser) -> None:
        """Increment failed attempts, audit the failure, lock if threshold reached."""
        max_attempts = 5
        lockout_minutes = 30
        user.failed_login_attempts += 1
        locked_now = user.failed_login_attempts >= max_attempts
        if locked_now:
            user.locked_until = datetime.now(UTC) + timedelta(minutes=lockout_minutes)
        self._session.add(user)
        self._session.flush()
        self._audit(
            actor=user.username,
            actor_id=str(user.id),
            action="ADMIN_LOGIN_FAILED",
            target_object=user.username,
            detail="Login failed: invalid password.",
            result="failed",
            metadata={
                "reason": "bad_password",
                "failed_attempts": user.failed_login_attempts,
            },
        )
        if locked_now:
            self._audit(
                actor=user.username,
                actor_id=str(user.id),
                action="ADMIN_ACCOUNT_LOCKED_OUT",
                target_object=user.username,
                detail=(
                    f"Account locked for {lockout_minutes} minutes after "
                    f"{user.failed_login_attempts} failed login attempts."
                ),
                result="warning",
                metadata={
                    "failed_attempts": user.failed_login_attempts,
                    "lockout_minutes": lockout_minutes,
                },
            )

    def _record_success(self, user: AdminUser) -> None:
        """Reset failed attempts on successful login."""
        user.failed_login_attempts = 0
        user.locked_until = None
        user.last_login_at = datetime.now(UTC)
        self._session.add(user)
        self._session.flush()

    def create_session(
        self,
        *,
        user: AdminUser,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> AdminLoginResponse:
        """Issue access and refresh tokens for an authenticated user."""
        role = self._session.get(user.role.__class__, user.role_id) if user.role else None
        role_name = role.name if role else None

        # Load permissions for the user's role
        permissions: list[str] = []
        if user.role:
            for link in user.role.permission_links:
                permissions.append(link.permission.code)

        access_token, expires_in = self._tokens.create_access_token(
            user_id=user.id,
            username=user.username,
            role=role_name,
            permissions=permissions,
        )

        session_id = uuid4()
        session_row = AdminSession(
            user_id=user.id,
            refresh_token_hash=sha256(
                secrets.token_urlsafe(32).encode()
            ).hexdigest(),
            user_agent=user_agent,
            ip_address=ip_address,
            expires_at=datetime.now(UTC) + timedelta(days=_REFRESH_TOKEN_EXPIRE_DAYS),
        )
        # Store the actual refresh token in the hash field so we can verify it later.
        # The refresh token itself is returned to the client only once.
        refresh_token_plain = self._tokens.create_refresh_token(
            user_id=user.id,
            session_id=session_id,
        )
        session_row.refresh_token_hash = sha256(refresh_token_plain.encode()).hexdigest()
        session_row.id = session_id
        self._session.add(session_row)
        self._session.flush()

        user_with_role = AdminUserWithRole(
            id=user.id,
            username=user.username,
            email=user.email,
            display_name=user.display_name,
            is_active=user.is_active,
            role_name=role_name,
            last_login_at=user.last_login_at,
            permissions=permissions,
        )

        return AdminLoginResponse(
            access_token=access_token,
            refresh_token=refresh_token_plain,
            token_type="Bearer",
            expires_in=expires_in,
            user=user_with_role,
        )

    def refresh_session(
        self,
        *,
        refresh_token: str,
    ) -> tuple[str, str, int]:
        """Rotate refresh token and return new access + refresh tokens."""
        token_data = self._tokens.decode_refresh_token(refresh_token)
        session_id = UUID(token_data.session_id)
        user_id = UUID(token_data.sub)

        session_row = self._session.get(AdminSession, session_id)
        if session_row is None:
            self._audit(
                actor="unknown",
                actor_id=str(user_id),
                action="ADMIN_TOKEN_REFRESH_FAILED",
                target_object=str(user_id),
                detail="Refresh failed: session not found.",
                result="failed",
                metadata={"reason": "session_not_found"},
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session not found.",
            )
        if session_row.revoked_at is not None:
            self._audit(
                actor="unknown",
                actor_id=str(user_id),
                action="ADMIN_TOKEN_REFRESH_FAILED",
                target_object=str(user_id),
                detail="Refresh failed: session already revoked (possible token reuse).",
                result="failed",
                metadata={"reason": "session_revoked"},
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has been revoked.",
            )
        if _as_utc(session_row.expires_at) < datetime.now(UTC):
            self._audit(
                actor="unknown",
                actor_id=str(user_id),
                action="ADMIN_TOKEN_REFRESH_FAILED",
                target_object=str(user_id),
                detail="Refresh failed: session expired.",
                result="failed",
                metadata={"reason": "session_expired"},
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has expired.",
            )

        expected_hash = sha256(refresh_token.encode()).hexdigest()
        if session_row.refresh_token_hash != expected_hash:
            self._audit(
                actor="unknown",
                actor_id=str(user_id),
                action="ADMIN_TOKEN_REFRESH_FAILED",
                target_object=str(user_id),
                detail="Refresh failed: token hash mismatch (possible token reuse).",
                result="failed",
                metadata={"reason": "hash_mismatch"},
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh token.",
            )

        user = self._session.get(AdminUser, user_id)
        if user is None or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found or disabled.",
            )

        # Rotate: revoke old session, create new one
        session_row.revoked_at = datetime.now(UTC)
        self._session.add(session_row)

        role_name = user.role.name if user.role else None
        permissions: list[str] = []
        if user.role:
            for link in user.role.permission_links:
                permissions.append(link.permission.code)

        access_token, expires_in = self._tokens.create_access_token(
            user_id=user.id,
            username=user.username,
            role=role_name,
            permissions=permissions,
        )

        new_session_id = uuid4()
        new_refresh_plain = self._tokens.create_refresh_token(
            user_id=user.id,
            session_id=new_session_id,
        )
        new_session = AdminSession(
            id=new_session_id,
            user_id=user.id,
            refresh_token_hash=sha256(new_refresh_plain.encode()).hexdigest(),
            user_agent=session_row.user_agent,
            ip_address=session_row.ip_address,
            expires_at=datetime.now(UTC) + timedelta(days=_REFRESH_TOKEN_EXPIRE_DAYS),
        )
        self._session.add(new_session)
        self._session.flush()

        self._audit(
            actor=user.username,
            actor_id=str(user.id),
            action="ADMIN_TOKEN_REFRESHED",
            target_object=user.username,
            detail="Refresh token rotated; new access token issued.",
            result="success",
        )
        return access_token, new_refresh_plain, expires_in

    def revoke_session(self, *, refresh_token: str) -> None:
        """Revoke a refresh token session (logout)."""
        try:
            token_data = self._tokens.decode_refresh_token(refresh_token)
        except HTTPException:
            return
        session_row = self._session.get(AdminSession, UUID(token_data.session_id))
        if session_row is not None and session_row.revoked_at is None:
            session_row.revoked_at = datetime.now(UTC)
            self._session.add(session_row)
            actor_name = "unknown"
            actor_id_str: str | None = str(session_row.user_id)
            user_row = self._session.get(AdminUser, session_row.user_id)
            if user_row is not None:
                actor_name = user_row.username
            self._audit(
                actor=actor_name,
                actor_id=actor_id_str,
                action="ADMIN_LOGOUT",
                target_object=actor_name,
                detail="Administrator session revoked (logout).",
                result="success",
            )

    def revoke_all_user_sessions(self, *, user_id: UUID) -> None:
        """Revoke all sessions for a user."""
        self._session.execute(
            select(AdminSession).where(AdminSession.user_id == user_id)
        )
        for s in self._session.scalars(
            select(AdminSession).where(
                AdminSession.user_id == user_id, AdminSession.revoked_at.is_(None)
            )
        ):
            s.revoked_at = datetime.now(UTC)
            self._session.add(s)
