import {
  AnalyzeResponse,
  AuthSessionResponse,
  ClarificationQuestion,
  CustomFeatureItem,
  DeliverableItem,
  FeatureCatalogResponse,
  FeatureRecommendResponse,
  FinalBriefResponse,
  FindingItem,
  ForgotPasswordResponse,
  HealthResponse,
  ProjectBrief,
  ProjectTypeHint,
  ProjectVersionRecord,
  RequirementComment,
  RequirementReportResponse,
  SavedProjectRecord,
  UserProfile,
  WorkspaceRecord,
} from '../types/analysis';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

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

export async function fetchHealth(): Promise<HealthResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${API_BASE}/api/v1/health`, {
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new ApiClientError(await parseErrorDetail(res), res.status);
    }
    return (await res.json()) as HealthResponse;
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    throw new ApiClientError('Backend service is currently unreachable.');
  } finally {
    clearTimeout(timeout);
  }
}

export async function analyzeRequest(
  requestText: string,
  projectTypeHint: ProjectTypeHint,
): Promise<AnalyzeResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(`${API_BASE}/api/v1/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        request_text: requestText,
        project_type_hint: projectTypeHint,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new ApiClientError(await parseErrorDetail(res), res.status);
    }
    return (await res.json()) as AnalyzeResponse;
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError('Analysis timed out. Please try again.', 408);
    }
    throw new ApiClientError(
      'Unable to reach the BriefReady API server. Please ensure the backend is running and retry.',
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateFinalBrief(
  analysis: AnalyzeResponse,
): Promise<FinalBriefResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${API_BASE}/api/v1/brief/generate`, {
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
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new ApiClientError(await parseErrorDetail(res), res.status);
    }
    return (await res.json()) as FinalBriefResponse;
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    throw new ApiClientError('Could not generate the updated project brief. Please try again.');
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchFeatureCatalog(): Promise<FeatureCatalogResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${API_BASE}/api/v1/features/catalog`, {
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new ApiClientError(await parseErrorDetail(res), res.status);
    }
    return (await res.json()) as FeatureCatalogResponse;
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    throw new ApiClientError('Could not load feature catalog.');
  } finally {
    clearTimeout(timeout);
  }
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
  const res = await fetch(`${API_BASE}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as AuthSessionResponse;
}

export async function loginAccount(params: {
  email: string;
  password: string;
  remember_me: boolean;
}): Promise<AuthSessionResponse> {
  const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as AuthSessionResponse;
}

export async function logoutAccount(token: string): Promise<void> {
  await fetch(`${API_BASE}/api/v1/auth/logout`, {
    method: 'POST',
    headers: authHeaders(token),
  });
}

export async function fetchCurrentUser(
  token: string,
): Promise<{ user: UserProfile; workspaces: WorkspaceRecord[] }> {
  const res = await fetch(`${API_BASE}/api/v1/auth/me`, {
    headers: authHeaders(token),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as { user: UserProfile; workspaces: WorkspaceRecord[] };
}

export async function forgotPassword(email: string): Promise<ForgotPasswordResponse> {
  const res = await fetch(`${API_BASE}/api/v1/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    throw new ApiClientError(await parseErrorDetail(res), res.status);
  }
  return (await res.json()) as ForgotPasswordResponse;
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
