from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)
    accept_terms: bool = Field(...)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)
    remember_me: bool = False


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=254)


class ForgotPasswordResponse(BaseModel):
    message: str
    smtp_configured: bool
    email_sent: bool


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)


class UserProfile(BaseModel):
    id: str
    full_name: str
    email: str
    created_at: str


class WorkspaceResponse(BaseModel):
    id: str
    name: str
    description: str = ""
    project_count: int = 0
    created_at: str
    updated_at: str


class WorkspaceCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: str = Field(default="", max_length=400)


class WorkspaceUpdateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: str = Field(default="", max_length=400)


class AuthSessionResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_at: str
    remember_me: bool = False
    user: UserProfile
    workspaces: List[WorkspaceResponse] = Field(default_factory=list)


class AuthMeResponse(BaseModel):
    user: UserProfile
    workspaces: List[WorkspaceResponse] = Field(default_factory=list)


class ProjectSaveRequest(BaseModel):
    id: Optional[str] = None
    workspace_id: Optional[str] = None
    name: str = Field(..., min_length=1, max_length=160)
    project_description: str = Field(default="", max_length=5000)
    request_text: str = Field(default="", max_length=15000)
    project_type_hint: str = Field(default="auto", max_length=40)
    archetype_id: str = Field(default="general_software", max_length=80)
    archetype_label: str = Field(default="General Software", max_length=120)
    selected_feature_ids: List[str] = Field(default_factory=list, max_length=200)
    custom_features: List[Dict[str, Any]] = Field(default_factory=list, max_length=50)
    day_rate_usd: int = Field(default=350, ge=50, le=5000)
    completeness_percent: int = Field(default=0, ge=0, le=100)
    readiness_score: int = Field(default=0, ge=0, le=100)
    confirmed_count: int = Field(default=0, ge=0)
    unclear_count: int = Field(default=0, ge=0)
    missing_count: int = Field(default=0, ge=0)
    analysis: Optional[Dict[str, Any]] = None
    comments: Dict[str, List[Dict[str, Any]]] = Field(default_factory=dict)
    documents: List[Dict[str, Any]] = Field(default_factory=list, max_length=50)
    version_label: str = Field(default="Snapshot saved", max_length=160)


class ProjectImportRequest(BaseModel):
    workspace_id: Optional[str] = None
    projects: List[ProjectSaveRequest] = Field(default_factory=list, max_length=50)


class ProjectRecordResponse(BaseModel):
    id: str
    workspace_id: str
    name: str
    project_description: str
    request_text: str
    project_type_hint: str
    archetype_id: str
    archetype_label: str
    selected_feature_ids: List[str]
    custom_features: List[Dict[str, Any]]
    day_rate_usd: int
    completeness_percent: int
    readiness_score: int
    confirmed_count: int
    unclear_count: int
    missing_count: int
    analysis: Optional[Dict[str, Any]] = None
    comments: Dict[str, List[Dict[str, Any]]] = Field(default_factory=dict)
    documents: List[Dict[str, Any]] = Field(default_factory=list)
    version: int
    created_at: str
    updated_at: str


class ProjectVersionResponse(BaseModel):
    id: str
    project_id: str
    version_number: int
    label: str
    summary: str
    snapshot: Dict[str, Any]
    created_at: str
