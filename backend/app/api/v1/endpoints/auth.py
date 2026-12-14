"""Authentication API endpoints: login, logout, refresh, me."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Header, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.middleware.rbac import get_current_admin
from app.schemas.auth import (
    AdminLoginRequest,
    AdminLoginResponse,
    AdminUserRead,
    TokenRefreshRequest,
    TokenRefreshResponse,
)
from app.services.auth import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])
SettingsDep = Annotated[Settings, Depends(get_settings)]
DbDep = Annotated[Session, Depends(get_db)]


def _auth_service(db: DbDep, settings: SettingsDep) -> AuthService:
    return AuthService(session=db, settings=settings)


@router.post(
    "/login",
    response_model=AdminLoginResponse,
    status_code=status.HTTP_200_OK,
    summary="Authenticate an administrator and issue access/refresh tokens",
)
def login(
    payload: AdminLoginRequest,
    settings: SettingsDep,
    db: DbDep,
    user_agent: Annotated[str | None, Header()] = None,
    x_forwarded_for: Annotated[str | None, Header()] = None,
) -> AdminLoginResponse:
    service = _auth_service(db, settings)
    user = service.authenticate(
        username=payload.username,
        password=payload.password.get_secret_value(),
    )
    return service.create_session(
        user=user,
        user_agent=user_agent,
        ip_address=x_forwarded_for,
    )


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Revoke the current refresh token session",
)
def logout(
    payload: TokenRefreshRequest,
    settings: SettingsDep,
    db: DbDep,
) -> None:
    service = _auth_service(db, settings)
    service.revoke_session(refresh_token=payload.refresh_token)


@router.post(
    "/refresh",
    response_model=TokenRefreshResponse,
    status_code=status.HTTP_200_OK,
    summary="Rotate a refresh token and issue a new access token pair",
)
def refresh(
    payload: TokenRefreshRequest,
    settings: SettingsDep,
    db: DbDep,
) -> TokenRefreshResponse:
    service = _auth_service(db, settings)
    access_token, refresh_token, expires_in = service.refresh_session(
        refresh_token=payload.refresh_token,
    )
    return TokenRefreshResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="Bearer",
        expires_in=expires_in,
    )


@router.get(
    "/me",
    response_model=AdminUserRead,
    status_code=status.HTTP_200_OK,
    summary="Return the authenticated administrator's profile",
)
def me(
    current_admin: Annotated[AdminUserRead, Depends(get_current_admin)],
) -> AdminUserRead:
    return current_admin
