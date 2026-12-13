from typing import Tuple
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.auth.service import (
    AuthServiceError,
    authenticate_token,
    change_user_password,
    login_user,
    logout_token,
    register_user,
    request_password_reset,
    reset_password_with_token,
)
from app.config.settings import Settings, get_settings
from app.schemas.auth import (
    AuthMeResponse,
    AuthSessionResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UserProfile,
    WorkspaceResponse,
)


router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])
_bearer_scheme = HTTPBearer(auto_error=False)


def get_db_path(request: Request) -> str:
    return str(request.app.state.db_path)


def get_current_user_context(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> Tuple[UserProfile, list[WorkspaceResponse], str]:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=401, detail="Authentication required.")
    token = credentials.credentials
    try:
        user, workspaces = authenticate_token(get_db_path(request), token)
        return user, workspaces, token
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/register", response_model=AuthSessionResponse, status_code=201)
async def register_endpoint(
    payload: RegisterRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
) -> AuthSessionResponse:
    try:
        return register_user(
            get_db_path(request),
            settings,
            full_name=payload.full_name,
            email=payload.email,
            password=payload.password,
            confirm_password=payload.confirm_password,
            accept_terms=payload.accept_terms,
        )
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/login", response_model=AuthSessionResponse)
async def login_endpoint(
    payload: LoginRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
) -> AuthSessionResponse:
    try:
        return login_user(
            get_db_path(request),
            settings,
            email=payload.email,
            password=payload.password,
            remember_me=payload.remember_me,
        )
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/logout")
async def logout_endpoint(
    request: Request,
    ctx: Tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> dict:
    _, _, token = ctx
    logout_token(get_db_path(request), token)
    return {"status": "signed_out"}


@router.get("/me", response_model=AuthMeResponse)
async def me_endpoint(
    ctx: Tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> AuthMeResponse:
    user, workspaces, _ = ctx
    return AuthMeResponse(user=user, workspaces=workspaces)


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
async def forgot_password_endpoint(
    payload: ForgotPasswordRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
) -> ForgotPasswordResponse:
    try:
        return request_password_reset(get_db_path(request), settings, email=payload.email)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/reset-password")
async def reset_password_endpoint(
    payload: ResetPasswordRequest,
    request: Request,
) -> dict:
    try:
        reset_password_with_token(
            get_db_path(request),
            token=payload.token,
            new_password=payload.new_password,
            confirm_password=payload.confirm_password,
        )
        return {"status": "password_reset"}
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/change-password")
async def change_password_endpoint(
    payload: ChangePasswordRequest,
    request: Request,
    ctx: Tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> dict:
    user, _, _ = ctx
    try:
        change_user_password(
            get_db_path(request),
            user_id=user.id,
            current_password=payload.current_password,
            new_password=payload.new_password,
            confirm_password=payload.confirm_password,
        )
        return {"status": "password_updated"}
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
