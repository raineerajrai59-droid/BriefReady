import {
  AnalyzeResponse,
  AuthSessionResponse,
  ClarificationQuestion,
  CollaborationStateResponse,
  CollabVersionRecord,
  CreateShareLinkResponse,
  CustomFeatureItem,
  DeliverableItem,
  FeatureCatalogResponse,
  FeatureRecommendResponse,
  FinalBriefResponse,
  FindingItem,
  ForgotPasswordResponse,
  GenerateQuestionsResponse,
  HealthResponse,
  ProjectBrief,
  ProjectTypeHint,
  ProjectVersionRecord,
  PublicSharePortalResponse,
  RequirementComment,
  RequirementReportResponse,
  SavedProjectRecord,
  ScopeCompareResponse,
  ShareKind,
  ShareLinkSummary,
  ShareVisibilityConfig,
  UserProfile,
  WorkspaceRecord,
} from '../types/analysis';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const CATALOG_CACHE_KEY = 'briefready_catalog_swr_v1';
const CATALOG_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RETRYABLE_STATUSES = new Set([408, 502, 503, 504]);
const inflightRequests = new Map<string, Promise<unknown>>();

export class ApiClientError extends Error {
  status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
  }
}

async function parseErrorDetail(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === 'string') {
      return data.detail;
    }
  } catch {
    // ignore JSON parse issues on non-JSON error responses
  }
  return `Request failed with status ${response.status}.`;
}

function authHeaders(token: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface ResilientFetchOptions {
  timeoutMs: number;
  retries?: number;
  backoffMs?: number[];
  dedupKey?: string;
}

async function fetchJsonResilient<T>(
  url: string,
  init: RequestInit | undefined,
  opts: ResilientFetchOptions,
): Promise<T> {
  const exec = async (): Promise<T> => {
    const maxRetries = opts.retries ?? 0;
    const backoff = opts.backoffMs ?? [700, 1800];
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), opts.timeoutMs);
      try {
        const res = await fetch(url, { ...init, signal: controller.signal });
        if (!res.ok) {
          const msg = await parseErrorDetail(res);
          const apiErr = new ApiClientError(msg, res.status);
          if (RETRYABLE_STATUSES.has(res.status) && attempt < maxRetries) {
            lastError = apiErr;
          } else {
            throw apiErr;
          }
        } else {
          return (await res.json()) as T;
        }
      } catch (err) {
        if (err instanceof ApiClientError && !RETRYABLE_STATUSES.has(err.status)) {
          throw err;
        }
        lastError = err;
        if (attempt >= maxRetries) {
          if (err instanceof ApiClientError) throw err;
          if (err instanceof DOMException && err.name === 'AbortError') {
            throw new ApiClientError('Request timed out while waiting for the API server.', 408);
          }
          throw new ApiClientError('Network error while contacting the BriefReady API server.', 0);
        }
      } finally {
        clearTimeout(timeout);
      }

      const baseDelay = backoff[Math.min(attempt, backoff.length - 1)] ?? 1000;
      const jitter = Math.floor(Math.random() * 200);
      await sleep(baseDelay + jitter);
    }

    throw lastError instanceof ApiClientError
      ? lastError
      : new ApiClientError('Backend service is currently unreachable.', 0);
  };

  if (!opts.dedupKey) {
    return exec();
  }
  const existing = inflightRequests.get(opts.dedupKey) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }
  const pending = exec().finally(() => {
    inflightRequests.delete(opts.dedupKey!);
  });
  inflightRequests.set(opts.dedupKey, pending);
  return pending;
}

function assertHealthResponse(data: HealthResponse): HealthResponse {
  if (!data || data.status !== 'ok' || typeof data.app_name !== 'string') {
    throw new ApiClientError('Invalid health check payload returned by API.', 502);
  }
  return data;
}

function assertCatalogResponse(data: FeatureCatalogResponse): FeatureCatalogResponse {
  if (!data || !Array.isArray(data.features) || !Array.isArray(data.archetypes)) {
    throw new ApiClientError('Malformed feature catalog response returned by API.', 502);
  }
  return data;
}

function assertAnalyzeResponse(data: AnalyzeResponse): AnalyzeResponse {
  if (
    !data ||
    !Array.isArray(data.findings) ||
    !data.brief ||
    !Array.isArray(data.brief.sections)
  ) {
    throw new ApiClientError('Malformed analysis response returned by API.', 502);
  }
  return data;
}

export function readCachedCatalogFallback(): FeatureCatalogResponse | null {
  try {
    const raw = window.localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; payload?: FeatureCatalogResponse };
    if (!parsed?.savedAt || Date.now() - parsed.savedAt > CATALOG_CACHE_TTL_MS || !parsed.payload) {
      return null;
    }
    return assertCatalogResponse(parsed.payload);
  } catch {
    return null;
  }
}

function saveCachedCatalog(payload: FeatureCatalogResponse): void {
  try {
    window.localStorage.setItem(
      CATALOG_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), payload }),
    );
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchHealth(): Promise<HealthResponse> {
  const data = await fetchJsonResilient<HealthResponse>(
    `${API_BASE}/api/v1/health`,
    undefined,
    {
      timeoutMs: 15000,
      retries: 2,
      backoffMs: [700, 1800],
      dedupKey: 'GET:/api/v1/health',
    },
  );
  return assertHealthResponse(data);
}

export async function analyzeRequest(
  requestText: string,
  projectTypeHint: ProjectTypeHint,
): Promise<AnalyzeResponse> {
  const data = await fetchJsonResilient<AnalyzeResponse>(
    `${API_BASE}/api/v1/analyze`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        request_text: requestText,
        project_type_hint: projectTypeHint,
      }),
    },
    {
      timeoutMs: 30000,
      retries: 1,
      backoffMs: [800],
    },
  );
  return assertAnalyzeResponse(data);
}

export async function generateFinalBrief(
  analysis: AnalyzeResponse,
): Promise<FinalBriefResponse> {
  return fetchJsonResilient<FinalBriefResponse>(
    `${API_BASE}/api/v1/brief/generate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        request_text: analysis.request_text,
        project_type: analysis.project_type,
        project_type_label: analysis.brief.project_type_label,
        project_type_reason: analysis.project_type_reason,
        domain_context: analysis.domain_context || 'general',
        findings: analysis.findings,
        questions: analysis.questions,
        deliverables: analysis.deliverables,
      }),
    },
    {
      timeoutMs: 15000,
      retries: 1,
      backoffMs: [600],
    },
  );
}

export async function fetchFeatureCatalog(): Promise<FeatureCatalogResponse> {
  const data = await fetchJsonResilient<FeatureCatalogResponse>(
    `${API_BASE}/api/v1/features/catalog`,
    undefined,
    {
      timeoutMs: 20000,
      retries: 2,
      backoffMs: [800, 2000],
      dedupKey: 'GET:/api/v1/features/catalog',
    },
  );
  const valid = assertCatalogResponse(data);
  saveCachedCatalog(valid);
  return valid;
}

export async function fetchFeatureRecommendations(params: {
  archetype_id: string;
  selected_feature_ids: string[];
  custom_features: CustomFeatureItem[];
  dismissed_feature_ids: string[];
  questions: ClarificationQuestion[];
  day_rate_usd: number;
}): Promise<FeatureRecommendResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${API_BASE}/api/v1/features/recommend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new ApiClientError(await parseErrorDetail(res), res.status);
    }
    return (await res.json()) as FeatureRecommendResponse;
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    throw new ApiClientError('Could not update feature recommendations.');
  } finally {
    clearTimeout(timeout);
  }
}

export async function analyzeCustomFeature(
  name: string,
  description: string,
  selected_feature_ids: string[],
): Promise<CustomFeatureItem> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${API_BASE}/api/v1/features/custom-analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description, selected_feature_ids }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new ApiClientError(await parseErrorDetail(res), res.status);
    }
    return (await res.json()) as CustomFeatureItem;
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    throw new ApiClientError('Could not analyze custom feature.');
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateRequirementReport(params: {
  request_text: string;
  project_type_label: string;
  archetype_id: string;
  client_objective: string;
  findings: FindingItem[];
  questions: ClarificationQuestion[];
  selected_feature_ids: string[];
  custom_features: CustomFeatureItem[];
  day_rate_usd: number;
}): Promise<RequirementReportResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${API_BASE}/api/v1/discovery/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new ApiClientError(await parseErrorDetail(res), res.status);
    }
    return (await res.json()) as RequirementReportResponse;
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    throw new ApiClientError('Could not generate the 19-section requirement report.');
  } finally {
    clearTimeout(timeout);
  }
}

export async function exportBriefPdf(
  brief: ProjectBrief,
  questions: ClarificationQuestion[],
  deliverables: DeliverableItem[],
): Promise<Blob> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(`${API_BASE}/api/v1/export/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project_type_label: brief.project_type_label,
        banner: brief.banner,
        sections: brief.sections,
        questions,
        deliverables,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new ApiClientError(await parseErrorDetail(res), res.status);
    }
    return await res.blob();
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    throw new ApiClientError('Could not generate PDF export. Please try again.');
  } finally {
    clearTimeout(timeout);
  }
}

// --- Authentication API ---

export async function registerAccount(params: {
  full_name: string;
  email: string;
  password: string;
  confirm_password: string;
  accept_terms: boolean;
}): Promise<AuthSessionResponse> {
  return fetchJsonResilient<AuthSessionResponse>(
    `${API_BASE}/api/v1/auth/register`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    },
    { timeoutMs: 20000 },
  );
}

export async function loginAccount(params: {
  email: string;
  password: string;
  remember_me: boolean;
}): Promise<AuthSessionResponse> {
  return fetchJsonResilient<AuthSessionResponse>(
    `${API_BASE}/api/v1/auth/login`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    },
    { timeoutMs: 20000 },
  );
}

export async function logoutAccount(token: string): Promise<void> {
  await fetch(`${API_BASE}/api/v1/auth/logout`, {
    method: 'POST',
    headers: authHeaders(token),
  }).catch(() => {});
}

export async function fetchCurrentUser(
  token: string,
): Promise<{ user: UserProfile; workspaces: WorkspaceRecord[] }> {
  return fetchJsonResilient<{ user: UserProfile; workspaces: WorkspaceRecord[] }>(
    `${API_BASE}/api/v1/auth/me`,
    { headers: authHeaders(token) },
    { timeoutMs: 15000, retries: 1, backoffMs: [600] },
  );
}

export async function forgotPassword(email: string): Promise<ForgotPasswordResponse> {
  return fetchJsonResilient<ForgotPasswordResponse>(
    `${API_BASE}/api/v1/auth/forgot-password`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    },
    { timeoutMs: 15000 },
  );
}

export async function changePassword(
  token: string,
  params: { current_password: string; new_password: string; confirm_password: string },
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/auth/change-password`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
}

// --- Cloud Workspaces & Projects API ---

export async function listWorkspaces(token: string): Promise<WorkspaceRecord[]> {
  const res = await fetch(`${API_BASE}/api/v1/workspaces`, {
    headers: authHeaders(token),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as WorkspaceRecord[];
}

export async function createWorkspace(
  token: string,
  name: string,
  description: string,
): Promise<WorkspaceRecord> {
  const res = await fetch(`${API_BASE}/api/v1/workspaces`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ name, description }),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as WorkspaceRecord;
}

function mapCloudProject(raw: Record<string, unknown>): SavedProjectRecord {
  return {
    id: String(raw.id),
    workspaceId: raw.workspace_id ? String(raw.workspace_id) : undefined,
    name: String(raw.name || 'Untitled Project'),
    projectDescription: String(raw.project_description || ''),
    savedAt: String(raw.updated_at || raw.created_at || new Date().toISOString()),
    updatedAt: String(raw.updated_at || raw.created_at || new Date().toISOString()),
    requestText: String(raw.request_text || ''),
    projectTypeHint: (raw.project_type_hint as ProjectTypeHint) || 'auto',
    archetypeId: String(raw.archetype_id || 'general_software'),
    archetypeLabel: String(raw.archetype_label || 'General Software'),
    selectedFeatureIds: (raw.selected_feature_ids as string[]) || [],
    customFeatures: (raw.custom_features as CustomFeatureItem[]) || [],
    dayRateUsd: Number(raw.day_rate_usd || 350),
    completenessPercent: Number(raw.completeness_percent || 0),
    readinessScore: Number(raw.readiness_score || 0),
    confirmedCount: Number(raw.confirmed_count || 0),
    unclearCount: Number(raw.unclear_count || 0),
    missingCount: Number(raw.missing_count || 0),
    analysis: (raw.analysis as AnalyzeResponse | null) ?? null,
    comments: (raw.comments as Record<string, RequirementComment[]>) || {},
    documents: (raw.documents as SavedProjectRecord['documents']) || [],
    version: Number(raw.version || 1),
    sourceMode: 'cloud',
  };
}

function serializeProjectPayload(rec: SavedProjectRecord, versionLabel: string) {
  return {
    id: rec.sourceMode === 'cloud' ? rec.id : undefined,
    workspace_id: rec.workspaceId,
    name: rec.name,
    project_description: rec.projectDescription,
    request_text: rec.requestText,
    project_type_hint: rec.projectTypeHint,
    archetype_id: rec.archetypeId,
    archetype_label: rec.archetypeLabel,
    selected_feature_ids: rec.selectedFeatureIds,
    custom_features: rec.customFeatures,
    day_rate_usd: rec.dayRateUsd,
    completeness_percent: rec.completenessPercent,
    readiness_score: rec.readinessScore ?? rec.completenessPercent,
    confirmed_count: rec.confirmedCount,
    unclear_count: rec.unclearCount,
    missing_count: rec.missingCount,
    analysis: rec.analysis ?? null,
    comments: rec.comments ?? {},
    documents: rec.documents ?? [],
    version_label: versionLabel,
  };
}

export async function listCloudProjects(
  token: string,
  workspaceId?: string,
): Promise<SavedProjectRecord[]> {
  const qs = workspaceId ? `?workspace_id=${encodeURIComponent(workspaceId)}` : '';
  const res = await fetch(`${API_BASE}/api/v1/projects${qs}`, {
    headers: authHeaders(token),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  const rows = (await res.json()) as Array<Record<string, unknown>>;
  return rows.map(mapCloudProject);
}

export async function saveCloudProject(
  token: string,
  record: SavedProjectRecord,
  versionLabel = 'Snapshot saved',
): Promise<SavedProjectRecord> {
  const isUpdate = record.sourceMode === 'cloud' && record.id && !record.id.startsWith('guest-');
  const url = isUpdate ? `${API_BASE}/api/v1/projects/${record.id}` : `${API_BASE}/api/v1/projects`;
  const res = await fetch(url, {
    method: isUpdate ? 'PUT' : 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(serializeProjectPayload(record, versionLabel)),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return mapCloudProject((await res.json()) as Record<string, unknown>);
}

export async function importGuestProjectsToCloud(
  token: string,
  workspaceId: string | undefined,
  guestProjects: SavedProjectRecord[],
): Promise<SavedProjectRecord[]> {
  const res = await fetch(`${API_BASE}/api/v1/projects/import`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({
      workspace_id: workspaceId,
      projects: guestProjects.map((p) => ({
        ...serializeProjectPayload(p, 'Migrated from Guest Session'),
        id: undefined,
        workspace_id: workspaceId,
      })),
    }),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  const rows = (await res.json()) as Array<Record<string, unknown>>;
  return rows.map(mapCloudProject);
}

export async function deleteCloudProject(token: string, projectId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/projects/${projectId}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
}

export async function fetchProjectVersions(
  token: string,
  projectId: string,
): Promise<ProjectVersionRecord[]> {
  const res = await fetch(`${API_BASE}/api/v1/projects/${projectId}/versions`, {
    headers: authHeaders(token),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as ProjectVersionRecord[];
}

// --- Round 3 API Functions: AI Questioner, Guest/Auth Sharing, Approvals, Versioning & Comparison ---

const GUEST_OWNER_KEY_STORAGE = 'briefready_collab_guest_key_v1';

export function getStoredGuestOwnerKey(): string | null {
  try {
    return window.localStorage.getItem(GUEST_OWNER_KEY_STORAGE);
  } catch {
    return null;
  }
}

export function setStoredGuestOwnerKey(key: string): void {
  try {
    window.localStorage.setItem(GUEST_OWNER_KEY_STORAGE, key);
  } catch {
    // ignore storage quota errors
  }
}

export function clearStoredGuestOwnerKey(): void {
  try {
    window.localStorage.removeItem(GUEST_OWNER_KEY_STORAGE);
  } catch {
    // ignore
  }
}

function ownerHeaders(token: string | null): HeadersInit {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else {
    const guestKey = getStoredGuestOwnerKey();
    if (guestKey) {
      headers['X-Guest-Owner-Key'] = guestKey;
    }
  }
  return headers;
}

export async function generateSmartQuestionsApi(payload: {
  request_text: string;
  project_type: string;
  domain_context: string;
  findings: FindingItem[];
  existing_questions: ClarificationQuestion[];
  selected_feature_ids: string[];
}): Promise<GenerateQuestionsResponse> {
  const res = await fetch(`${API_BASE}/api/v1/questions/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as GenerateQuestionsResponse;
}

export async function exportQuestionnairePdfApi(payload: {
  project_name: string;
  questions: ClarificationQuestion[];
  detected_conflicts: string[];
}): Promise<Blob> {
  const res = await fetch(`${API_BASE}/api/v1/questions/export/pdf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return res.blob();
}

export async function ensureCollabProjectApi(
  token: string | null,
  record: SavedProjectRecord,
  collabProjectId?: string | null,
): Promise<CollaborationStateResponse> {
  const body = {
    ...serializeProjectPayload(record, 'Collab Snapshot'),
    project_id: collabProjectId || (record.id && !record.id.startsWith('guest-') ? record.id : null),
  };
  const res = await fetch(`${API_BASE}/api/v1/collab/projects/ensure`, {
    method: 'POST',
    headers: ownerHeaders(token),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  const state = (await res.json()) as CollaborationStateResponse;
  if (state.guest_owner_key) {
    setStoredGuestOwnerKey(state.guest_owner_key);
  }
  return state;
}

export async function fetchCollabStateApi(
  token: string | null,
  projectId: string,
): Promise<CollaborationStateResponse> {
  const res = await fetch(`${API_BASE}/api/v1/collab/projects/${encodeURIComponent(projectId)}/state`, {
    headers: ownerHeaders(token),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as CollaborationStateResponse;
}

export async function publishVersionApi(
  token: string | null,
  projectId: string,
  payload: { label: string; summary: string; is_published?: boolean; actor_name?: string },
): Promise<CollabVersionRecord> {
  const res = await fetch(`${API_BASE}/api/v1/collab/projects/${encodeURIComponent(projectId)}/versions`, {
    method: 'POST',
    headers: ownerHeaders(token),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as CollabVersionRecord;
}

export async function restoreVersionApi(
  token: string | null,
  projectId: string,
  versionId: string,
): Promise<CollaborationStateResponse> {
  const res = await fetch(
    `${API_BASE}/api/v1/collab/projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(versionId)}/restore`,
    {
      method: 'POST',
      headers: ownerHeaders(token),
    },
  );
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as CollaborationStateResponse;
}

export async function createShareLinkApi(
  token: string | null,
  projectId: string,
  payload: {
    share_kind: ShareKind;
    title: string;
    expires_in_hours?: number | null;
    visibility_config: ShareVisibilityConfig;
    revision_summary: string;
  },
): Promise<CreateShareLinkResponse> {
  const res = await fetch(`${API_BASE}/api/v1/collab/projects/${encodeURIComponent(projectId)}/shares`, {
    method: 'POST',
    headers: ownerHeaders(token),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as CreateShareLinkResponse;
}

export async function revokeShareLinkApi(
  token: string | null,
  projectId: string,
  shareId: string,
): Promise<ShareLinkSummary> {
  const res = await fetch(
    `${API_BASE}/api/v1/collab/projects/${encodeURIComponent(projectId)}/shares/${encodeURIComponent(shareId)}/revoke`,
    {
      method: 'POST',
      headers: ownerHeaders(token),
    },
  );
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as ShareLinkSummary;
}

export async function reviewClientQuestionAnswerApi(
  token: string | null,
  projectId: string,
  payload: {
    question_id: string;
    decision: 'accept' | 'edit_and_accept' | 'decline';
    final_selected_options: string[];
    final_custom_answer: string;
    review_note: string;
    promote_related_finding: boolean;
  },
): Promise<CollaborationStateResponse> {
  const res = await fetch(
    `${API_BASE}/api/v1/collab/projects/${encodeURIComponent(projectId)}/questions/review`,
    {
      method: 'POST',
      headers: ownerHeaders(token),
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as CollaborationStateResponse;
}

export async function resolveFreelancerFeedbackApi(
  token: string | null,
  projectId: string,
  payload: {
    finding_id: string;
    decision: 'accept_change' | 'reject_feedback' | 'mark_approved' | 'reset_pending';
    updated_title?: string | null;
    updated_explanation?: string | null;
    updated_status?: 'confirmed' | 'unclear' | 'missing' | null;
    freelancer_note: string;
  },
): Promise<CollaborationStateResponse> {
  const res = await fetch(
    `${API_BASE}/api/v1/collab/projects/${encodeURIComponent(projectId)}/feedback/decision`,
    {
      method: 'POST',
      headers: ownerHeaders(token),
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as CollaborationStateResponse;
}

export async function migrateGuestCollabApi(
  token: string,
  workspaceId?: string,
): Promise<{ migrated_count: number }> {
  const guestKey = getStoredGuestOwnerKey();
  if (!guestKey) {
    return { migrated_count: 0 };
  }
  const qs = workspaceId ? `?workspace_id=${encodeURIComponent(workspaceId)}` : '';
  const res = await fetch(`${API_BASE}/api/v1/collab/migrate-guest${qs}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'X-Guest-Owner-Key': guestKey,
    },
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  clearStoredGuestOwnerKey();
  return (await res.json()) as { migrated_count: number };
}

export async function compareVersionsApi(
  token: string | null,
  projectId: string,
  payload: {
    base_version_id: string;
    target_version_id: string;
    working_snapshot?: Record<string, unknown> | null;
  },
): Promise<ScopeCompareResponse> {
  const res = await fetch(`${API_BASE}/api/v1/collab/projects/${encodeURIComponent(projectId)}/compare`, {
    method: 'POST',
    headers: ownerHeaders(token),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as ScopeCompareResponse;
}

export async function exportScopeComparisonPdfApi(report: ScopeCompareResponse): Promise<Blob> {
  const res = await fetch(`${API_BASE}/api/v1/scope/compare/pdf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(report),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return res.blob();
}

// --- Public Zero-Registration Client Portal Endpoints ---

export async function fetchPublicSharePortalApi(rawToken: string): Promise<PublicSharePortalResponse> {
  return fetchJsonResilient<PublicSharePortalResponse>(
    `${API_BASE}/api/v1/public/shares/${encodeURIComponent(rawToken)}`,
    undefined,
    {
      timeoutMs: 18000,
      retries: 2,
      backoffMs: [700, 1800],
      dedupKey: `GET:/api/v1/public/shares/${rawToken}`,
    },
  );
}

export async function submitPublicQuestionnaireApi(
  rawToken: string,
  payload: {
    client_name: string;
    client_email: string;
    answers: Array<{
      question_id: string;
      selected_options: string[];
      custom_answer: string;
      not_decided: boolean;
    }>;
    overall_note: string;
    idempotency_key: string;
  },
): Promise<{ submission_id: string; status: string; message: string; submitted_at: string; duplicate_ignored: boolean }> {
  return fetchJsonResilient(
    `${API_BASE}/api/v1/public/shares/${encodeURIComponent(rawToken)}/questionnaire`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    { timeoutMs: 18000, retries: 1, backoffMs: [800] },
  );
}

export async function submitPublicBriefReviewApi(
  rawToken: string,
  payload: {
    client_name: string;
    client_email: string;
    overall_feedback: string;
    requirement_reviews: Array<{
      finding_id: string;
      collaboration_status: 'pending_review' | 'approved' | 'changes_requested' | 'rejected';
      comment: string;
      suggested_change_text: string;
    }>;
    idempotency_key: string;
  },
): Promise<{ submission_id: string; status: string; message: string; submitted_at: string; duplicate_ignored: boolean }> {
  return fetchJsonResilient(
    `${API_BASE}/api/v1/public/shares/${encodeURIComponent(rawToken)}/review`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    { timeoutMs: 18000, retries: 1, backoffMs: [800] },
  );
}
