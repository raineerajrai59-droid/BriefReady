from contextlib import contextmanager
from pathlib import Path
import sqlite3
import tempfile
from typing import Iterator

_SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    remember_me INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    revoked_at TEXT,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);

CREATE TABLE IF NOT EXISTS password_resets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_workspaces_user_id ON workspaces (user_id);

CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    project_description TEXT NOT NULL DEFAULT '',
    request_text TEXT NOT NULL DEFAULT '',
    project_type_hint TEXT NOT NULL DEFAULT 'auto',
    archetype_id TEXT NOT NULL DEFAULT 'general_software',
    archetype_label TEXT NOT NULL DEFAULT 'General Software',
    selected_feature_ids_json TEXT NOT NULL DEFAULT '[]',
    custom_features_json TEXT NOT NULL DEFAULT '[]',
    day_rate_usd INTEGER NOT NULL DEFAULT 350,
    completeness_percent INTEGER NOT NULL DEFAULT 0,
    readiness_score INTEGER NOT NULL DEFAULT 0,
    confirmed_count INTEGER NOT NULL DEFAULT 0,
    unclear_count INTEGER NOT NULL DEFAULT 0,
    missing_count INTEGER NOT NULL DEFAULT 0,
    analysis_json TEXT,
    comments_json TEXT NOT NULL DEFAULT '{}',
    documents_json TEXT NOT NULL DEFAULT '[]',
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_projects_workspace ON projects (workspace_id);
CREATE INDEX IF NOT EXISTS idx_projects_user ON projects (user_id);
CREATE INDEX IF NOT EXISTS idx_projects_user_ws_updated ON projects (user_id, workspace_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS project_versions (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    version_number INTEGER NOT NULL,
    label TEXT NOT NULL DEFAULT '',
    summary TEXT NOT NULL DEFAULT '',
    snapshot_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_versions_project ON project_versions (project_id);

CREATE TABLE IF NOT EXISTS guest_projects (
    id TEXT PRIMARY KEY,
    guest_key_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    project_description TEXT NOT NULL DEFAULT '',
    request_text TEXT NOT NULL DEFAULT '',
    project_type_hint TEXT NOT NULL DEFAULT 'auto',
    archetype_id TEXT NOT NULL DEFAULT 'general_software',
    archetype_label TEXT NOT NULL DEFAULT 'General Software',
    selected_feature_ids_json TEXT NOT NULL DEFAULT '[]',
    custom_features_json TEXT NOT NULL DEFAULT '[]',
    day_rate_usd INTEGER NOT NULL DEFAULT 350,
    completeness_percent INTEGER NOT NULL DEFAULT 0,
    readiness_score INTEGER NOT NULL DEFAULT 0,
    confirmed_count INTEGER NOT NULL DEFAULT 0,
    unclear_count INTEGER NOT NULL DEFAULT 0,
    missing_count INTEGER NOT NULL DEFAULT 0,
    analysis_json TEXT,
    comments_json TEXT NOT NULL DEFAULT '{}',
    documents_json TEXT NOT NULL DEFAULT '[]',
    collaboration_json TEXT NOT NULL DEFAULT '{}',
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_guest_projects_owner ON guest_projects (guest_key_hash);
CREATE INDEX IF NOT EXISTS idx_guest_projects_owner_updated ON guest_projects (guest_key_hash, updated_at DESC);

CREATE TABLE IF NOT EXISTS guest_project_versions (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    guest_key_hash TEXT NOT NULL,
    version_number INTEGER NOT NULL,
    label TEXT NOT NULL DEFAULT '',
    summary TEXT NOT NULL DEFAULT '',
    snapshot_json TEXT NOT NULL,
    created_by TEXT NOT NULL DEFAULT 'Guest Freelancer',
    author_type TEXT NOT NULL DEFAULT 'freelancer',
    is_published INTEGER NOT NULL DEFAULT 0,
    approval_snapshot_json TEXT NOT NULL DEFAULT '{}',
    client_feedback_summary TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES guest_projects (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_guest_versions_project ON guest_project_versions (project_id);

CREATE TABLE IF NOT EXISTS share_links (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    owner_type TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    token_hash TEXT UNIQUE NOT NULL,
    share_token_preview TEXT NOT NULL DEFAULT '',
    share_kind TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    visibility_config_json TEXT NOT NULL DEFAULT '{}',
    published_version_id TEXT NOT NULL DEFAULT '',
    published_version_number INTEGER NOT NULL DEFAULT 1,
    expires_at TEXT,
    revoked_at TEXT,
    last_client_access_at TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_share_links_project ON share_links (project_id);
CREATE INDEX IF NOT EXISTS idx_share_links_token_hash ON share_links (token_hash);

CREATE TABLE IF NOT EXISTS client_submissions (
    id TEXT PRIMARY KEY,
    share_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    version_number INTEGER NOT NULL DEFAULT 1,
    submission_kind TEXT NOT NULL,
    client_name TEXT NOT NULL DEFAULT 'Client',
    client_email TEXT NOT NULL DEFAULT '',
    payload_json TEXT NOT NULL DEFAULT '{}',
    review_status TEXT NOT NULL DEFAULT 'pending_freelancer_review',
    idempotency_key TEXT NOT NULL DEFAULT '',
    submitted_at TEXT NOT NULL,
    FOREIGN KEY (share_id) REFERENCES share_links (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_submissions_project ON client_submissions (project_id);
CREATE INDEX IF NOT EXISTS idx_submissions_share ON client_submissions (share_id);
CREATE INDEX IF NOT EXISTS idx_submissions_share_kind ON client_submissions (share_id, submission_kind, version_number);

CREATE TABLE IF NOT EXISTS collaboration_audit_logs (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    owner_type TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    actor_type TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    event_type TEXT NOT NULL,
    summary TEXT NOT NULL,
    details_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_collab_audit_project ON collaboration_audit_logs (project_id, created_at);
"""


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, column_def: str) -> None:
    cols = {row[1] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {column_def}")


def resolve_writable_db_path(configured_path: str) -> str:
    """Resolve database file location, ensuring parent directory is writable on Render/local hosts."""
    if configured_path == ":memory:":
        return configured_path
    target = Path(configured_path)
    try:
        target.parent.mkdir(parents=True, exist_ok=True)
        probe = target.parent / ".write_probe"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink(missing_ok=True)
        return str(target)
    except OSError:
        fallback = Path(tempfile.gettempdir()) / "briefready.db"
        fallback.parent.mkdir(parents=True, exist_ok=True)
        return str(fallback)


def init_db(db_path: str) -> str:
    """Create SQLite schema if not present, apply non-destructive migrations, configure WAL mode, and return resolved path."""
    resolved = resolve_writable_db_path(db_path)
    conn = sqlite3.connect(resolved, timeout=15.0, check_same_thread=False)
    try:
        if resolved != ":memory:":
            try:
                conn.execute("PRAGMA journal_mode = WAL;")
                conn.execute("PRAGMA synchronous = NORMAL;")
                conn.execute("PRAGMA temp_store = MEMORY;")
                conn.execute("PRAGMA cache_size = -16000;")
            except sqlite3.DatabaseError:
                pass
        conn.execute("PRAGMA busy_timeout = 5000;")
        conn.executescript(_SCHEMA_SQL)
        # Non-destructive additive migrations for existing Round 2 databases
        _ensure_column(conn, "projects", "collaboration_json", "TEXT NOT NULL DEFAULT '{}'")
        _ensure_column(conn, "project_versions", "created_by", "TEXT NOT NULL DEFAULT 'Freelancer'")
        _ensure_column(conn, "project_versions", "author_type", "TEXT NOT NULL DEFAULT 'freelancer'")
        _ensure_column(conn, "project_versions", "is_published", "INTEGER NOT NULL DEFAULT 0")
        _ensure_column(conn, "project_versions", "approval_snapshot_json", "TEXT NOT NULL DEFAULT '{}'")
        _ensure_column(conn, "project_versions", "client_feedback_summary", "TEXT NOT NULL DEFAULT ''")
        conn.commit()
    finally:
        conn.close()
    return resolved


@contextmanager
def get_connection(db_path: str) -> Iterator[sqlite3.Connection]:
    """Yield a per-request SQLite connection with WAL-compatible timeouts, row dictionary access, and FK enforcement."""
    conn = sqlite3.connect(db_path, timeout=15.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout = 5000;")
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
