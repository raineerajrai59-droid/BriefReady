import {
  AnalyzeResponse,
  ClarificationQuestion,
  CustomFeatureItem,
  DeliverableItem,
  FeatureCatalogResponse,
  FeatureRecommendResponse,
  FinalBriefResponse,
  FindingItem,
  HealthResponse,
  ProjectBrief,
  ProjectTypeHint,
  RequirementReportResponse,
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
