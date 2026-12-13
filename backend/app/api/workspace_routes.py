from typing import List, Optional, Tuple
from fastapi import APIRouter, Depends, HTTPException, Query, Request

from app.api.auth_routes import get_current_user_context, get_db_path
from app.auth.service import (
    AuthServiceError,
    create_user_workspace,
    delete_user_project,
    get_user_project,
    list_project_versions,
    list_user_projects,
    list_user_workspaces,
    save_user_project,
    update_user_workspace,
)
from app.schemas.auth import (
    ProjectImportRequest,
    ProjectRecordResponse,
    ProjectSaveRequest,
    ProjectVersionResponse,
    UserProfile,
    WorkspaceCreateRequest,
    WorkspaceResponse,
    WorkspaceUpdateRequest,
)


router = APIRouter(prefix="/api/v1", tags=["Workspaces & Projects"])


@router.get("/workspaces", response_model=List[WorkspaceResponse])
async def list_workspaces_endpoint(
    request: Request,
    ctx: Tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> List[WorkspaceResponse]:
    user, _, _ = ctx
    return list_user_workspaces(get_db_path(request), user.id)


@router.post("/workspaces", response_model=WorkspaceResponse, status_code=201)
async def create_workspace_endpoint(
    payload: WorkspaceCreateRequest,
    request: Request,
    ctx: Tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> WorkspaceResponse:
    user, _, _ = ctx
    try:
        return create_user_workspace(get_db_path(request), user.id, payload.name, payload.description)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.put("/workspaces/{workspace_id}", response_model=WorkspaceResponse)
async def update_workspace_endpoint(
    workspace_id: str,
    payload: WorkspaceUpdateRequest,
    request: Request,
    ctx: Tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> WorkspaceResponse:
    user, _, _ = ctx
    try:
        return update_user_workspace(
            get_db_path(request), user.id, workspace_id, payload.name, payload.description
        )
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/projects", response_model=List[ProjectRecordResponse])
async def list_projects_endpoint(
    request: Request,
    workspace_id: Optional[str] = Query(default=None),
    ctx: Tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> List[ProjectRecordResponse]:
    user, _, _ = ctx
    return list_user_projects(get_db_path(request), user.id, workspace_id=workspace_id)


@router.post("/projects", response_model=ProjectRecordResponse, status_code=201)
async def save_project_endpoint(
    payload: ProjectSaveRequest,
    request: Request,
    ctx: Tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> ProjectRecordResponse:
    user, _, _ = ctx
    try:
        return save_user_project(get_db_path(request), user.id, payload)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/projects/import", response_model=List[ProjectRecordResponse])
async def import_guest_projects_endpoint(
    payload: ProjectImportRequest,
    request: Request,
    ctx: Tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> List[ProjectRecordResponse]:
    """Migrate locally stored guest project drafts into an authenticated cloud workspace."""
    user, _, _ = ctx
    imported: List[ProjectRecordResponse] = []
    db_path = get_db_path(request)
    try:
        for proj in payload.projects:
            # Force new server ID on migration to avoid collisions
            cloned = proj.model_copy(
                update={
                    "id": None,
                    "workspace_id": payload.workspace_id or proj.workspace_id,
                    "version_label": proj.version_label or "Migrated from Guest Session",
                }
            )
            imported.append(save_user_project(db_path, user.id, cloned))
        return imported
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/projects/{project_id}", response_model=ProjectRecordResponse)
async def get_project_endpoint(
    project_id: str,
    request: Request,
    ctx: Tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> ProjectRecordResponse:
    user, _, _ = ctx
    try:
        return get_user_project(get_db_path(request), user.id, project_id)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.put("/projects/{project_id}", response_model=ProjectRecordResponse)
async def update_project_endpoint(
    project_id: str,
    payload: ProjectSaveRequest,
    request: Request,
    ctx: Tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> ProjectRecordResponse:
    user, _, _ = ctx
    try:
        updated_payload = payload.model_copy(update={"id": project_id})
        return save_user_project(get_db_path(request), user.id, updated_payload)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.delete("/projects/{project_id}")
async def delete_project_endpoint(
    project_id: str,
    request: Request,
    ctx: Tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> dict:
    user, _, _ = ctx
    try:
        delete_user_project(get_db_path(request), user.id, project_id)
        return {"status": "deleted", "id": project_id}
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/projects/{project_id}/versions", response_model=List[ProjectVersionResponse])
async def project_versions_endpoint(
    project_id: str,
    request: Request,
    ctx: Tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> List[ProjectVersionResponse]:
    user, _, _ = ctx
    try:
        return list_project_versions(get_db_path(request), user.id, project_id)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
