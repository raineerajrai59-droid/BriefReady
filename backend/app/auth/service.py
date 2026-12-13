from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
import json
import smtplib
import sqlite3
from typing import List, Optional, Tuple
import uuid

from app.auth.security import (
    generate_opaque_token,
    hash_password,
    hash_token,
    normalize_email,
    validate_email_format,
    validate_password_strength,
    verify_password,
)
from app.config.settings import Settings
from app.db.database import get_connection
from app.schemas.auth import (
    AuthSessionResponse,
    ForgotPasswordResponse,
    ProjectRecordResponse,
    ProjectSaveRequest,
    ProjectVersionResponse,
    UserProfile,
    WorkspaceResponse,
)


class AuthServiceError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: datetime) -> str:
    return dt.isoformat()


def _row_to_user(row: sqlite3.Row) -> UserProfile:
    return UserProfile(
        id=row["id"],
        full_name=row["full_name"],
        email=row["email"],
        created_at=row["created_at"],
    )


def _list_workspaces_conn(conn: sqlite3.Connection, user_id: str) -> List[WorkspaceResponse]:
    rows = conn.execute(
        """
        SELECT w.id, w.name, w.description, w.created_at, w.updated_at,
               COUNT(p.id) AS project_count
        FROM workspaces w
        LEFT JOIN projects p ON p.workspace_id = w.id
        WHERE w.user_id = ?
        GROUP BY w.id
        ORDER BY w.created_at ASC
        """,
        (user_id,),
    ).fetchall()
    return [
        WorkspaceResponse(
            id=r["id"],
            name=r["name"],
            description=r["description"],
            project_count=int(r["project_count"] or 0),
            created_at=r["created_at"],
            updated_at=r["updated_at"],
        )
        for r in rows
    ]


def _create_session_conn(
    conn: sqlite3.Connection,
    user_id: str,
    remember_me: bool,
    settings: Settings,
) -> Tuple[str, str]:
    now = _utc_now()
    delta = (
        timedelta(days=settings.auth_remember_days)
        if remember_me
        else timedelta(hours=settings.auth_session_hours)
    )
    expires_at = _iso(now + delta)
    raw_token = generate_opaque_token()
    conn.execute(
        """
        INSERT INTO sessions (token_hash, user_id, remember_me, expires_at, created_at)
        VALUES (?, ?, ?, ?, ?)
        """,
        (hash_token(raw_token), user_id, 1 if remember_me else 0, expires_at, _iso(now)),
    )
    return raw_token, expires_at


def register_user(
    db_path: str,
    settings: Settings,
    *,
    full_name: str,
    email: str,
    password: str,
    confirm_password: str,
    accept_terms: bool,
) -> AuthSessionResponse:
    clean_name = (full_name or "").strip()
    clean_email = normalize_email(email)

    if len(clean_name) < 2:
        raise AuthServiceError("Please enter your full name (at least 2 characters).", 400)
    if not validate_email_format(clean_email):
        raise AuthServiceError("Please enter a valid email address.", 400)
    if not accept_terms:
        raise AuthServiceError("You must accept the terms and privacy notice to create an account.", 400)
    if password != confirm_password:
        raise AuthServiceError("Passwords do not match.", 400)
    pw_err = validate_password_strength(password)
    if pw_err:
        raise AuthServiceError(pw_err, 400)

    now_iso = _iso(_utc_now())
    user_id = f"usr-{uuid.uuid4().hex[:12]}"
    ws_id = f"ws-{uuid.uuid4().hex[:10]}"
    pw_hash = hash_password(password)

    with get_connection(db_path) as conn:
        existing = conn.execute(
            "SELECT id FROM users WHERE email = ?", (clean_email,)
        ).fetchone()
        if existing is not None:
            raise AuthServiceError("An account with this email already exists.", 409)

        conn.execute(
            """
            INSERT INTO users (id, full_name, email, password_hash, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (user_id, clean_name, clean_email, pw_hash, now_iso, now_iso),
        )
        conn.execute(
            """
            INSERT INTO workspaces (id, user_id, name, description, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                ws_id,
                user_id,
                "Personal Workspace",
                "Default cloud workspace for verified project briefs and traceability.",
                now_iso,
                now_iso,
            ),
        )
        token, expires_at = _create_session_conn(conn, user_id, remember_me=True, settings=settings)
        workspaces = _list_workspaces_conn(conn, user_id)
        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

    return AuthSessionResponse(
        access_token=token,
        expires_at=expires_at,
        remember_me=True,
        user=_row_to_user(user_row),
        workspaces=workspaces,
    )


def login_user(
    db_path: str,
    settings: Settings,
    *,
    email: str,
    password: str,
    remember_me: bool,
) -> AuthSessionResponse:
    clean_email = normalize_email(email)
    with get_connection(db_path) as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (clean_email,)).fetchone()
        if row is None or not verify_password(password, row["password_hash"]):
            raise AuthServiceError("Invalid email or password.", 401)

        token, expires_at = _create_session_conn(conn, row["id"], remember_me=remember_me, settings=settings)
        workspaces = _list_workspaces_conn(conn, row["id"])

    return AuthSessionResponse(
        access_token=token,
        expires_at=expires_at,
        remember_me=remember_me,
        user=_row_to_user(row),
        workspaces=workspaces,
    )


def authenticate_token(db_path: str, raw_token: str) -> Tuple[UserProfile, List[WorkspaceResponse]]:
    token_hash = hash_token(raw_token)
    now_iso = _iso(_utc_now())
    with get_connection(db_path) as conn:
        sess = conn.execute(
            """
            SELECT s.user_id, s.expires_at, s.revoked_at, u.*
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ?
            """,
            (token_hash,),
        ).fetchone()
        if sess is None or sess["revoked_at"] is not None:
            raise AuthServiceError("Session is invalid or signed out.", 401)
        if sess["expires_at"] <= now_iso:
            raise AuthServiceError("Session has expired. Please sign in again.", 401)
        workspaces = _list_workspaces_conn(conn, sess["user_id"])
        return _row_to_user(sess), workspaces


def logout_token(db_path: str, raw_token: str) -> None:
    now_iso = _iso(_utc_now())
    with get_connection(db_path) as conn:
        conn.execute(
            "UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL",
            (now_iso, hash_token(raw_token)),
        )


def request_password_reset(
    db_path: str,
    settings: Settings,
    *,
    email: str,
) -> ForgotPasswordResponse:
    clean_email = normalize_email(email)
    if not validate_email_format(clean_email):
        raise AuthServiceError("Please enter a valid email address.", 400)

    smtp_configured = settings.is_smtp_configured
    email_sent = False
    raw_reset_token: Optional[str] = None

    with get_connection(db_path) as conn:
        user_row = conn.execute("SELECT id, email, full_name FROM users WHERE email = ?", (clean_email,)).fetchone()
        if user_row is not None:
            now = _utc_now()
            raw_reset_token = generate_opaque_token()
            conn.execute(
                """
                INSERT INTO password_resets (id, user_id, token_hash, expires_at, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    f"rst-{uuid.uuid4().hex[:12]}",
                    user_row["id"],
                    hash_token(raw_reset_token),
                    _iso(now + timedelta(minutes=20)),
                    _iso(now),
                ),
            )

    if user_row is not None and raw_reset_token and smtp_configured:
        reset_link = f"{settings.frontend_base_url.rstrip('/')}/?reset_token={raw_reset_token}"
        msg = EmailMessage()
        msg["Subject"] = "BriefReady Password Reset Instructions"
        msg["From"] = settings.smtp_from_email
        msg["To"] = clean_email
        msg.set_content(
            f"Hello {user_row['full_name']},\n\n"
            f"Use this link within 20 minutes to reset your BriefReady password:\n{reset_link}\n\n"
            "If you did not request a password reset, you can safely ignore this message."
        )
        try:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
                smtp.starttls()
                if settings.smtp_user and settings.smtp_password:
                    smtp.login(settings.smtp_user, settings.smtp_password)
                smtp.send_message(msg)
            email_sent = True
        except OSError:
            email_sent = False

    if not smtp_configured:
        return ForgotPasswordResponse(
            smtp_configured=False,
            email_sent=False,
            message=(
                "Outbound password-reset email is not configured on this server (SMTP_HOST not set). "
                "If you are already signed in, you can change your password in Settings; otherwise "
                "ask your administrator to configure SMTP or reset credentials."
            ),
        )

    return ForgotPasswordResponse(
        smtp_configured=True,
        email_sent=email_sent,
        message="If an account matches that email, password reset instructions have been sent.",
    )


def reset_password_with_token(
    db_path: str,
    *,
    token: str,
    new_password: str,
    confirm_password: str,
) -> None:
    if new_password != confirm_password:
        raise AuthServiceError("Passwords do not match.", 400)
    pw_err = validate_password_strength(new_password)
    if pw_err:
        raise AuthServiceError(pw_err, 400)

    now_iso = _iso(_utc_now())
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM password_resets WHERE token_hash = ? AND used_at IS NULL",
            (hash_token(token),),
        ).fetchone()
        if row is None or row["expires_at"] <= now_iso:
            raise AuthServiceError("Password reset token is invalid or expired.", 400)

        conn.execute(
            "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
            (hash_password(new_password), now_iso, row["user_id"]),
        )
        conn.execute(
            "UPDATE password_resets SET used_at = ? WHERE id = ?",
            (now_iso, row["id"]),
        )
        conn.execute(
            "UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL",
            (now_iso, row["user_id"]),
        )


def change_user_password(
    db_path: str,
    *,
    user_id: str,
    current_password: str,
    new_password: str,
    confirm_password: str,
) -> None:
    if new_password != confirm_password:
        raise AuthServiceError("New passwords do not match.", 400)
    pw_err = validate_password_strength(new_password)
    if pw_err:
        raise AuthServiceError(pw_err, 400)

    now_iso = _iso(_utc_now())
    with get_connection(db_path) as conn:
        row = conn.execute("SELECT password_hash FROM users WHERE id = ?", (user_id,)).fetchone()
        if row is None or not verify_password(current_password, row["password_hash"]):
            raise AuthServiceError("Current password is incorrect.", 401)
        conn.execute(
            "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
            (hash_password(new_password), now_iso, user_id),
        )


# --- Workspaces & Projects ---

def list_user_workspaces(db_path: str, user_id: str) -> List[WorkspaceResponse]:
    with get_connection(db_path) as conn:
        return _list_workspaces_conn(conn, user_id)


def create_user_workspace(db_path: str, user_id: str, name: str, description: str) -> WorkspaceResponse:
    clean_name = name.strip()
    if len(clean_name) < 2:
        raise AuthServiceError("Workspace name must be at least 2 characters.", 400)
    now_iso = _iso(_utc_now())
    ws_id = f"ws-{uuid.uuid4().hex[:10]}"
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO workspaces (id, user_id, name, description, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (ws_id, user_id, clean_name, description.strip(), now_iso, now_iso),
        )
        return WorkspaceResponse(
            id=ws_id,
            name=clean_name,
            description=description.strip(),
            project_count=0,
            created_at=now_iso,
            updated_at=now_iso,
        )


def update_user_workspace(
    db_path: str, user_id: str, workspace_id: str, name: str, description: str
) -> WorkspaceResponse:
    clean_name = name.strip()
    now_iso = _iso(_utc_now())
    with get_connection(db_path) as conn:
        existing = conn.execute(
            "SELECT * FROM workspaces WHERE id = ? AND user_id = ?",
            (workspace_id, user_id),
        ).fetchone()
        if existing is None:
            raise AuthServiceError("Workspace not found.", 404)
        conn.execute(
            "UPDATE workspaces SET name = ?, description = ?, updated_at = ? WHERE id = ? AND user_id = ?",
            (clean_name, description.strip(), now_iso, workspace_id, user_id),
        )
        all_ws = _list_workspaces_conn(conn, user_id)
        for w in all_ws:
            if w.id == workspace_id:
                return w
        raise AuthServiceError("Workspace not found.", 404)


def _row_to_project(row: sqlite3.Row) -> ProjectRecordResponse:
    return ProjectRecordResponse(
        id=row["id"],
        workspace_id=row["workspace_id"],
        name=row["name"],
        project_description=row["project_description"],
        request_text=row["request_text"],
        project_type_hint=row["project_type_hint"],
        archetype_id=row["archetype_id"],
        archetype_label=row["archetype_label"],
        selected_feature_ids=json.loads(row["selected_feature_ids_json"] or "[]"),
        custom_features=json.loads(row["custom_features_json"] or "[]"),
        day_rate_usd=int(row["day_rate_usd"] or 350),
        completeness_percent=int(row["completeness_percent"] or 0),
        readiness_score=int(row["readiness_score"] or 0),
        confirmed_count=int(row["confirmed_count"] or 0),
        unclear_count=int(row["unclear_count"] or 0),
        missing_count=int(row["missing_count"] or 0),
        analysis=json.loads(row["analysis_json"]) if row["analysis_json"] else None,
        comments=json.loads(row["comments_json"] or "{}"),
        documents=json.loads(row["documents_json"] or "[]"),
        version=int(row["version"] or 1),
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


def _resolve_workspace_for_user(conn: sqlite3.Connection, user_id: str, requested_ws_id: Optional[str]) -> str:
    if requested_ws_id:
        found = conn.execute(
            "SELECT id FROM workspaces WHERE id = ? AND user_id = ?",
            (requested_ws_id, user_id),
        ).fetchone()
        if found is None:
            raise AuthServiceError("Target workspace not found.", 404)
        return str(found["id"])

    default_ws = conn.execute(
        "SELECT id FROM workspaces WHERE user_id = ? ORDER BY created_at ASC LIMIT 1",
        (user_id,),
    ).fetchone()
    if default_ws is not None:
        return str(default_ws["id"])

    now_iso = _iso(_utc_now())
    ws_id = f"ws-{uuid.uuid4().hex[:10]}"
    conn.execute(
        """
        INSERT INTO workspaces (id, user_id, name, description, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (ws_id, user_id, "Personal Workspace", "Default cloud workspace.", now_iso, now_iso),
    )
    return ws_id


def list_user_projects(
    db_path: str, user_id: str, workspace_id: Optional[str] = None
) -> List[ProjectRecordResponse]:
    with get_connection(db_path) as conn:
        if workspace_id:
            rows = conn.execute(
                "SELECT * FROM projects WHERE user_id = ? AND workspace_id = ? ORDER BY updated_at DESC",
                (user_id, workspace_id),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC",
                (user_id,),
            ).fetchall()
        return [_row_to_project(r) for r in rows]


def save_user_project(db_path: str, user_id: str, payload: ProjectSaveRequest) -> ProjectRecordResponse:
    now_iso = _iso(_utc_now())
    with get_connection(db_path) as conn:
        ws_id = _resolve_workspace_for_user(conn, user_id, payload.workspace_id)
        existing = None
        if payload.id:
            existing = conn.execute(
                "SELECT * FROM projects WHERE id = ? AND user_id = ?",
                (payload.id, user_id),
            ).fetchone()

        if existing is not None:
            proj_id = str(existing["id"])
            next_version = int(existing["version"]) + 1
            conn.execute(
                """
                UPDATE projects
                SET workspace_id = ?, name = ?, project_description = ?, request_text = ?,
                    project_type_hint = ?, archetype_id = ?, archetype_label = ?,
                    selected_feature_ids_json = ?, custom_features_json = ?,
                    day_rate_usd = ?, completeness_percent = ?, readiness_score = ?,
                    confirmed_count = ?, unclear_count = ?, missing_count = ?,
                    analysis_json = ?, comments_json = ?, documents_json = ?,
                    version = ?, updated_at = ?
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
                    json.dumps(payload.custom_features),
                    payload.day_rate_usd,
                    payload.completeness_percent,
                    payload.readiness_score,
                    payload.confirmed_count,
                    payload.unclear_count,
                    payload.missing_count,
                    json.dumps(payload.analysis) if payload.analysis else None,
                    json.dumps(payload.comments),
                    json.dumps(payload.documents),
                    next_version,
                    now_iso,
                    proj_id,
                    user_id,
                ),
            )
        else:
            proj_id = f"proj-{uuid.uuid4().hex[:12]}"
            next_version = 1
            conn.execute(
                """
                INSERT INTO projects (
                    id, workspace_id, user_id, name, project_description, request_text,
                    project_type_hint, archetype_id, archetype_label, selected_feature_ids_json,
                    custom_features_json, day_rate_usd, completeness_percent, readiness_score,
                    confirmed_count, unclear_count, missing_count, analysis_json,
                    comments_json, documents_json, version, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    proj_id,
                    ws_id,
                    user_id,
                    payload.name.strip(),
                    payload.project_description,
                    payload.request_text,
                    payload.project_type_hint,
                    payload.archetype_id,
                    payload.archetype_label,
                    json.dumps(payload.selected_feature_ids),
                    json.dumps(payload.custom_features),
                    payload.day_rate_usd,
                    payload.completeness_percent,
                    payload.readiness_score,
                    payload.confirmed_count,
                    payload.unclear_count,
                    payload.missing_count,
                    json.dumps(payload.analysis) if payload.analysis else None,
                    json.dumps(payload.comments),
                    json.dumps(payload.documents),
                    next_version,
                    now_iso,
                    now_iso,
                ),
            )

        snapshot = payload.model_dump()
        snapshot["id"] = proj_id
        snapshot["version"] = next_version
        conn.execute(
            """
            INSERT INTO project_versions (id, project_id, user_id, version_number, label, summary, snapshot_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                f"ver-{uuid.uuid4().hex[:12]}",
                proj_id,
                user_id,
                next_version,
                payload.version_label or f"v{next_version}.0",
                f"{payload.confirmed_count} confirmed · {payload.unclear_count} unclear · {payload.missing_count} missing",
                json.dumps(snapshot),
                now_iso,
            ),
        )
        saved_row = conn.execute("SELECT * FROM projects WHERE id = ?", (proj_id,)).fetchone()
        return _row_to_project(saved_row)


def get_user_project(db_path: str, user_id: str, project_id: str) -> ProjectRecordResponse:
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM projects WHERE id = ? AND user_id = ?",
            (project_id, user_id),
        ).fetchone()
        if row is None:
            raise AuthServiceError("Project not found.", 404)
        return _row_to_project(row)


def delete_user_project(db_path: str, user_id: str, project_id: str) -> None:
    with get_connection(db_path) as conn:
        cur = conn.execute(
            "DELETE FROM projects WHERE id = ? AND user_id = ?",
            (project_id, user_id),
        )
        if cur.rowcount == 0:
            raise AuthServiceError("Project not found.", 404)


def list_project_versions(
    db_path: str, user_id: str, project_id: str
) -> List[ProjectVersionResponse]:
    with get_connection(db_path) as conn:
        owner = conn.execute(
            "SELECT id FROM projects WHERE id = ? AND user_id = ?",
            (project_id, user_id),
        ).fetchone()
        if owner is None:
            raise AuthServiceError("Project not found.", 404)
        rows = conn.execute(
            "SELECT * FROM project_versions WHERE project_id = ? AND user_id = ? ORDER BY version_number DESC LIMIT 25",
            (project_id, user_id),
        ).fetchall()
        return [
            ProjectVersionResponse(
                id=r["id"],
                project_id=r["project_id"],
                version_number=int(r["version_number"]),
                label=r["label"],
                summary=r["summary"],
                snapshot=json.loads(r["snapshot_json"] or "{}"),
                created_at=r["created_at"],
            )
            for r in rows
        ]
