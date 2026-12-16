import json
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.ai.question_ai import generate_smart_clarification_questions
from app.api.auth_routes import get_current_user_context, get_db_path
from app.auth.security import hash_token
from app.auth.service import AuthServiceError, _resolve_workspace_for_user
from app.config.settings import Settings, get_settings
from app.db.database import get_connection
from app.schemas.analysis import ClarificationQuestion
from app.schemas.auth import ProjectRecordResponse, UserProfile, WorkspaceResponse
from app.schemas.collaboration import (
    CollaborationStateResponse,
    CollabVersionRecord,
    CreateShareLinkRequest,
    CreateShareLinkResponse,
    EnsureCollabProjectRequest,
    FreelancerFeedbackDecisionRequest,
    GenerateQuestionsRequest,
    GenerateQuestionsResponse,
    PublicBriefReviewSubmitRequest,
    PublicQuestionnaireSubmitRequest,
    PublicSharePortalResponse,
    PublicSubmissionAckResponse,
    PublishVersionRequest,
    ReviewClientAnswerRequest,
    ScopeCompareRequest,
    ScopeCompareResponse,
    ShareLinkSummary,
)
from app.services.collaboration_service import (
    apply_freelancer_feedback_decision,
    create_share_link,
    ensure_collab_project,
    get_collaboration_state,
    get_public_share_portal,
    publish_new_version,
    resolve_project_owner_context,
    restore_version_as_new_revision,
    review_client_question_answer,
    revoke_share_link,
    submit_public_brief_review,
    submit_public_questionnaire,
)
from app.services.comparison_engine import compare_project_versions
from app.services.pdf_service import generate_questionnaire_pdf, generate_scope_comparison_pdf
from pydantic import BaseModel, Field


router = APIRouter(prefix="/api/v1", tags=["Round 3 Collaboration & Versioning"])
_bearer_optional = HTTPBearer(auto_error=False)


class ExportQuestionnairePdfRequest(BaseModel):
    project_name: str = Field(default="Client Project", max_length=160)
    questions: list[ClarificationQuestion] = Field(default_factory=list, max_length=80)
    detected_conflicts: list[str] = Field(default_factory=list, max_length=20)


# --- Improvement 1: AI-Powered Question Generator Endpoints ---


@router.post("/questions/generate", response_model=GenerateQuestionsResponse)
async def generate_questions_endpoint(
    payload: GenerateQuestionsRequest,
    settings: Settings = Depends(get_settings),
) -> GenerateQuestionsResponse:
    return await generate_smart_clarification_questions(req=payload, settings=settings)


@router.post("/questions/export/pdf")
def export_questionnaire_pdf_endpoint(payload: ExportQuestionnairePdfRequest) -> Response:
    pdf_bytes = generate_questionnaire_pdf(
        project_name=payload.project_name,
        questions=payload.questions,
        detected_conflicts=payload.detected_conflicts,
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="briefready-client-questionnaire.pdf"',
            "Cache-Control": "no-store",
        },
    )


# --- Project Collaboration, Versions & Sharing (Works for Authenticated Users & Guest Creators) ---


@router.post("/collab/projects/ensure", response_model=CollaborationStateResponse)
def ensure_collab_project_endpoint(
    payload: EnsureCollabProjectRequest,
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_optional),
    x_guest_owner_key: Optional[str] = Header(default=None, alias="X-Guest-Owner-Key"),
) -> CollaborationStateResponse:
    bearer = credentials.credentials if credentials else None
    try:
        return ensure_collab_project(
            get_db_path(request),
            payload=payload,
            bearer_token=bearer,
            guest_owner_key=x_guest_owner_key,
        )
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/collab/projects/{project_id}/state", response_model=CollaborationStateResponse)
def get_collab_state_endpoint(
    project_id: str,
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_optional),
    x_guest_owner_key: Optional[str] = Header(default=None, alias="X-Guest-Owner-Key"),
) -> CollaborationStateResponse:
    bearer = credentials.credentials if credentials else None
    try:
        owner_type, owner_id, _ = resolve_project_owner_context(
            get_db_path(request),
            bearer_token=bearer,
            guest_owner_key=x_guest_owner_key,
            project_id=project_id,
        )
        return get_collaboration_state(
            get_db_path(request),
            project_id=project_id,
            owner_type=owner_type,
            owner_id=owner_id,
        )
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/collab/projects/{project_id}/versions", response_model=CollabVersionRecord, status_code=201)
def publish_version_endpoint(
    project_id: str,
    payload: PublishVersionRequest,
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_optional),
    x_guest_owner_key: Optional[str] = Header(default=None, alias="X-Guest-Owner-Key"),
) -> CollabVersionRecord:
    bearer = credentials.credentials if credentials else None
    try:
        owner_type, owner_id, actor_name = resolve_project_owner_context(
            get_db_path(request),
            bearer_token=bearer,
            guest_owner_key=x_guest_owner_key,
            project_id=project_id,
        )
        return publish_new_version(
            get_db_path(request),
            project_id=project_id,
            owner_type=owner_type,
            owner_id=owner_id,
            actor_name=actor_name,
            payload=payload,
        )
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/collab/projects/{project_id}/versions/{version_id}/restore", response_model=CollaborationStateResponse)
def restore_version_endpoint(
    project_id: str,
    version_id: str,
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_optional),
    x_guest_owner_key: Optional[str] = Header(default=None, alias="X-Guest-Owner-Key"),
) -> CollaborationStateResponse:
    bearer = credentials.credentials if credentials else None
    try:
        owner_type, owner_id, actor_name = resolve_project_owner_context(
            get_db_path(request),
            bearer_token=bearer,
            guest_owner_key=x_guest_owner_key,
            project_id=project_id,
        )
        return restore_version_as_new_revision(
            get_db_path(request),
            project_id=project_id,
            version_id=version_id,
            owner_type=owner_type,
            owner_id=owner_id,
            actor_name=actor_name,
        )
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/collab/projects/{project_id}/shares", response_model=CreateShareLinkResponse, status_code=201)
def create_share_link_endpoint(
    project_id: str,
    payload: CreateShareLinkRequest,
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_optional),
    x_guest_owner_key: Optional[str] = Header(default=None, alias="X-Guest-Owner-Key"),
) -> CreateShareLinkResponse:
    bearer = credentials.credentials if credentials else None
    try:
        owner_type, owner_id, actor_name = resolve_project_owner_context(
            get_db_path(request),
            bearer_token=bearer,
            guest_owner_key=x_guest_owner_key,
            project_id=project_id,
        )
        return create_share_link(
            get_db_path(request),
            project_id=project_id,
            owner_type=owner_type,
            owner_id=owner_id,
            actor_name=actor_name,
            payload=payload,
        )
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/collab/projects/{project_id}/shares/{share_id}/revoke", response_model=ShareLinkSummary)
def revoke_share_link_endpoint(
    project_id: str,
    share_id: str,
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_optional),
    x_guest_owner_key: Optional[str] = Header(default=None, alias="X-Guest-Owner-Key"),
) -> ShareLinkSummary:
    bearer = credentials.credentials if credentials else None
    try:
        owner_type, owner_id, actor_name = resolve_project_owner_context(
            get_db_path(request),
            bearer_token=bearer,
            guest_owner_key=x_guest_owner_key,
            project_id=project_id,
        )
        return revoke_share_link(
            get_db_path(request),
            project_id=project_id,
            share_id=share_id,
            owner_type=owner_type,
            owner_id=owner_id,
            actor_name=actor_name,
        )
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/collab/projects/{project_id}/questions/review", response_model=CollaborationStateResponse)
def review_client_answer_endpoint(
    project_id: str,
    payload: ReviewClientAnswerRequest,
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_optional),
    x_guest_owner_key: Optional[str] = Header(default=None, alias="X-Guest-Owner-Key"),
) -> CollaborationStateResponse:
    bearer = credentials.credentials if credentials else None
    try:
        owner_type, owner_id, actor_name = resolve_project_owner_context(
            get_db_path(request),
            bearer_token=bearer,
            guest_owner_key=x_guest_owner_key,
            project_id=project_id,
        )
        return review_client_question_answer(
            get_db_path(request),
            project_id=project_id,
            owner_type=owner_type,
            owner_id=owner_id,
            actor_name=actor_name,
            payload=payload,
        )
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/collab/projects/{project_id}/feedback/decision", response_model=CollaborationStateResponse)
def apply_feedback_decision_endpoint(
    project_id: str,
    payload: FreelancerFeedbackDecisionRequest,
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_optional),
    x_guest_owner_key: Optional[str] = Header(default=None, alias="X-Guest-Owner-Key"),
) -> CollaborationStateResponse:
    bearer = credentials.credentials if credentials else None
    try:
        owner_type, owner_id, actor_name = resolve_project_owner_context(
            get_db_path(request),
            bearer_token=bearer,
            guest_owner_key=x_guest_owner_key,
            project_id=project_id,
        )
        return apply_freelancer_feedback_decision(
            get_db_path(request),
            project_id=project_id,
            owner_type=owner_type,
            owner_id=owner_id,
            actor_name=actor_name,
            payload=payload,
        )
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


# --- Migrate Guest Collaboration Records & Shares to Authenticated Account ---


@router.post("/collab/migrate-guest")
def migrate_guest_collab_endpoint(
    request: Request,
    workspace_id: Optional[str] = None,
    x_guest_owner_key: Optional[str] = Header(default=None, alias="X-Guest-Owner-Key"),
    ctx: tuple[UserProfile, list[WorkspaceResponse], str] = Depends(get_current_user_context),
) -> dict:
    user, _, _ = ctx
    if not x_guest_owner_key:
        return {"migrated_count": 0}
    guest_hash = hash_token(x_guest_owner_key)
    db_path = get_db_path(request)
    migrated = 0

    with get_connection(db_path) as conn:
        ws_id = _resolve_workspace_for_user(conn, user.id, workspace_id)
        g_rows = conn.execute(
            "SELECT * FROM guest_projects WHERE guest_key_hash = ?",
            (guest_hash,),
        ).fetchall()
        for gr in g_rows:
            new_proj_id = f"proj-{uuid.uuid4().hex[:12]}"
            conn.execute(
                """
                INSERT INTO projects (
                    id, workspace_id, user_id, name, project_description, request_text,
                    project_type_hint, archetype_id, archetype_label, selected_feature_ids_json,
                    custom_features_json, day_rate_usd, completeness_percent, readiness_score,
                    confirmed_count, unclear_count, missing_count, analysis_json,
                    comments_json, documents_json, collaboration_json, version, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    new_proj_id,
                    ws_id,
                    user.id,
                    gr["name"],
                    gr["project_description"],
                    gr["request_text"],
                    gr["project_type_hint"],
                    gr["archetype_id"],
                    gr["archetype_label"],
                    gr["selected_feature_ids_json"],
                    gr["custom_features_json"],
                    gr["day_rate_usd"],
                    gr["completeness_percent"],
                    gr["readiness_score"],
                    gr["confirmed_count"],
                    gr["unclear_count"],
                    gr["missing_count"],
                    gr["analysis_json"],
                    gr["comments_json"],
                    gr["documents_json"],
                    gr["collaboration_json"],
                    gr["version"],
                    gr["created_at"],
                    gr["updated_at"],
                ),
            )
            ver_map = {}
            for gv in conn.execute(
                "SELECT * FROM guest_project_versions WHERE project_id = ?", (gr["id"],)
            ).fetchall():
                new_ver_id = f"ver-{uuid.uuid4().hex[:12]}"
                ver_map[gv["id"]] = new_ver_id
                conn.execute(
                    """
                    INSERT INTO project_versions (
                        id, project_id, user_id, version_number, label, summary, snapshot_json,
                        created_by, author_type, is_published, approval_snapshot_json, client_feedback_summary, created_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        new_ver_id,
                        new_proj_id,
                        user.id,
                        gv["version_number"],
                        gv["label"],
                        gv["summary"],
                        gv["snapshot_json"],
                        gv["created_by"],
                        gv["author_type"],
                        gv["is_published"],
                        gv["approval_snapshot_json"],
                        gv["client_feedback_summary"],
                        gv["created_at"],
                    ),
                )
            for sh in conn.execute(
                "SELECT id, published_version_id FROM share_links WHERE project_id = ? AND owner_id = ?",
                (gr["id"], guest_hash),
            ).fetchall():
                conn.execute(
                    "UPDATE share_links SET project_id = ?, owner_type = 'user', owner_id = ?, published_version_id = ? WHERE id = ?",
                    (new_proj_id, user.id, ver_map.get(sh["published_version_id"], sh["published_version_id"]), sh["id"]),
                )
            conn.execute("UPDATE client_submissions SET project_id = ? WHERE project_id = ?", (new_proj_id, gr["id"]))
            conn.execute(
                "UPDATE collaboration_audit_logs SET project_id = ?, owner_type = 'user', owner_id = ? WHERE project_id = ? AND owner_id = ?",
                (new_proj_id, user.id, gr["id"], guest_hash),
            )
            conn.execute("DELETE FROM guest_projects WHERE id = ?", (gr["id"],))
            migrated += 1

    return {"migrated_count": migrated}


# --- Public Zero-Registration Client Portals ---


@router.get("/public/shares/{raw_token}", response_model=PublicSharePortalResponse)
def public_share_portal_endpoint(raw_token: str, request: Request) -> PublicSharePortalResponse:
    try:
        return get_public_share_portal(get_db_path(request), raw_token)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/public/shares/{raw_token}/questionnaire", response_model=PublicSubmissionAckResponse)
def public_questionnaire_submit_endpoint(
    raw_token: str,
    payload: PublicQuestionnaireSubmitRequest,
    request: Request,
) -> PublicSubmissionAckResponse:
    try:
        return submit_public_questionnaire(get_db_path(request), raw_token=raw_token, payload=payload)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/public/shares/{raw_token}/review", response_model=PublicSubmissionAckResponse)
def public_brief_review_submit_endpoint(
    raw_token: str,
    payload: PublicBriefReviewSubmitRequest,
    request: Request,
) -> PublicSubmissionAckResponse:
    try:
        return submit_public_brief_review(get_db_path(request), raw_token=raw_token, payload=payload)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


# --- Improvement 3: Smart Scope Change & Version Comparison ---


@router.post("/collab/projects/{project_id}/compare", response_model=ScopeCompareResponse)
async def compare_project_versions_endpoint(
    project_id: str,
    payload: ScopeCompareRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_optional),
    x_guest_owner_key: Optional[str] = Header(default=None, alias="X-Guest-Owner-Key"),
) -> ScopeCompareResponse:
    bearer = credentials.credentials if credentials else None
    db_path = get_db_path(request)

    def _load_and_enrich_snapshots():
        owner_type, owner_id, _ = resolve_project_owner_context(
            db_path,
            bearer_token=bearer,
            guest_owner_key=x_guest_owner_key,
            project_id=project_id,
        )
        state = get_collaboration_state(
            db_path,
            project_id=project_id,
            owner_type=owner_type,
            owner_id=owner_id,
        )
        ver_by_id = {v.id: v for v in state.versions}

        def _resolve_snap(vid: str):
            if vid == "current" and payload.working_snapshot:
                return (
                    int(payload.working_snapshot.get("version") or state.current_version),
                    "Current Working State",
                    payload.working_snapshot,
                )
            if vid in ver_by_id:
                v = ver_by_id[vid]
                return v.version_number, v.label, v.snapshot
            raise HTTPException(status_code=404, detail=f"Version '{vid}' not found for project.")

        base_num, base_label, base_snap = _resolve_snap(payload.base_version_id)
        target_num, target_label, target_snap = _resolve_snap(payload.target_version_id)

        def _with_recorded_approvals(snap: dict, ver_num: int) -> dict:
            if not isinstance(snap, dict):
                return snap
            snap_copy = json.loads(json.dumps(snap))
            with get_connection(db_path) as conn:
                sub_rows = conn.execute(
                    """
                    SELECT payload_json FROM client_submissions
                    WHERE project_id = ? AND version_number = ? AND submission_kind = 'brief_review'
                    ORDER BY submitted_at ASC
                    """,
                    (project_id, ver_num),
                ).fetchall()
            rev_status_by_fid: dict[str, str] = {}
            for sr in sub_rows:
                try:
                    p = json.loads(sr["payload_json"] or "{}")
                except ValueError:
                    continue
                for item in p.get("requirement_reviews") or []:
                    fid = item.get("finding_id")
                    st = item.get("collaboration_status")
                    if fid and st:
                        rev_status_by_fid[str(fid)] = str(st)
            if rev_status_by_fid and isinstance(snap_copy.get("analysis"), dict):
                for f in snap_copy["analysis"].get("findings") or []:
                    fid = str(f.get("id") or "")
                    if fid in rev_status_by_fid:
                        f["collaboration_status"] = rev_status_by_fid[fid]
            return snap_copy

        return (
            state.project_name,
            base_num,
            base_label,
            _with_recorded_approvals(base_snap, base_num),
            target_num,
            target_label,
            _with_recorded_approvals(target_snap, target_num),
        )

    try:
        (
            project_name,
            base_num,
            base_label,
            base_snap_enriched,
            target_num,
            target_label,
            target_snap_enriched,
        ) = await run_in_threadpool(_load_and_enrich_snapshots)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    return await compare_project_versions(
        project_id=project_id,
        project_name=project_name,
        base_num=base_num,
        base_label=base_label,
        base_snap=base_snap_enriched,
        target_num=target_num,
        target_label=target_label,
        target_snap=target_snap_enriched,
        settings=settings,
    )


@router.post("/scope/compare/pdf")
def export_scope_comparison_pdf_endpoint(payload: ScopeCompareResponse) -> Response:
    pdf_bytes = generate_scope_comparison_pdf(payload)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="briefready-scope-comparison-report.pdf"',
            "Cache-Control": "no-store",
        },
    )
