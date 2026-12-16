from datetime import datetime, timedelta, timezone
import hmac
import json
import sqlite3
from typing import Any, Dict, List, Literal, Optional, Tuple
import uuid

from app.auth.security import generate_opaque_token, hash_token
from app.auth.service import AuthServiceError, _resolve_workspace_for_user, authenticate_token
from app.db.database import get_connection
from app.schemas.analysis import ClarificationQuestion, FindingItem, ProjectBrief
from app.schemas.collaboration import (
    ApprovalSummary,
    AuditLogRecord,
    ClientSubmissionRecord,
    CollabVersionRecord,
    CollaborationStateResponse,
    CreateShareLinkRequest,
    CreateShareLinkResponse,
    EnsureCollabProjectRequest,
    FreelancerFeedbackDecisionRequest,
    PublicBriefReviewSubmitRequest,
    PublicQuestionnaireSubmitRequest,
    PublicSharePortalResponse,
    PublicSubmissionAckResponse,
    PublishVersionRequest,
    ReviewClientAnswerRequest,
    ShareLinkSummary,
    ShareVisibilityConfig,
)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: datetime) -> str:
    return dt.isoformat()


def _compute_approval_summary(findings: List[Dict[str, Any]]) -> ApprovalSummary:
    counts = {"pending_review": 0, "approved": 0, "changes_requested": 0, "rejected": 0}
    for f in findings:
        cs = str(f.get("collaboration_status") or "pending_review")
        if cs in counts:
            counts[cs] += 1
        else:
            counts["pending_review"] += 1
    return ApprovalSummary(
        pending_review=counts["pending_review"],
        approved=counts["approved"],
        changes_requested=counts["changes_requested"],
        rejected=counts["rejected"],
        total=len(findings),
    )


def _append_audit_log(
    conn: sqlite3.Connection,
    *,
    project_id: str,
    owner_type: str,
    owner_id: str,
    actor_type: Literal["freelancer", "client", "system"],
    actor_name: str,
    event_type: str,
    summary: str,
    details: Optional[Dict[str, Any]] = None,
) -> None:
    conn.execute(
        """
        INSERT INTO collaboration_audit_logs
        (id, project_id, owner_type, owner_id, actor_type, actor_name, event_type, summary, details_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            f"aud-{uuid.uuid4().hex[:12]}",
            project_id,
            owner_type,
            owner_id,
            actor_type,
            actor_name,
            event_type,
            summary,
            json.dumps(details or {}),
            _iso(_utc_now()),
        ),
    )


def resolve_project_owner_context(
    db_path: str,
    *,
    bearer_token: Optional[str],
    guest_owner_key: Optional[str],
    project_id: Optional[str] = None,
) -> Tuple[Literal["user", "guest"], str, str]:
    """
    Resolve ownership context securely:
    - Authenticated user verified via Bearer token -> ('user', user.id, user.full_name)
    - Guest creator verified via X-Guest-Owner-Key -> ('guest', hash_token(guest_owner_key), 'Guest Freelancer')
    When accessing a specific project_id, verifies ownership against `projects` or `guest_projects`.
    """
    if bearer_token:
        user, _ = authenticate_token(db_path, bearer_token)
        if project_id:
            with get_connection(db_path) as conn:
                row = conn.execute(
                    "SELECT id FROM projects WHERE id = ? AND user_id = ?",
                    (project_id, user.id),
                ).fetchone()
                if row is None:
                    raise AuthServiceError("Project not found or access denied.", 404)
        return "user", user.id, user.full_name

    if guest_owner_key:
        guest_hash = hash_token(guest_owner_key)
        if project_id:
            with get_connection(db_path) as conn:
                row = conn.execute(
                    "SELECT guest_key_hash FROM guest_projects WHERE id = ?",
                    (project_id,),
                ).fetchone()
                if row is None or not hmac.compare_digest(str(row["guest_key_hash"]), guest_hash):
                    raise AuthServiceError("Guest project not found or unauthorized owner key.", 403)
        return "guest", guest_hash, "Guest Freelancer"

    raise AuthServiceError("Authentication or guest owner key required.", 401)


def _fetch_project_row(
    conn: sqlite3.Connection,
    owner_type: Literal["user", "guest"],
    owner_id: str,
    project_id: str,
) -> sqlite3.Row:
    if owner_type == "user":
        row = conn.execute(
            "SELECT * FROM projects WHERE id = ? AND user_id = ?",
            (project_id, owner_id),
        ).fetchone()
    else:
        row = conn.execute(
            "SELECT * FROM guest_projects WHERE id = ? AND guest_key_hash = ?",
            (project_id, owner_id),
        ).fetchone()
    if row is None:
        raise AuthServiceError("Project not found or access denied.", 404)
    return row


def _build_snapshot_from_request(payload: EnsureCollabProjectRequest, project_id: str, version_num: int) -> Dict[str, Any]:
    return {
        "id": project_id,
        "version": version_num,
        "name": payload.name.strip(),
        "project_description": payload.project_description,
        "request_text": payload.request_text,
        "project_type_hint": payload.project_type_hint,
        "archetype_id": payload.archetype_id,
        "archetype_label": payload.archetype_label,
        "selected_feature_ids": list(payload.selected_feature_ids),
        "custom_features": [cf.model_dump() for cf in payload.custom_features],
        "day_rate_usd": payload.day_rate_usd,
        "completeness_percent": payload.completeness_percent,
        "readiness_score": payload.readiness_score,
        "analysis": payload.analysis.model_dump() if payload.analysis else None,
        "completeness": payload.completeness.model_dump() if payload.completeness else None,
        "scope_estimation": payload.scope_estimation.model_dump() if payload.scope_estimation else None,
        "comments": payload.comments,
        "documents": payload.documents,
    }


def _build_snapshot_from_row(row: sqlite3.Row) -> Dict[str, Any]:
    analysis = json.loads(row["analysis_json"]) if row["analysis_json"] else None
    collab = json.loads(row["collaboration_json"] or "{}") if "collaboration_json" in row.keys() else {}
    return {
        "id": row["id"],
        "version": int(row["version"] or 1),
        "name": row["name"],
        "project_description": row["project_description"],
        "request_text": row["request_text"],
        "project_type_hint": row["project_type_hint"],
        "archetype_id": row["archetype_id"],
        "archetype_label": row["archetype_label"],
        "selected_feature_ids": json.loads(row["selected_feature_ids_json"] or "[]"),
        "custom_features": json.loads(row["custom_features_json"] or "[]"),
        "day_rate_usd": int(row["day_rate_usd"] or 350),
        "completeness_percent": int(row["completeness_percent"] or 0),
        "readiness_score": int(row["readiness_score"] or 0),
        "analysis": analysis,
        "completeness": collab.get("completeness") or (analysis.get("discovery", {}).get("completeness") if isinstance(analysis, dict) and analysis.get("discovery") else None),
        "scope_estimation": collab.get("scope_estimation") or (analysis.get("discovery", {}).get("scope_estimation") if isinstance(analysis, dict) and analysis.get("discovery") else None),
        "comments": json.loads(row["comments_json"] or "{}"),
        "documents": json.loads(row["documents_json"] or "[]"),
    }


def _insert_version_row(
    conn: sqlite3.Connection,
    *,
    owner_type: Literal["user", "guest"],
    owner_id: str,
    project_id: str,
    version_number: int,
    label: str,
    summary: str,
    snapshot: Dict[str, Any],
    created_by: str,
    author_type: str,
    is_published: bool,
    approval_snapshot: ApprovalSummary,
    client_feedback_summary: str = "",
) -> CollabVersionRecord:
    ver_id = f"ver-{uuid.uuid4().hex[:12]}"
    now_iso = _iso(_utc_now())
    if owner_type == "user":
        conn.execute(
            """
            INSERT INTO project_versions
            (id, project_id, user_id, version_number, label, summary, snapshot_json, created_by, author_type, is_published, approval_snapshot_json, client_feedback_summary, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                ver_id,
                project_id,
                owner_id,
                version_number,
                label,
                summary,
                json.dumps(snapshot),
                created_by,
                author_type,
                1 if is_published else 0,
                json.dumps(approval_snapshot.model_dump()),
                client_feedback_summary,
                now_iso,
            ),
        )
    else:
        conn.execute(
            """
            INSERT INTO guest_project_versions
            (id, project_id, guest_key_hash, version_number, label, summary, snapshot_json, created_by, author_type, is_published, approval_snapshot_json, client_feedback_summary, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                ver_id,
                project_id,
                owner_id,
                version_number,
                label,
                summary,
                json.dumps(snapshot),
                created_by,
                author_type,
                1 if is_published else 0,
                json.dumps(approval_snapshot.model_dump()),
                client_feedback_summary,
                now_iso,
            ),
        )
    return CollabVersionRecord(
        id=ver_id,
        project_id=project_id,
        version_number=version_number,
        label=label,
        summary=summary,
        created_by=created_by,
        author_type=author_type,
        is_published=is_published,
        approval_snapshot=approval_snapshot,
        client_feedback_summary=client_feedback_summary,
        snapshot=snapshot,
        created_at=now_iso,
    )


def ensure_collab_project(
    db_path: str,
    *,
    payload: EnsureCollabProjectRequest,
    bearer_token: Optional[str],
    guest_owner_key: Optional[str],
) -> CollaborationStateResponse:
    """
    Create or sync a project's live working state in SQLite for either an authenticated
    account or an unauthenticated guest session. Never overwrites existing published versions.
    """
    now_iso = _iso(_utc_now())
    returned_guest_key: Optional[str] = None

    if bearer_token:
        user, _ = authenticate_token(db_path, bearer_token)
        owner_type: Literal["user", "guest"] = "user"
        owner_id = user.id
        actor_name = user.full_name
    else:
        owner_type = "guest"
        actor_name = "Guest Freelancer"
        if guest_owner_key:
            owner_id = hash_token(guest_owner_key)
        else:
            raw_guest_key = generate_opaque_token()
            returned_guest_key = raw_guest_key
            owner_id = hash_token(raw_guest_key)

    confirmed_cnt = payload.analysis.counts.get("confirmed", 0) if payload.analysis else 0
    unclear_cnt = payload.analysis.counts.get("unclear", 0) if payload.analysis else 0
    missing_cnt = payload.analysis.counts.get("missing", 0) if payload.analysis else 0

    collab_meta = {
        "completeness": payload.completeness.model_dump() if payload.completeness else None,
        "scope_estimation": payload.scope_estimation.model_dump() if payload.scope_estimation else None,
    }
    findings_raw = [f.model_dump() for f in payload.analysis.findings] if payload.analysis else []
    approval_summary = _compute_approval_summary(findings_raw)

    with get_connection(db_path) as conn:
        existing = None
        if payload.project_id:
            if owner_type == "user":
                existing = conn.execute(
                    "SELECT * FROM projects WHERE id = ? AND user_id = ?",
                    (payload.project_id, owner_id),
                ).fetchone()
            else:
                existing = conn.execute(
                    "SELECT * FROM guest_projects WHERE id = ? AND guest_key_hash = ?",
                    (payload.project_id, owner_id),
                ).fetchone()

        if existing is not None:
            proj_id = str(existing["id"])
            current_ver = int(existing["version"] or 1)
            next_ver = current_ver + 1 if payload.version_label else current_ver
            snapshot = _build_snapshot_from_request(payload, proj_id, next_ver)

            if owner_type == "user":
                ws_id = _resolve_workspace_for_user(conn, owner_id, payload.workspace_id or existing["workspace_id"])
                conn.execute(
                    """
                    UPDATE projects
                    SET workspace_id = ?, name = ?, project_description = ?, request_text = ?,
                        project_type_hint = ?, archetype_id = ?, archetype_label = ?,
                        selected_feature_ids_json = ?, custom_features_json = ?,
                        day_rate_usd = ?, completeness_percent = ?, readiness_score = ?,
                        confirmed_count = ?, unclear_count = ?, missing_count = ?,
                        analysis_json = ?, comments_json = ?, documents_json = ?,
                        collaboration_json = ?, version = ?, updated_at = ?
                    WHERE id = ? AND user_id = ?
                    """,
                    (
                        ws_id,
                        payload.name.strip(),
                        payload.project_description,
                        payload.request_text,
                        payload.project_type_hint,
                        payload.archetype_id,
                        payload.archetype_label,
                        json.dumps(payload.selected_feature_ids),
                        json.dumps([c.model_dump() for c in payload.custom_features]),
                        payload.day_rate_usd,
                        payload.completeness_percent,
                        payload.readiness_score,
                        confirmed_cnt,
                        unclear_cnt,
                        missing_cnt,
                        json.dumps(payload.analysis.model_dump()) if payload.analysis else None,
                        json.dumps(payload.comments),
                        json.dumps(payload.documents),
                        json.dumps(collab_meta),
                        next_ver,
                        now_iso,
                        proj_id,
                        owner_id,
                    ),
                )
            else:
                conn.execute(
                    """
                    UPDATE guest_projects
                    SET name = ?, project_description = ?, request_text = ?,
                        project_type_hint = ?, archetype_id = ?, archetype_label = ?,
                        selected_feature_ids_json = ?, custom_features_json = ?,
                        day_rate_usd = ?, completeness_percent = ?, readiness_score = ?,
                        confirmed_count = ?, unclear_count = ?, missing_count = ?,
                        analysis_json = ?, comments_json = ?, documents_json = ?,
                        collaboration_json = ?, version = ?, updated_at = ?
                    WHERE id = ? AND guest_key_hash = ?
                    """,
                    (
                        payload.name.strip(),
                        payload.project_description,
                        payload.request_text,
                        payload.project_type_hint,
                        payload.archetype_id,
                        payload.archetype_label,
                        json.dumps(payload.selected_feature_ids),
                        json.dumps([c.model_dump() for c in payload.custom_features]),
                        payload.day_rate_usd,
                        payload.completeness_percent,
                        payload.readiness_score,
                        confirmed_cnt,
                        unclear_cnt,
                        missing_cnt,
                        json.dumps(payload.analysis.model_dump()) if payload.analysis else None,
                        json.dumps(payload.comments),
                        json.dumps(payload.documents),
                        json.dumps(collab_meta),
                        next_ver,
                        now_iso,
                        proj_id,
                        owner_id,
                    ),
                )

            if payload.version_label:
                _insert_version_row(
                    conn,
                    owner_type=owner_type,
                    owner_id=owner_id,
                    project_id=proj_id,
                    version_number=next_ver,
                    label=payload.version_label,
                    summary=f"{confirmed_cnt} confirmed · {unclear_cnt} unclear · {missing_cnt} missing",
                    snapshot=snapshot,
                    created_by=actor_name,
                    author_type="freelancer",
                    is_published=False,
                    approval_snapshot=approval_summary,
                )
        else:
            proj_id = f"{'proj' if owner_type == 'user' else 'gproj'}-{uuid.uuid4().hex[:12]}"
            snapshot = _build_snapshot_from_request(payload, proj_id, 1)
            if owner_type == "user":
                ws_id = _resolve_workspace_for_user(conn, owner_id, payload.workspace_id)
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
                        proj_id,
                        ws_id,
                        owner_id,
                        payload.name.strip(),
                        payload.project_description,
                        payload.request_text,
                        payload.project_type_hint,
                        payload.archetype_id,
                        payload.archetype_label,
                        json.dumps(payload.selected_feature_ids),
                        json.dumps([c.model_dump() for c in payload.custom_features]),
                        payload.day_rate_usd,
                        payload.completeness_percent,
                        payload.readiness_score,
                        confirmed_cnt,
                        unclear_cnt,
                        missing_cnt,
                        json.dumps(payload.analysis.model_dump()) if payload.analysis else None,
                        json.dumps(payload.comments),
                        json.dumps(payload.documents),
                        json.dumps(collab_meta),
                        1,
                        now_iso,
                        now_iso,
                    ),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO guest_projects (
                        id, guest_key_hash, name, project_description, request_text,
                        project_type_hint, archetype_id, archetype_label, selected_feature_ids_json,
                        custom_features_json, day_rate_usd, completeness_percent, readiness_score,
                        confirmed_count, unclear_count, missing_count, analysis_json,
                        comments_json, documents_json, collaboration_json, version, created_at, updated_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        proj_id,
                        owner_id,
                        payload.name.strip(),
                        payload.project_description,
                        payload.request_text,
                        payload.project_type_hint,
                        payload.archetype_id,
                        payload.archetype_label,
                        json.dumps(payload.selected_feature_ids),
                        json.dumps([c.model_dump() for c in payload.custom_features]),
                        payload.day_rate_usd,
                        payload.completeness_percent,
                        payload.readiness_score,
                        confirmed_cnt,
                        unclear_cnt,
                        missing_cnt,
                        json.dumps(payload.analysis.model_dump()) if payload.analysis else None,
                        json.dumps(payload.comments),
                        json.dumps(payload.documents),
                        json.dumps(collab_meta),
                        1,
                        now_iso,
                        now_iso,
                    ),
                )
            _insert_version_row(
                conn,
                owner_type=owner_type,
                owner_id=owner_id,
                project_id=proj_id,
                version_number=1,
                label=payload.version_label or "Initial baseline",
                summary=f"{confirmed_cnt} confirmed · {unclear_cnt} unclear · {missing_cnt} missing",
                snapshot=snapshot,
                created_by=actor_name,
                author_type="freelancer",
                is_published=False,
                approval_snapshot=approval_summary,
            )
            _append_audit_log(
                conn,
                project_id=proj_id,
                owner_type=owner_type,
                owner_id=owner_id,
                actor_type="freelancer",
                actor_name=actor_name,
                event_type="project_initialized",
                summary=f"Created collaboration baseline for '{payload.name.strip()}' (v1)",
            )

    state = get_collaboration_state(
        db_path,
        project_id=proj_id,
        owner_type=owner_type,
        owner_id=owner_id,
    )
    if returned_guest_key:
        state.guest_owner_key = returned_guest_key
    return state


def _load_versions_conn(
    conn: sqlite3.Connection,
    owner_type: Literal["user", "guest"],
    owner_id: str,
    project_id: str,
) -> List[CollabVersionRecord]:
    table = "project_versions" if owner_type == "user" else "guest_project_versions"
    owner_col = "user_id" if owner_type == "user" else "guest_key_hash"
    rows = conn.execute(
        f"SELECT * FROM {table} WHERE project_id = ? AND {owner_col} = ? ORDER BY version_number DESC LIMIT 50",
        (project_id, owner_id),
    ).fetchall()
    out: List[CollabVersionRecord] = []
    for r in rows:
        keys = set(r.keys())
        app_raw = json.loads(r["approval_snapshot_json"] or "{}") if "approval_snapshot_json" in keys else {}
        out.append(
            CollabVersionRecord(
                id=r["id"],
                project_id=r["project_id"],
                version_number=int(r["version_number"]),
                label=r["label"],
                summary=r["summary"],
                created_by=r["created_by"] if "created_by" in keys else "Freelancer",
                author_type=r["author_type"] if "author_type" in keys else "freelancer",
                is_published=bool(r["is_published"]) if "is_published" in keys else False,
                approval_snapshot=ApprovalSummary(**app_raw) if app_raw else ApprovalSummary(),
                client_feedback_summary=r["client_feedback_summary"] if "client_feedback_summary" in keys else "",
                snapshot=json.loads(r["snapshot_json"] or "{}"),
                created_at=r["created_at"],
            )
        )
    return out


def _share_row_to_summary(row: sqlite3.Row) -> ShareLinkSummary:
    now_iso = _iso(_utc_now())
    expired = bool(row["expires_at"] and row["expires_at"] <= now_iso)
    revoked = bool(row["revoked_at"])
    return ShareLinkSummary(
        id=row["id"],
        project_id=row["project_id"],
        share_kind=row["share_kind"],
        title=row["title"],
        share_token_preview=row["share_token_preview"],
        visibility_config=ShareVisibilityConfig(**json.loads(row["visibility_config_json"] or "{}")),
        published_version_id=row["published_version_id"],
        published_version_number=int(row["published_version_number"] or 1),
        expires_at=row["expires_at"],
        revoked_at=row["revoked_at"],
        last_client_access_at=row["last_client_access_at"],
        is_active=not expired and not revoked,
        created_at=row["created_at"],
    )


def get_collaboration_state(
    db_path: str,
    *,
    project_id: str,
    owner_type: Literal["user", "guest"],
    owner_id: str,
) -> CollaborationStateResponse:
    with get_connection(db_path) as conn:
        proj_row = _fetch_project_row(conn, owner_type, owner_id, project_id)
        versions = _load_versions_conn(conn, owner_type, owner_id, project_id)
        share_rows = conn.execute(
            "SELECT * FROM share_links WHERE project_id = ? AND owner_id = ? ORDER BY created_at DESC",
            (project_id, owner_id),
        ).fetchall()
        sub_rows = conn.execute(
            "SELECT * FROM client_submissions WHERE project_id = ? ORDER BY submitted_at DESC LIMIT 50",
            (project_id,),
        ).fetchall()
        audit_rows = conn.execute(
            "SELECT * FROM collaboration_audit_logs WHERE project_id = ? AND owner_id = ? ORDER BY created_at DESC LIMIT 80",
            (project_id, owner_id),
        ).fetchall()

    analysis = json.loads(proj_row["analysis_json"]) if proj_row["analysis_json"] else None
    findings_raw = analysis.get("findings", []) if isinstance(analysis, dict) else []
    comments = json.loads(proj_row["comments_json"] or "{}")

    return CollaborationStateResponse(
        project_id=project_id,
        owner_type=owner_type,
        project_name=proj_row["name"],
        current_version=int(proj_row["version"] or 1),
        versions=versions,
        share_links=[_share_row_to_summary(r) for r in share_rows],
        submissions=[
            ClientSubmissionRecord(
                id=s["id"],
                share_id=s["share_id"],
                project_id=s["project_id"],
                version_number=int(s["version_number"] or 1),
                submission_kind=s["submission_kind"],
                client_name=s["client_name"],
                client_email=s["client_email"],
                payload=json.loads(s["payload_json"] or "{}"),
                review_status=s["review_status"],
                submitted_at=s["submitted_at"],
            )
            for s in sub_rows
        ],
        audit_logs=[
            AuditLogRecord(
                id=a["id"],
                project_id=a["project_id"],
                actor_type=a["actor_type"],
                actor_name=a["actor_name"],
                event_type=a["event_type"],
                summary=a["summary"],
                details=json.loads(a["details_json"] or "{}"),
                created_at=a["created_at"],
            )
            for a in audit_rows
        ],
        approval_summary=_compute_approval_summary(findings_raw),
        latest_analysis=analysis,
        comments=comments,
    )


def publish_new_version(
    db_path: str,
    *,
    project_id: str,
    owner_type: Literal["user", "guest"],
    owner_id: str,
    actor_name: str,
    payload: PublishVersionRequest,
) -> CollabVersionRecord:
    """Create a new immutable version snapshot (never overwriting prior published versions)."""
    now_iso = _iso(_utc_now())
    table_proj = "projects" if owner_type == "user" else "guest_projects"
    owner_col = "user_id" if owner_type == "user" else "guest_key_hash"
    table_ver = "project_versions" if owner_type == "user" else "guest_project_versions"

    with get_connection(db_path) as conn:
        row = _fetch_project_row(conn, owner_type, owner_id, project_id)
        max_row = conn.execute(
            f"SELECT MAX(version_number) AS max_v FROM {table_ver} WHERE project_id = ?",
            (project_id,),
        ).fetchone()
        max_ver = int(max_row["max_v"] or row["version"] or 1)
        next_ver = max_ver + 1

        snapshot = _build_snapshot_from_row(row)
        snapshot["version"] = next_ver
        analysis = snapshot.get("analysis") or {}
        findings_raw = analysis.get("findings", []) if isinstance(analysis, dict) else []
        approval_sum = _compute_approval_summary(findings_raw)
        confirmed_cnt = len([f for f in findings_raw if f.get("status") == "confirmed"])
        unclear_cnt = len([f for f in findings_raw if f.get("status") == "unclear"])
        missing_cnt = len([f for f in findings_raw if f.get("status") == "missing"])

        summary_txt = payload.summary.strip() or (
            f"{confirmed_cnt} confirmed · {unclear_cnt} unclear · {missing_cnt} missing"
        )
        ver_record = _insert_version_row(
            conn,
            owner_type=owner_type,
            owner_id=owner_id,
            project_id=project_id,
            version_number=next_ver,
            label=payload.label.strip(),
            summary=summary_txt,
            snapshot=snapshot,
            created_by=payload.actor_name or actor_name,
            author_type="freelancer",
            is_published=payload.is_published,
            approval_snapshot=approval_sum,
        )
        conn.execute(
            f"UPDATE {table_proj} SET version = ?, updated_at = ? WHERE id = ? AND {owner_col} = ?",
            (next_ver, now_iso, project_id, owner_id),
        )
        _append_audit_log(
            conn,
            project_id=project_id,
            owner_type=owner_type,
            owner_id=owner_id,
            actor_type="freelancer",
            actor_name=payload.actor_name or actor_name,
            event_type="brief_published" if payload.is_published else "version_saved",
            summary=f"{'Published' if payload.is_published else 'Saved'} v{next_ver}: {payload.label.strip()}",
            details={"version_id": ver_record.id, "version_number": next_ver},
        )
        return ver_record


def restore_version_as_new_revision(
    db_path: str,
    *,
    project_id: str,
    version_id: str,
    owner_type: Literal["user", "guest"],
    owner_id: str,
    actor_name: str,
) -> CollaborationStateResponse:
    """Restore an older version strictly as a NEW working revision without mutating published versions."""
    now_iso = _iso(_utc_now())
    table_proj = "projects" if owner_type == "user" else "guest_projects"
    owner_col = "user_id" if owner_type == "user" else "guest_key_hash"
    table_ver = "project_versions" if owner_type == "user" else "guest_project_versions"

    with get_connection(db_path) as conn:
        _fetch_project_row(conn, owner_type, owner_id, project_id)
        target_row = conn.execute(
            f"SELECT * FROM {table_ver} WHERE id = ? AND project_id = ? AND {owner_col} = ?",
            (version_id, project_id, owner_id),
        ).fetchone()
        if target_row is None:
            raise AuthServiceError("Target version not found.", 404)

        max_row = conn.execute(
            f"SELECT MAX(version_number) AS max_v FROM {table_ver} WHERE project_id = ?",
            (project_id,),
        ).fetchone()
        next_ver = int(max_row["max_v"] or 1) + 1

        snap = json.loads(target_row["snapshot_json"] or "{}")
        snap["version"] = next_ver
        analysis = snap.get("analysis")
        findings_raw = analysis.get("findings", []) if isinstance(analysis, dict) else []
        confirmed_cnt = len([f for f in findings_raw if f.get("status") == "confirmed"])
        unclear_cnt = len([f for f in findings_raw if f.get("status") == "unclear"])
        missing_cnt = len([f for f in findings_raw if f.get("status") == "missing"])

        collab_meta = {
            "completeness": snap.get("completeness"),
            "scope_estimation": snap.get("scope_estimation"),
        }

        conn.execute(
            f"""
            UPDATE {table_proj}
            SET name = ?, project_description = ?, request_text = ?,
                project_type_hint = ?, archetype_id = ?, archetype_label = ?,
                selected_feature_ids_json = ?, custom_features_json = ?,
                day_rate_usd = ?, completeness_percent = ?, readiness_score = ?,
                confirmed_count = ?, unclear_count = ?, missing_count = ?,
                analysis_json = ?, comments_json = ?, documents_json = ?,
                collaboration_json = ?, version = ?, updated_at = ?
            WHERE id = ? AND {owner_col} = ?
            """,
            (
                snap.get("name", "Restored Project"),
                snap.get("project_description", ""),
                snap.get("request_text", ""),
                snap.get("project_type_hint", "auto"),
                snap.get("archetype_id", "general_software"),
                snap.get("archetype_label", "General Software"),
                json.dumps(snap.get("selected_feature_ids", [])),
                json.dumps(snap.get("custom_features", [])),
                int(snap.get("day_rate_usd") or 350),
                int(snap.get("completeness_percent") or 0),
                int(snap.get("readiness_score") or 0),
                confirmed_cnt,
                unclear_cnt,
                missing_cnt,
                json.dumps(analysis) if analysis else None,
                json.dumps(snap.get("comments", {})),
                json.dumps(snap.get("documents", [])),
                json.dumps(collab_meta),
                next_ver,
                now_iso,
                project_id,
                owner_id,
            ),
        )

        restored_from_num = int(target_row["version_number"])
        _insert_version_row(
            conn,
            owner_type=owner_type,
            owner_id=owner_id,
            project_id=project_id,
            version_number=next_ver,
            label=f"Restored from v{restored_from_num}",
            summary=f"Working revision restored from v{restored_from_num} ({target_row['label']})",
            snapshot=snap,
            created_by=actor_name,
            author_type="freelancer",
            is_published=False,
            approval_snapshot=_compute_approval_summary(findings_raw),
        )
        _append_audit_log(
            conn,
            project_id=project_id,
            owner_type=owner_type,
            owner_id=owner_id,
            actor_type="freelancer",
            actor_name=actor_name,
            event_type="version_restored",
            summary=f"Restored v{restored_from_num} as new working revision v{next_ver}",
            details={"restored_from_version_id": version_id, "new_version_number": next_ver},
        )

    return get_collaboration_state(db_path, project_id=project_id, owner_type=owner_type, owner_id=owner_id)


def create_share_link(
    db_path: str,
    *,
    project_id: str,
    owner_type: Literal["user", "guest"],
    owner_id: str,
    actor_name: str,
    payload: CreateShareLinkRequest,
) -> CreateShareLinkResponse:
    """Create a secure shareable client link bound to a newly published frozen version."""
    pub_version = publish_new_version(
        db_path,
        project_id=project_id,
        owner_type=owner_type,
        owner_id=owner_id,
        actor_name=actor_name,
        payload=PublishVersionRequest(
            label=payload.revision_summary,
            summary=f"Published for client {payload.share_kind.replace('_', ' ')}",
            is_published=True,
            actor_name=actor_name,
        ),
    )

    raw_token = generate_opaque_token()
    token_hash = hash_token(raw_token)
    preview = f"{raw_token[:6]}...{raw_token[-4:]}"
    share_id = f"shr-{uuid.uuid4().hex[:12]}"
    now = _utc_now()
    expires_at = _iso(now + timedelta(hours=payload.expires_in_hours)) if payload.expires_in_hours else None

    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO share_links
            (id, project_id, owner_type, owner_id, token_hash, share_token_preview, share_kind, title,
             visibility_config_json, published_version_id, published_version_number, expires_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                share_id,
                project_id,
                owner_type,
                owner_id,
                token_hash,
                preview,
                payload.share_kind,
                payload.title.strip(),
                json.dumps(payload.visibility_config.model_dump()),
                pub_version.id,
                pub_version.version_number,
                expires_at,
                _iso(now),
            ),
        )
        _append_audit_log(
            conn,
            project_id=project_id,
            owner_type=owner_type,
            owner_id=owner_id,
            actor_type="freelancer",
            actor_name=actor_name,
            event_type="share_created",
            summary=f"Created client {payload.share_kind} link ({preview}) for v{pub_version.version_number}",
            details={"share_id": share_id, "expires_at": expires_at},
        )
        row = conn.execute("SELECT * FROM share_links WHERE id = ?", (share_id,)).fetchone()

    return CreateShareLinkResponse(
        share_link=_share_row_to_summary(row),
        share_token=raw_token,
        published_version=pub_version,
    )


def revoke_share_link(
    db_path: str,
    *,
    project_id: str,
    share_id: str,
    owner_type: Literal["user", "guest"],
    owner_id: str,
    actor_name: str,
) -> ShareLinkSummary:
    now_iso = _iso(_utc_now())
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM share_links WHERE id = ? AND project_id = ? AND owner_id = ?",
            (share_id, project_id, owner_id),
        ).fetchone()
        if row is None:
            raise AuthServiceError("Share link not found.", 404)
        conn.execute(
            "UPDATE share_links SET revoked_at = ? WHERE id = ?",
            (now_iso, share_id),
        )
        _append_audit_log(
            conn,
            project_id=project_id,
            owner_type=owner_type,
            owner_id=owner_id,
            actor_type="freelancer",
            actor_name=actor_name,
            event_type="share_revoked",
            summary=f"Revoked client share link ({row['share_token_preview']})",
            details={"share_id": share_id},
        )
        updated = conn.execute("SELECT * FROM share_links WHERE id = ?", (share_id,)).fetchone()
    return _share_row_to_summary(updated)


def _validate_public_share_row(conn: sqlite3.Connection, raw_token: str) -> sqlite3.Row:
    if not raw_token or len(raw_token) < 12:
        raise AuthServiceError("Invalid share link.", 404)
    row = conn.execute(
        "SELECT * FROM share_links WHERE token_hash = ?",
        (hash_token(raw_token),),
    ).fetchone()
    if row is None:
        raise AuthServiceError("Share link not found or invalid.", 404)
    if row["revoked_at"]:
        raise AuthServiceError("This share link has been revoked by the freelancer.", 410)
    if row["expires_at"] and row["expires_at"] <= _iso(_utc_now()):
        raise AuthServiceError("This share link has expired.", 410)
    return row


def get_public_share_portal(db_path: str, raw_token: str) -> PublicSharePortalResponse:
    """Load strictly visibility-filtered client portal view for a valid unrevoked, unexpired share token."""
    now_iso = _iso(_utc_now())
    with get_connection(db_path) as conn:
        share = _validate_public_share_row(conn, raw_token)
        conn.execute(
            "UPDATE share_links SET last_client_access_at = ? WHERE id = ?",
            (now_iso, share["id"]),
        )
        ver_table = "project_versions" if share["owner_type"] == "user" else "guest_project_versions"
        ver_row = conn.execute(
            f"SELECT * FROM {ver_table} WHERE id = ?",
            (share["published_version_id"],),
        ).fetchone()
        if ver_row is None:
            raise AuthServiceError("Published snapshot for this link could not be located.", 404)

        subs = conn.execute(
            "SELECT submission_kind FROM client_submissions WHERE share_id = ?",
            (share["id"],),
        ).fetchall()
        sub_kinds = {s["submission_kind"] for s in subs}

    vis = ShareVisibilityConfig(**json.loads(share["visibility_config_json"] or "{}"))
    snap = json.loads(ver_row["snapshot_json"] or "{}")
    analysis = snap.get("analysis") or {}

    raw_findings = analysis.get("findings", []) if isinstance(analysis, dict) else []
    filtered_findings: List[FindingItem] = []
    for f in raw_findings:
        st = f.get("status")
        if (st == "confirmed" and vis.show_confirmed) or (st == "unclear" and vis.show_unclear) or (st == "missing" and vis.show_missing):
            filtered_findings.append(FindingItem(**f))

    raw_brief = analysis.get("brief") if isinstance(analysis, dict) else None
    filtered_brief: Optional[ProjectBrief] = None
    if raw_brief:
        brief_obj = ProjectBrief(**raw_brief)
        if vis.visible_brief_sections:
            allowed_keys = set(vis.visible_brief_sections)
            brief_obj.sections = [s for s in brief_obj.sections if s.key in allowed_keys or s.title in allowed_keys]
        filtered_brief = brief_obj

    raw_questions = analysis.get("questions", []) if isinstance(analysis, dict) else []
    questions = [ClarificationQuestion(**q) for q in raw_questions]

    raw_deliverables = analysis.get("deliverables", []) if vis.show_deliverables and isinstance(analysis, dict) else []
    scope_est = snap.get("scope_estimation") if vis.show_scope_estimate else None
    comments = snap.get("comments", {}) if vis.allow_comments else {}

    return PublicSharePortalResponse(
        share_id=share["id"],
        project_id=share["project_id"],
        project_name=snap.get("name", "Client Project"),
        project_description=snap.get("project_description", ""),
        archetype_label=snap.get("archetype_label", "Project"),
        share_kind=share["share_kind"],
        title=share["title"],
        version_number=int(ver_row["version_number"]),
        version_label=ver_row["label"],
        published_at=ver_row["created_at"],
        expires_at=share["expires_at"],
        visibility_config=vis,
        request_text=snap.get("request_text") if vis.show_original_request else None,
        brief=filtered_brief,
        findings=filtered_findings,
        questions=questions,
        deliverables=raw_deliverables,
        scope_estimation=scope_est,
        comments=comments,
        existing_questionnaire_submitted="questionnaire" in sub_kinds,
        existing_review_submitted="brief_review" in sub_kinds,
    )


def submit_public_questionnaire(
    db_path: str,
    *,
    raw_token: str,
    payload: PublicQuestionnaireSubmitRequest,
) -> PublicSubmissionAckResponse:
    """Record client questionnaire responses pending explicit freelancer review."""
    now_iso = _iso(_utc_now())
    clean_name = payload.client_name.strip()
    if len(clean_name) < 2:
        raise AuthServiceError("Please enter your name before submitting.", 400)

    for ans in payload.answers:
        if not ans.not_decided and not ans.selected_options and not ans.custom_answer.strip():
            raise AuthServiceError(
                f"Question '{ans.question_id}' requires a selected option, custom text, or 'Not decided yet'.",
                400,
            )

    with get_connection(db_path) as conn:
        share = _validate_public_share_row(conn, raw_token)
        if share["share_kind"] not in {"questionnaire", "both"}:
            raise AuthServiceError("This link does not accept questionnaire responses.", 403)

        if payload.idempotency_key:
            dup = conn.execute(
                "SELECT id, submitted_at FROM client_submissions WHERE share_id = ? AND idempotency_key = ? AND submission_kind = 'questionnaire'",
                (share["id"], payload.idempotency_key),
            ).fetchone()
            if dup is not None:
                return PublicSubmissionAckResponse(
                    submission_id=dup["id"],
                    status="already_recorded",
                    message="Your questionnaire submission was already saved.",
                    submitted_at=dup["submitted_at"],
                    duplicate_ignored=True,
                )

        existing_sub = conn.execute(
            "SELECT id, submitted_at FROM client_submissions WHERE share_id = ? AND submission_kind = 'questionnaire'",
            (share["id"],),
        ).fetchone()
        if existing_sub is not None:
            raise AuthServiceError(
                "Responses have already been submitted for this questionnaire link.",
                409,
            )

        sub_id = f"sub-{uuid.uuid4().hex[:12]}"
        conn.execute(
            """
            INSERT INTO client_submissions
            (id, share_id, project_id, version_number, submission_kind, client_name, client_email, payload_json, review_status, idempotency_key, submitted_at)
            VALUES (?, ?, ?, ?, 'questionnaire', ?, ?, ?, 'pending_freelancer_review', ?, ?)
            """,
            (
                sub_id,
                share["id"],
                share["project_id"],
                int(share["published_version_number"] or 1),
                clean_name,
                payload.client_email.strip(),
                json.dumps(payload.model_dump()),
                payload.idempotency_key or sub_id,
                now_iso,
            ),
        )

        # Attach client responses onto active project questions WITHOUT overriding confirmed scope
        proj_table = "projects" if share["owner_type"] == "user" else "guest_projects"
        proj_row = conn.execute(
            f"SELECT analysis_json FROM {proj_table} WHERE id = ?",
            (share["project_id"],),
        ).fetchone()
        if proj_row and proj_row["analysis_json"]:
            analysis = json.loads(proj_row["analysis_json"])
            ans_map = {a.question_id: a for a in payload.answers}
            for q in analysis.get("questions", []):
                hit = ans_map.get(q.get("id"))
                if hit:
                    q["sent_status"] = "responded"
                    q["client_selected_options"] = [o.strip() for o in hit.selected_options if o.strip()]
                    q["client_custom_answer"] = hit.custom_answer.strip()
                    q["client_not_decided"] = hit.not_decided
                    q["client_submitted_at"] = now_iso
            conn.execute(
                f"UPDATE {proj_table} SET analysis_json = ?, updated_at = ? WHERE id = ?",
                (json.dumps(analysis), now_iso, share["project_id"]),
            )

        _append_audit_log(
            conn,
            project_id=share["project_id"],
            owner_type=share["owner_type"],
            owner_id=share["owner_id"],
            actor_type="client",
            actor_name=clean_name,
            event_type="client_questionnaire_submitted",
            summary=f"{clean_name} submitted {len(payload.answers)} questionnaire answer(s) for freelancer review.",
            details={"submission_id": sub_id, "answer_count": len(payload.answers)},
        )

    return PublicSubmissionAckResponse(
        submission_id=sub_id,
        status="submitted_pending_review",
        message="Thank you. Your responses have been delivered to the freelancer for final scope review.",
        submitted_at=now_iso,
    )


def submit_public_brief_review(
    db_path: str,
    *,
    raw_token: str,
    payload: PublicBriefReviewSubmitRequest,
) -> PublicSubmissionAckResponse:
    """Record client requirement approvals, change requests, rejections, and comments."""
    now_iso = _iso(_utc_now())
    clean_name = payload.client_name.strip()
    if len(clean_name) < 2:
        raise AuthServiceError("Please enter your name before submitting your review.", 400)

    for rev in payload.requirement_reviews:
        if rev.collaboration_status == "rejected" and not rev.comment.strip() and not rev.suggested_change_text.strip():
            raise AuthServiceError(
                f"Requirement '{rev.finding_id}' requires a reason or comment when rejected.",
                400,
            )

    with get_connection(db_path) as conn:
        share = _validate_public_share_row(conn, raw_token)
        if share["share_kind"] not in {"brief_review", "both"}:
            raise AuthServiceError("This link does not accept brief reviews.", 403)

        if payload.idempotency_key:
            dup = conn.execute(
                "SELECT id, submitted_at FROM client_submissions WHERE share_id = ? AND idempotency_key = ? AND submission_kind = 'brief_review'",
                (share["id"], payload.idempotency_key),
            ).fetchone()
            if dup is not None:
                return PublicSubmissionAckResponse(
                    submission_id=dup["id"],
                    status="already_recorded",
                    message="Your review feedback has already been submitted.",
                    submitted_at=dup["submitted_at"],
                    duplicate_ignored=True,
                )

        sub_id = f"sub-{uuid.uuid4().hex[:12]}"
        conn.execute(
            """
            INSERT INTO client_submissions
            (id, share_id, project_id, version_number, submission_kind, client_name, client_email, payload_json, review_status, idempotency_key, submitted_at)
            VALUES (?, ?, ?, ?, 'brief_review', ?, ?, ?, 'pending_freelancer_review', ?, ?)
            """,
            (
                sub_id,
                share["id"],
                share["project_id"],
                int(share["published_version_number"] or 1),
                clean_name,
                payload.client_email.strip(),
                json.dumps(payload.model_dump()),
                payload.idempotency_key or sub_id,
                now_iso,
            ),
        )

        # Update active project requirement collaboration statuses & comments
        proj_table = "projects" if share["owner_type"] == "user" else "guest_projects"
        ver_table = "project_versions" if share["owner_type"] == "user" else "guest_project_versions"
        proj_row = conn.execute(
            f"SELECT analysis_json, comments_json FROM {proj_table} WHERE id = ?",
            (share["project_id"],),
        ).fetchone()

        rev_map = {r.finding_id: r for r in payload.requirement_reviews}
        summary_counts = {"approved": 0, "changes_requested": 0, "rejected": 0}

        if proj_row and proj_row["analysis_json"]:
            analysis = json.loads(proj_row["analysis_json"])
            comments = json.loads(proj_row["comments_json"] or "{}")
            for f in analysis.get("findings", []):
                hit = rev_map.get(f.get("id"))
                if hit:
                    f["collaboration_status"] = hit.collaboration_status
                    if hit.comment.strip():
                        f["client_feedback_note"] = hit.comment.strip()
                        comments.setdefault(f["id"], []).append(
                            {
                                "id": f"cmt-{uuid.uuid4().hex[:8]}",
                                "author": f"{clean_name} (Client)",
                                "text": hit.comment.strip(),
                                "createdAt": now_iso,
                            }
                        )
                    if hit.suggested_change_text.strip():
                        f["suggested_change_text"] = hit.suggested_change_text.strip()
                    f["last_updated_by"] = f"{clean_name} (Client)"
                    f["last_updated_at"] = now_iso
                    if hit.collaboration_status in summary_counts:
                        summary_counts[hit.collaboration_status] += 1

            conn.execute(
                f"UPDATE {proj_table} SET analysis_json = ?, comments_json = ?, updated_at = ? WHERE id = ?",
                (json.dumps(analysis), json.dumps(comments), now_iso, share["project_id"]),
            )

            # Update published version approval summary metadata (snapshot content itself stays immutable)
            ver_row = conn.execute(
                f"SELECT snapshot_json FROM {ver_table} WHERE id = ?",
                (share["published_version_id"],),
            ).fetchone()
            ver_app_sum = _compute_approval_summary(analysis.get("findings", []))
            if ver_row:
                fb_summary = (
                    f"{clean_name}: {summary_counts['approved']} approved, "
                    f"{summary_counts['changes_requested']} changes requested, {summary_counts['rejected']} rejected"
                )
                if payload.overall_feedback.strip():
                    fb_summary += f" — \"{payload.overall_feedback.strip()[:120]}\""
                conn.execute(
                    f"UPDATE {ver_table} SET approval_snapshot_json = ?, client_feedback_summary = ? WHERE id = ?",
                    (json.dumps(ver_app_sum.model_dump()), fb_summary, share["published_version_id"]),
                )

        _append_audit_log(
            conn,
            project_id=share["project_id"],
            owner_type=share["owner_type"],
            owner_id=share["owner_id"],
            actor_type="client",
            actor_name=clean_name,
            event_type="client_brief_review_submitted",
            summary=(
                f"{clean_name} reviewed v{share['published_version_number']}: "
                f"{summary_counts['approved']} approved, {summary_counts['changes_requested']} changes requested, {summary_counts['rejected']} rejected"
            ),
            details={"submission_id": sub_id, "counts": summary_counts, "overall_feedback": payload.overall_feedback.strip()},
        )

    return PublicSubmissionAckResponse(
        submission_id=sub_id,
        status="review_recorded",
        message="Thank you. Your requirement approvals and feedback have been recorded.",
        submitted_at=now_iso,
    )


def review_client_question_answer(
    db_path: str,
    *,
    project_id: str,
    owner_type: Literal["user", "guest"],
    owner_id: str,
    actor_name: str,
    payload: ReviewClientAnswerRequest,
) -> CollaborationStateResponse:
    """Freelancer explicitly accepts, edits & accepts, or declines a client-submitted answer."""
    now_iso = _iso(_utc_now())
    table_proj = "projects" if owner_type == "user" else "guest_projects"
    owner_col = "user_id" if owner_type == "user" else "guest_key_hash"

    with get_connection(db_path) as conn:
        row = _fetch_project_row(conn, owner_type, owner_id, project_id)
        analysis = json.loads(row["analysis_json"]) if row["analysis_json"] else None
        if not analysis:
            raise AuthServiceError("Project has no active analysis to update.", 400)

        target_q = next((q for q in analysis.get("questions", []) if q.get("id") == payload.question_id), None)
        if target_q is None:
            raise AuthServiceError("Clarification question not found.", 404)

        if payload.decision == "decline":
            target_q["sent_status"] = "declined"
            target_q["freelancer_review_note"] = payload.review_note.strip()
            event_summary = f"{actor_name} declined client answer on '{target_q.get('related_topic')}' for follow-up."
        else:
            if payload.decision == "edit_and_accept":
                final_opts = [o.strip() for o in payload.final_selected_options if o.strip()]
                final_custom = payload.final_custom_answer.strip()
            else:
                final_opts = list(target_q.get("client_selected_options") or [])
                final_custom = str(target_q.get("client_custom_answer") or "")

            was_not_decided = bool(target_q.get("client_not_decided")) and not final_opts and not final_custom
            target_q["selected_options"] = final_opts
            target_q["custom_answer"] = final_custom
            target_q["not_decided"] = was_not_decided
            target_q["answer_status"] = "not_decided" if was_not_decided else ("answered" if (final_opts or final_custom) else "unanswered")
            target_q["sent_status"] = "accepted"
            target_q["freelancer_review_note"] = payload.review_note.strip()
            target_q["user_edited"] = payload.decision == "edit_and_accept"
            event_summary = f"{actor_name} accepted client answer on '{target_q.get('related_topic')}'."

            if payload.promote_related_finding and target_q.get("finding_id") and target_q["answer_status"] == "answered":
                for f in analysis.get("findings", []):
                    if f.get("id") == target_q["finding_id"]:
                        ans_preview = ", ".join([*final_opts, *([f"Other: {final_custom}"] if final_custom else [])])
                        f["status"] = "confirmed"
                        f["user_edited"] = True
                        f["explanation"] = f"Clarified by client and accepted by {actor_name}: {ans_preview}"
                        f["last_updated_by"] = actor_name
                        f["last_updated_at"] = now_iso

        confirmed_c = len([f for f in analysis.get("findings", []) if f.get("status") == "confirmed"])
        unclear_c = len([f for f in analysis.get("findings", []) if f.get("status") == "unclear"])
        missing_c = len([f for f in analysis.get("findings", []) if f.get("status") == "missing"])
        analysis["counts"] = {
            "confirmed": confirmed_c,
            "unclear": unclear_c,
            "missing": missing_c,
            "total_findings": len(analysis.get("findings", [])),
        }

        conn.execute(
            f"UPDATE {table_proj} SET analysis_json = ?, confirmed_count = ?, unclear_count = ?, missing_count = ?, updated_at = ? WHERE id = ? AND {owner_col} = ?",
            (json.dumps(analysis), confirmed_c, unclear_c, missing_c, now_iso, project_id, owner_id),
        )
        conn.execute(
            "UPDATE client_submissions SET review_status = 'reviewed' WHERE project_id = ? AND submission_kind = 'questionnaire'",
            (project_id,),
        )
        _append_audit_log(
            conn,
            project_id=project_id,
            owner_type=owner_type,
            owner_id=owner_id,
            actor_type="freelancer",
            actor_name=actor_name,
            event_type="client_answer_reviewed",
            summary=event_summary,
            details={"question_id": payload.question_id, "decision": payload.decision},
        )

    return get_collaboration_state(db_path, project_id=project_id, owner_type=owner_type, owner_id=owner_id)


def apply_freelancer_feedback_decision(
    db_path: str,
    *,
    project_id: str,
    owner_type: Literal["user", "guest"],
    owner_id: str,
    actor_name: str,
    payload: FreelancerFeedbackDecisionRequest,
) -> CollaborationStateResponse:
    """Freelancer resolves a client's requirement-level review or suggested change."""
    now_iso = _iso(_utc_now())
    table_proj = "projects" if owner_type == "user" else "guest_projects"
    owner_col = "user_id" if owner_type == "user" else "guest_key_hash"

    with get_connection(db_path) as conn:
        row = _fetch_project_row(conn, owner_type, owner_id, project_id)
        analysis = json.loads(row["analysis_json"]) if row["analysis_json"] else None
        if not analysis:
            raise AuthServiceError("Project has no active analysis.", 400)

        target_f = next((f for f in analysis.get("findings", []) if f.get("id") == payload.finding_id), None)
        if target_f is None:
            raise AuthServiceError("Requirement finding not found.", 404)

        comments = json.loads(row["comments_json"] or "{}")

        if payload.decision == "accept_change":
            if payload.updated_title and payload.updated_title.strip():
                target_f["title"] = payload.updated_title.strip()
            if payload.updated_explanation and payload.updated_explanation.strip():
                target_f["explanation"] = payload.updated_explanation.strip()
            elif target_f.get("suggested_change_text"):
                target_f["explanation"] = f"Updated per client suggestion: {target_f['suggested_change_text']}"
            if payload.updated_status:
                target_f["status"] = payload.updated_status
            target_f["user_edited"] = True
            target_f["collaboration_status"] = "approved"
            summary = f"{actor_name} accepted suggested change on '{target_f['title']}'"
        elif payload.decision == "reject_feedback":
            target_f["collaboration_status"] = "pending_review"
            summary = f"{actor_name} declined client feedback on '{target_f['title']}'"
        elif payload.decision == "mark_approved":
            target_f["collaboration_status"] = "approved"
            summary = f"{actor_name} marked '{target_f['title']}' as Approved"
        else:
            target_f["collaboration_status"] = "pending_review"
            summary = f"{actor_name} reset collaboration review status on '{target_f['title']}'"

        target_f["last_updated_by"] = actor_name
        target_f["last_updated_at"] = now_iso

        if payload.freelancer_note.strip():
            comments.setdefault(payload.finding_id, []).append(
                {
                    "id": f"cmt-{uuid.uuid4().hex[:8]}",
                    "author": actor_name,
                    "text": payload.freelancer_note.strip(),
                    "createdAt": now_iso,
                }
            )

        confirmed_c = len([f for f in analysis.get("findings", []) if f.get("status") == "confirmed"])
        unclear_c = len([f for f in analysis.get("findings", []) if f.get("status") == "unclear"])
        missing_c = len([f for f in analysis.get("findings", []) if f.get("status") == "missing"])
        analysis["counts"] = {
            "confirmed": confirmed_c,
            "unclear": unclear_c,
            "missing": missing_c,
            "total_findings": len(analysis.get("findings", [])),
        }

        conn.execute(
            f"UPDATE {table_proj} SET analysis_json = ?, comments_json = ?, confirmed_count = ?, unclear_count = ?, missing_count = ?, updated_at = ? WHERE id = ? AND {owner_col} = ?",
            (json.dumps(analysis), json.dumps(comments), confirmed_c, unclear_c, missing_c, now_iso, project_id, owner_id),
        )
        conn.execute(
            "UPDATE client_submissions SET review_status = 'reviewed' WHERE project_id = ? AND submission_kind = 'brief_review'",
            (project_id,),
        )
        _append_audit_log(
            conn,
            project_id=project_id,
            owner_type=owner_type,
            owner_id=owner_id,
            actor_type="freelancer",
            actor_name=actor_name,
            event_type="freelancer_feedback_resolved",
            summary=summary,
            details={"finding_id": payload.finding_id, "decision": payload.decision},
        )

    return get_collaboration_state(db_path, project_id=project_id, owner_type=owner_type, owner_id=owner_id)
