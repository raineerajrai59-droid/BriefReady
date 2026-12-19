import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityLogEntry,
  AnalyzeResponse,
  AnswerStatus,
  AppPage,
  ClarificationQuestion,
  CollaborationStateResponse,
  CompletenessScore,
  CreateShareLinkResponse,
  CustomFeatureItem,
  DeliverableItem,
  DocumentRecord,
  FeatureCatalogItem,
  FeatureCatalogResponse,
  FeatureDependencyAlert,
  FeatureIncompatibilityAlert,
  FeatureRecommendationItem,
  FindingItem,
  FindingStatus,
  GenerateQuestionsResponse,
  HealthResponse,
  PriorityLevel,
  ProjectBrief,
  ProjectTypeHint,
  ProjectVersionRecord,
  RequirementComment,
  SavedProjectRecord,
  ScopeCompareResponse,
  ScopeEstimation,
  SelectionMode,
  ShareKind,
  ShareVisibilityConfig,
  ToastMessage,
} from '../types/analysis';
import {
  analyzeCustomFeature,
  analyzeRequest,
  compareVersionsApi,
  createShareLinkApi,
  deleteCloudProject,
  ensureCollabProjectApi,
  exportBriefPdf,
  exportQuestionnairePdfApi,
  exportScopeComparisonPdfApi,
  fetchCollabStateApi,
  fetchFeatureCatalog,
  fetchFeatureRecommendations,
  fetchHealth,
  fetchProjectVersions,
  generateFinalBrief,
  generateRequirementReport,
  generateSmartQuestionsApi,
  importGuestProjectsToCloud,
  listCloudProjects,
  migrateGuestCollabApi,
  publishVersionApi,
  readCachedCatalogFallback,
  resolveFreelancerFeedbackApi,
  restoreVersionApi,
  reviewClientQuestionAnswerApi,
  revokeShareLinkApi,
  saveCloudProject,
} from '../services/api';
import { computeCounts, getClarificationStats, syncDerivedOutputs } from '../utils/briefSync';
import { computeReadinessInsights } from '../utils/readinessCalculator';
import { AnalysisSubTab } from '../features/analysis/RequirementAnalysisView';
import { SidebarCategory } from '../features/discovery/categoryMapping';

export const MAX_CHARS = 10000;
const SAVED_PROJECTS_KEY = 'briefready_saved_projects_v2';
const ACTIVITY_LOG_KEY = 'briefready_activity_log_v1';
const ACTIVE_DRAFT_KEY = 'briefready_active_draft_v1';

interface PersistedActiveDraft {
  activePage?: AppPage;
  activeProjectId?: string | null;
  collabProjectId?: string | null;
  projectName?: string;
  projectDescription?: string;
  requestText?: string;
  projectTypeHint?: ProjectTypeHint;
  archetypeId?: string;
  selectedFeatureIds?: string[];
  customFeatures?: CustomFeatureItem[];
  analysis?: AnalyzeResponse | null;
  documents?: DocumentRecord[];
}

function readActiveDraft(): PersistedActiveDraft | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as PersistedActiveDraft) : null;
  } catch {
    return null;
  }
}

interface WorkspaceHookOptions {
  authToken: string | null;
  isAuthenticated: boolean;
  activeWorkspaceId: string | null;
  userName?: string;
}

function readLocalProjects(): SavedProjectRecord[] {
  try {
    const raw = window.localStorage.getItem(SAVED_PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as SavedProjectRecord[]).map((p) => ({ ...p, sourceMode: 'guest' as const }))
      : [];
  } catch {
    return [];
  }
}

function readLocalActivity(): ActivityLogEntry[] {
  try {
    const raw = window.localStorage.getItem(ACTIVITY_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ActivityLogEntry[]) : [];
  } catch {
    return [];
  }
}

export function useBriefReadyWorkspace(authOpts?: WorkspaceHookOptions) {
  const authToken = authOpts?.authToken ?? null;
  const isAuthenticated = authOpts?.isAuthenticated ?? false;
  const activeWorkspaceId = authOpts?.activeWorkspaceId ?? null;
  const actorName = authOpts?.userName || 'Guest Reviewer';

  const [initialDraft] = useState<PersistedActiveDraft | null>(() => readActiveDraft());

  const [activePage, setActivePage] = useState<AppPage>(initialDraft?.activePage || 'dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>([]);

  // Core Project & Analysis State
  const [activeProjectId, setActiveProjectId] = useState<string | null>(
    initialDraft?.activeProjectId ?? null,
  );
  const [projectName, setProjectName] = useState(initialDraft?.projectName ?? '');
  const [projectDescription, setProjectDescription] = useState(
    initialDraft?.projectDescription ?? '',
  );
  const [requestText, setRequestText] = useState(initialDraft?.requestText ?? '');
  const [defaultProjectTypeHint, setDefaultProjectTypeHint] =
    useState<ProjectTypeHint>('auto');
  const [projectTypeHint, setProjectTypeHint] = useState<ProjectTypeHint>(
    initialDraft?.projectTypeHint ?? 'auto',
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(initialDraft?.analysis ?? null);
  const [analysisSubTab, setAnalysisSubTab] = useState<AnalysisSubTab>('overview');
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [briefGenError, setBriefGenError] = useState<string | null>(null);
  const [finalBriefGenerated, setFinalBriefGenerated] = useState(false);
  const [commentsByFinding, setCommentsByFinding] = useState<Record<string, RequirementComment[]>>(
    {},
  );
  const [documents, setDocuments] = useState<DocumentRecord[]>(initialDraft?.documents ?? []);

  // Discovery & Feature Builder State
  const [catalog, setCatalog] = useState<FeatureCatalogResponse | null>(() =>
    readCachedCatalogFallback(),
  );
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogUsingCache, setCatalogUsingCache] = useState<boolean>(() =>
    Boolean(readCachedCatalogFallback()),
  );
  const [archetypeId, setArchetypeId] = useState(initialDraft?.archetypeId ?? 'general_software');
  const [selectedFeatureIds, setSelectedFeatureIds] = useState<string[]>(
    initialDraft?.selectedFeatureIds ?? [],
  );
  const [selectionHistory, setSelectionHistory] = useState<string[][]>([]);
  const [customFeatures, setCustomFeatures] = useState<CustomFeatureItem[]>([]);
  const [dismissedFeatureIds, setDismissedFeatureIds] = useState<string[]>([]);
  const [recommendations, setRecommendations] = useState<FeatureRecommendationItem[]>([]);
  const [missingDependencies, setMissingDependencies] = useState<FeatureDependencyAlert[]>([]);
  const [incompatibilities, setIncompatibilities] = useState<FeatureIncompatibilityAlert[]>([]);
  const [completeness, setCompleteness] = useState<CompletenessScore | null>(null);
  const [scopeEstimation, setScopeEstimation] = useState<ScopeEstimation | null>(null);
  const [recommendLoading, setRecommendLoading] = useState(false);
  const [recommendError, setRecommendError] = useState<string | null>(null);

  // Scope Report, Export & Saved Projects (Guest + Cloud)
  const [dayRateUsd, setDayRateUsd] = useState<number>(350);
  const [discoveryReport, setDiscoveryReport] = useState<ProjectBrief | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [pdfExporting, setPdfExporting] = useState(false);

  const [guestProjects, setGuestProjects] = useState<SavedProjectRecord[]>(() =>
    readLocalProjects(),
  );
  const [cloudProjects, setCloudProjects] = useState<SavedProjectRecord[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [activeProjectVersions, setActiveProjectVersions] = useState<ProjectVersionRecord[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>(() => readLocalActivity());

  // Round 3 Collaboration, Smart Question Generator, Version History & Scope Comparison State
  const [collabProjectId, setCollabProjectId] = useState<string | null>(
    initialDraft?.collabProjectId ?? null,
  );
  const [collabState, setCollabState] = useState<CollaborationStateResponse | null>(null);
  const [collabLoading, setCollabLoading] = useState(false);
  const [generatedQuestionsResult, setGeneratedQuestionsResult] =
    useState<GenerateQuestionsResponse | null>(null);
  const [generatingSmartQuestions, setGeneratingSmartQuestions] = useState(false);
  const [latestShareResult, setLatestShareResult] = useState<CreateShareLinkResponse | null>(null);
  const [compareResult, setCompareResult] = useState<ScopeCompareResponse | null>(null);
  const [comparingVersions, setComparingVersions] = useState(false);

  const savedProjects = useMemo(
    () => (isAuthenticated ? cloudProjects : guestProjects),
    [isAuthenticated, cloudProjects, guestProjects],
  );

  const recommendSeqRef = useRef(0);

  const recordActivity = useCallback((action: string, detail: string, targetPage: AppPage) => {
    const entry: ActivityLogEntry = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      action,
      detail,
      timestamp: new Date().toISOString(),
      targetPage,
    };
    setActivityLog((prev) => {
      const next = [entry, ...prev.slice(0, 29)];
      try {
        window.localStorage.setItem(ACTIVITY_LOG_KEY, JSON.stringify(next));
      } catch {
        // ignore quota issues
      }
      return next;
    });
  }, []);

  const pushToast = useCallback(
    (title: string, description?: string, tone: ToastMessage['tone'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Load cloud projects whenever authenticated user or workspace changes
  const refreshCloudProjects = useCallback(async () => {
    if (!isAuthenticated || !authToken) {
      setCloudProjects([]);
      return;
    }
    setCloudLoading(true);
    try {
      const list = await listCloudProjects(authToken, activeWorkspaceId ?? undefined);
      setCloudProjects(list);
    } catch {
      // Keep UI usable even on temporary fetch failure
    } finally {
      setCloudLoading(false);
    }
  }, [isAuthenticated, authToken, activeWorkspaceId]);

  useEffect(() => {
    void refreshCloudProjects();
  }, [refreshCloudProjects]);

  // Persist active draft & collaboration reference so same-tab navigation (e.g. ?share= -> /) preserves state
  useEffect(() => {
    try {
      if (!analysis && !requestText.trim() && !collabProjectId) {
        window.localStorage.removeItem(ACTIVE_DRAFT_KEY);
        return;
      }
      const snapshot: PersistedActiveDraft = {
        activePage,
        activeProjectId,
        collabProjectId,
        projectName,
        projectDescription,
        requestText,
        projectTypeHint,
        archetypeId,
        selectedFeatureIds,
        customFeatures,
        analysis,
        documents,
      };
      window.localStorage.setItem(ACTIVE_DRAFT_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore storage quota errors
    }
  }, [
    activePage,
    activeProjectId,
    collabProjectId,
    projectName,
    projectDescription,
    requestText,
    projectTypeHint,
    archetypeId,
    selectedFeatureIds,
    customFeatures,
    analysis,
    documents,
  ]);

  const syncRecommendations = useCallback(
    async (params: {
      archId: string;
      featureIds: string[];
      customs: CustomFeatureItem[];
      dismissed: string[];
      qs: ClarificationQuestion[];
      rateUsd: number;
    }) => {
      const seq = ++recommendSeqRef.current;
      setRecommendLoading(true);
      setRecommendError(null);
      try {
        const res = await fetchFeatureRecommendations({
          archetype_id: params.archId,
          selected_feature_ids: params.featureIds,
          custom_features: params.customs,
          dismissed_feature_ids: params.dismissed,
          questions: params.qs,
          day_rate_usd: params.rateUsd,
        });
        if (seq === recommendSeqRef.current && res) {
          setRecommendations(res.recommendations);
          setMissingDependencies(res.missing_dependencies);
          setIncompatibilities(res.incompatibilities);
          setCompleteness(res.completeness);
          setScopeEstimation(res.scope_estimation);
        }
      } catch (err) {
        if (seq === recommendSeqRef.current) {
          setRecommendError(
            err instanceof Error ? err.message : 'Unable to refresh recommendations right now.',
          );
        }
      } finally {
        if (seq === recommendSeqRef.current) {
          setRecommendLoading(false);
        }
      }
    },
    [],
  );

  const loadCatalog = useCallback(
    async (withInitialRecommendations = false) => {
      setCatalogLoading(true);
      setCatalogError(null);
      try {
        const res = await fetchFeatureCatalog();
        setCatalog(res);
        setCatalogUsingCache(false);
        setCatalogError(null);
        if (withInitialRecommendations) {
          void syncRecommendations({
            archId: archetypeId,
            featureIds: selectedFeatureIds,
            customs: customFeatures,
            dismissed: dismissedFeatureIds,
            qs: analysis?.questions ?? [],
            rateUsd: dayRateUsd,
          });
        }
      } catch (err) {
        const fallback = readCachedCatalogFallback();
        if (fallback) {
          setCatalog(fallback);
          setCatalogUsingCache(true);
        }
        setCatalogError(
          err instanceof Error
            ? err.message
            : 'Unable to load the Feature Library from the backend.',
        );
      } finally {
        setCatalogLoading(false);
      }
    },
    [
      archetypeId,
      selectedFeatureIds,
      customFeatures,
      dismissedFeatureIds,
      analysis?.questions,
      dayRateUsd,
      syncRecommendations,
    ],
  );

  const retryHealth = useCallback(() => {
    fetchHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  // Warm /health first cleanly before /features/catalog to prevent cold-start connection contention
  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) setHealth(null);
      })
      .finally(() => {
        if (active) {
          void loadCatalog(false);
        }
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ensure Feature Library recommendations populate automatically when visiting Feature Library
  useEffect(() => {
    if (activePage !== 'feature_library' && activePage !== 'new_project' && activePage !== 'documents') {
      return;
    }
    if (!catalog && !catalogLoading && !catalogError) {
      void loadCatalog(true);
    } else if (catalog && !completeness && !recommendLoading) {
      void syncRecommendations({
        archId: archetypeId,
        featureIds: selectedFeatureIds,
        customs: customFeatures,
        dismissed: dismissedFeatureIds,
        qs: analysis?.questions ?? [],
        rateUsd: dayRateUsd,
      });
    }
  }, [
    activePage,
    catalog,
    catalogLoading,
    catalogError,
    completeness,
    recommendLoading,
    archetypeId,
    selectedFeatureIds,
    customFeatures,
    dismissedFeatureIds,
    analysis?.questions,
    dayRateUsd,
    loadCatalog,
    syncRecommendations,
  ]);

  const featureById = useMemo(() => {
    const map: Record<string, FeatureCatalogItem> = {};
    for (const f of catalog?.features ?? []) map[f.id] = f;
    return map;
  }, [catalog]);

  const featureNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const f of catalog?.features ?? []) map[f.id] = f.name;
    return map;
  }, [catalog]);

  const activeArchetypeMeta = useMemo(
    () => catalog?.archetypes.find((a) => a.id === archetypeId) ?? null,
    [catalog, archetypeId],
  );

  const archetypeLabel =
    activeArchetypeMeta?.label ||
    analysis?.discovery?.archetype_label ||
    analysis?.brief.project_type_label ||
    'General Software';

  const suggestedFeatures = useMemo(() => {
    const ids = [
      ...(analysis?.discovery?.missing_feature_ids ?? []),
      ...(analysis?.discovery?.suggested_advanced_ids ?? []),
    ];
    return ids.map((id) => featureById[id]).filter(Boolean);
  }, [analysis, featureById]);

  const clarificationStats = useMemo(
    () => (analysis ? getClarificationStats(analysis) : null),
    [analysis],
  );

  const readinessInsights = useMemo(
    () =>
      computeReadinessInsights({
        analysis,
        completeness,
        clarificationStats,
        missingDependencies,
        incompatibilities,
      }),
    [analysis, completeness, clarificationStats, missingDependencies, incompatibilities],
  );

  const registerDocumentSnapshot = useCallback(
    (
      title: string,
      docType: DocumentRecord['docType'],
      brief: ProjectBrief,
      projLabel: string,
    ) => {
      setDocuments((prev) => {
        const sameTypeCount = prev.filter((d) => d.docType === docType).length;
        const doc: DocumentRecord = {
          id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          docType,
          version: sameTypeCount + 1,
          updatedAt: new Date().toISOString(),
          brief,
          projectName: projLabel,
        };
        return [doc, ...prev];
      });
    },
    [],
  );

  const applyDiscoveryFromResult = useCallback(
    (result: AnalyzeResponse) => {
      const disc = result.discovery;
      const nextArch = disc?.archetype_id ?? 'general_software';
      const nextFeatures = disc?.detected_feature_ids ?? [];
      setArchetypeId(nextArch);
      setSelectedFeatureIds(nextFeatures);
      setSelectionHistory([]);
      setCustomFeatures([]);
      setDismissedFeatureIds([]);
      setRecommendations(disc?.recommended_next ?? []);
      setMissingDependencies([]);
      setIncompatibilities([]);
      setCompleteness(disc?.completeness ?? null);
      setScopeEstimation(disc?.scope_estimation ?? null);
      setDiscoveryReport(null);
      setReportError(null);
      if (disc) {
        void syncRecommendations({
          archId: nextArch,
          featureIds: nextFeatures,
          customs: [],
          dismissed: [],
          qs: result.questions,
          rateUsd: dayRateUsd,
        });
      }
    },
    [dayRateUsd, syncRecommendations],
  );

  const runAnalysis = useCallback(
    async (
      overrideText?: string,
      overrideHint?: ProjectTypeHint,
      overrideName?: string,
    ) => {
      const textToAnalyse = overrideText ?? requestText;
      const hintToUse = overrideHint ?? projectTypeHint;
      const chosenName = overrideName !== undefined ? overrideName : projectName;

      if (!textToAnalyse.trim()) {
        setError('Please enter or paste a client request before running an analysis.');
        return;
      }
      if (textToAnalyse.length > MAX_CHARS) {
        setError(`Request exceeds ${MAX_CHARS.toLocaleString()} characters.`);
        return;
      }

      setLoading(true);
      setError(null);
      setBriefGenError(null);
      setFinalBriefGenerated(false);
      // Detach any prior project's collaboration/version identity so each analysis represents a distinct project
      setActiveProjectId(null);
      setCollabProjectId(null);
      setCollabState(null);
      setGeneratedQuestionsResult(null);
      setLatestShareResult(null);
      setCompareResult(null);
      setActiveProjectVersions([]);

      try {
        const result = await analyzeRequest(textToAnalyse, hintToUse);
        const effectiveTitle =
          chosenName.trim() ||
          result.discovery?.archetype_label ||
          result.brief.project_type_label;
        const effectiveDesc =
          overrideName !== undefined
            ? result.discovery?.client_objective || result.request_text
            : projectDescription.trim() ||
              result.discovery?.client_objective ||
              result.request_text;
        const initialDocs: DocumentRecord[] = [
          {
            id: `doc-init-${Date.now()}`,
            title: `${effectiveTitle} — Initial Brief`,
            docType: 'project_brief',
            version: 1,
            updatedAt: new Date().toISOString(),
            brief: result.brief,
            projectName: effectiveTitle,
          },
        ];

        setProjectName(effectiveTitle);
        setProjectDescription(effectiveDesc);
        setAnalysis(result);
        setCommentsByFinding({});
        setDocuments(initialDocs);
        setSelectedFindingId(result.findings[0]?.id ?? null);
        setAnalysisSubTab('overview');
        applyDiscoveryFromResult(result);
        setActivePage('requirement_analysis');

        const localId = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const nowIso = new Date().toISOString();
        const initialRecord: SavedProjectRecord = {
          id: localId,
          workspaceId: activeWorkspaceId ?? undefined,
          name: effectiveTitle,
          projectDescription: effectiveDesc,
          savedAt: nowIso,
          updatedAt: nowIso,
          requestText: textToAnalyse,
          projectTypeHint: hintToUse,
          archetypeId: result.discovery?.archetype_id || result.project_type,
          archetypeLabel: result.discovery?.archetype_label || result.brief.project_type_label,
          selectedFeatureIds: result.discovery?.detected_feature_ids || [],
          customFeatures: [],
          dayRateUsd,
          completenessPercent: result.discovery?.completeness?.overall_percent ?? 0,
          readinessScore: result.discovery?.completeness?.overall_percent ?? undefined,
          confirmedCount: result.counts.confirmed,
          unclearCount: result.counts.unclear,
          missingCount: result.counts.missing,
          analysis: result,
          comments: {},
          documents: initialDocs,
          version: 1,
          sourceMode: isAuthenticated ? 'cloud' : 'guest',
        };

        if (isAuthenticated && authToken) {
          try {
            const saved = await saveCloudProject(authToken, initialRecord, 'Initial analysis');
            setActiveProjectId(saved.id);
            setCloudProjects((prev) => [saved, ...prev.filter((p) => p.id !== saved.id)]);
          } catch {
            const fallbackRecord: SavedProjectRecord = { ...initialRecord, sourceMode: 'guest' };
            setActiveProjectId(localId);
            setGuestProjects((prev) => {
              const next = [fallbackRecord, ...prev.filter((p) => p.id !== localId).slice(0, 14)];
              try {
                window.localStorage.setItem(SAVED_PROJECTS_KEY, JSON.stringify(next));
              } catch {
                // Ignore quota issues
              }
              return next;
            });
          }
        } else {
          setActiveProjectId(localId);
          setGuestProjects((prev) => {
            const next = [initialRecord, ...prev.filter((p) => p.id !== localId).slice(0, 14)];
            try {
              window.localStorage.setItem(SAVED_PROJECTS_KEY, JSON.stringify(next));
            } catch {
              // Ignore quota issues
            }
            return next;
          });
        }

        recordActivity(
          'Analysed request',
          `${effectiveTitle}: ${result.counts.confirmed} confirmed, ${result.counts.unclear} unclear, ${result.counts.missing} missing`,
          'requirement_analysis',
        );
        pushToast(
          'Analysis complete',
          `Detected ${result.counts.confirmed} confirmed, ${result.counts.unclear} unclear, and ${result.counts.missing} missing item(s).`,
          'success',
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'An unexpected error occurred while analysing the request.',
        );
      } finally {
        setLoading(false);
      }
    },
    [
      requestText,
      projectTypeHint,
      projectDescription,
      projectName,
      activeWorkspaceId,
      dayRateUsd,
      isAuthenticated,
      authToken,
      applyDiscoveryFromResult,
      recordActivity,
      pushToast,
    ],
  );

  const startNewProject = useCallback(() => {
    setActiveProjectId(null);
    setProjectName('');
    setProjectDescription('');
    setRequestText('');
    setProjectTypeHint(defaultProjectTypeHint);
    setError(null);
    setAnalysis(null);
    setDiscoveryReport(null);
    setDocuments([]);
    setCommentsByFinding({});
    setActiveProjectVersions([]);
    setCollabProjectId(null);
    setCollabState(null);
    setGeneratedQuestionsResult(null);
    setLatestShareResult(null);
    setCompareResult(null);
    setSelectedFeatureIds([]);
    setSelectionHistory([]);
    setCustomFeatures([]);
    setDismissedFeatureIds([]);
    setArchetypeId('general_software');
    setActivePage('new_project');
    void syncRecommendations({
      archId: 'general_software',
      featureIds: [],
      customs: [],
      dismissed: [],
      qs: [],
      rateUsd: dayRateUsd,
    });
  }, [defaultProjectTypeHint, dayRateUsd, syncRecommendations]);

  const launchExample = useCallback(
    (text: string, hint: ProjectTypeHint) => {
      setActiveProjectId(null);
      setCollabProjectId(null);
      setCollabState(null);
      setGeneratedQuestionsResult(null);
      setLatestShareResult(null);
      setCompareResult(null);
      setProjectName('');
      setProjectDescription('');
      setRequestText(text);
      setProjectTypeHint(hint);
      setError(null);
      void runAnalysis(text, hint, '');
    },
    [runAnalysis],
  );

  const navigateTo = useCallback(
    (page: AppPage) => {
      if (page === 'new_project' && (activeProjectId !== null || analysis !== null)) {
        startNewProject();
        return;
      }
      setActivePage(page);
      if (page === 'feature_library' && !catalog && !catalogLoading) {
        setCatalogLoading(true);
        fetchFeatureCatalog()
          .then((res) => {
            if (res && Array.isArray(res.features)) setCatalog(res);
          })
          .catch(() => {})
          .finally(() => setCatalogLoading(false));
      }
    },
    [activeProjectId, analysis, startNewProject, catalog, catalogLoading],
  );

  // Finding, Requirement Graph & Clarification Handlers
  const handleUpdateFinding = (
    findingId: string,
    updates: Partial<Pick<FindingItem, 'title' | 'explanation' | 'status' | 'priority' | 'category'>>,
  ) => {
    if (!analysis) return;
    const updatedFindings = analysis.findings.map((f) =>
      f.id === findingId ? { ...f, ...updates, user_edited: true } : f,
    );
    const { brief, deliverables } = syncDerivedOutputs(
      updatedFindings,
      analysis.brief,
      analysis.deliverables,
      analysis.project_type_reason,
    );
    setAnalysis({
      ...analysis,
      findings: updatedFindings,
      counts: computeCounts(updatedFindings),
      brief,
      deliverables,
    });
    recordActivity('Updated requirement', `Edited finding ${findingId}`, 'requirement_analysis');
  };

  const handleAddRequirement = (params: {
    title: string;
    description: string;
    category: string;
    status: FindingStatus;
    priority: PriorityLevel;
    parentId?: string | null;
    dependsOn?: string[];
  }) => {
    if (!analysis) return;
    const nextNum = analysis.findings.length + 1;
    const newId = `f-custom-${Date.now().toString(36)}-${nextNum}`;
    const rootId = analysis.findings[0]?.id ?? null;
    const newFinding: FindingItem = {
      id: newId,
      title: params.title,
      category: params.category,
      status: params.status,
      priority: params.priority,
      source_phrase: 'Added manually during requirement review.',
      evidence: null,
      explanation: params.description || 'User-defined project requirement.',
      why_needed: 'Manually added by project lead / reviewer.',
      vague_terms_detected: [],
      checklist_slot_id: null,
      brief_section: params.category === 'timeline' ? 'Timeline' : 'Confirmed Scope',
      origin: 'user_edited',
      question_id: null,
      user_edited: true,
      parent_id: params.parentId ?? rootId,
      depends_on: params.dependsOn ?? [],
      related_finding_ids: [],
      source_type: 'user_added',
      reasoning: `Added manually by ${actorName} during workspace review.`,
    };
    const updatedFindings = [...analysis.findings, newFinding];
    const { brief, deliverables } = syncDerivedOutputs(
      updatedFindings,
      analysis.brief,
      analysis.deliverables,
      analysis.project_type_reason,
    );
    setAnalysis({
      ...analysis,
      findings: updatedFindings,
      counts: computeCounts(updatedFindings),
      brief,
      deliverables,
    });
    setSelectedFindingId(newId);
    recordActivity('Added requirement', params.title, 'requirement_analysis');
    pushToast('Requirement added', `"${params.title}" added to graph & list.`, 'success');
  };

  const handleAddFindingComment = (findingId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const comment: RequirementComment = {
      id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      author: actorName,
      text: clean,
      createdAt: new Date().toISOString(),
    };
    setCommentsByFinding((prev) => ({
      ...prev,
      [findingId]: [...(prev[findingId] ?? []), comment],
    }));
  };

  const handleEditQuestion = (id: string, text: string) => {
    if (!analysis) return;
    setAnalysis({
      ...analysis,
      questions: analysis.questions.map((q) =>
        q.id === id ? { ...q, question: text, user_edited: true } : q,
      ),
    });
  };

  const handleDeleteQuestion = (id: string) => {
    if (!analysis) return;
    setAnalysis({
      ...analysis,
      questions: analysis.questions.filter((q) => q.id !== id),
    });
  };

  const handleMoveQuestion = (id: string, direction: 'up' | 'down') => {
    if (!analysis) return;
    const idx = analysis.questions.findIndex((q) => q.id === id);
    if (idx === -1) return;
    const target = direction === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= analysis.questions.length) return;
    const next = [...analysis.questions];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setAnalysis({ ...analysis, questions: next });
  };

  const handleAddQuestion = (
    priority: PriorityLevel,
    topic: string,
    question: string,
    options: string[] = [],
    selectionMode: SelectionMode = 'single',
  ) => {
    if (!analysis) return;
    const newItem: ClarificationQuestion = {
      id: `q-custom-${Date.now()}`,
      finding_id: 'custom',
      priority,
      question,
      related_topic: topic,
      status_context: 'missing',
      why_needed: 'Custom clarification added during review.',
      selection_mode: selectionMode,
      options,
      allow_other: true,
      allow_not_decided: true,
      selected_options: [],
      custom_answer: '',
      not_decided: false,
      answer_status: 'unanswered',
      brief_category: 'functional_requirements',
      source_evidence_phrase: null,
      user_edited: true,
    };
    setAnalysis({
      ...analysis,
      questions: [...analysis.questions, newItem],
    });
  };

  const handleSaveQuestionAnswer = (
    id: string,
    payload: {
      selected_options: string[];
      custom_answer: string;
      not_decided: boolean;
      answer_status: AnswerStatus;
    },
  ) => {
    if (!analysis) return;
    const nextQuestions = analysis.questions.map((q) =>
      q.id === id
        ? {
            ...q,
            selected_options: payload.selected_options,
            custom_answer: payload.custom_answer,
            not_decided: payload.not_decided,
            answer_status: payload.answer_status,
          }
        : q,
    );
    setAnalysis({ ...analysis, questions: nextQuestions });
    recordActivity('Answered clarification', `Updated clarification ${id}`, 'requirement_analysis');
    void syncRecommendations({
      archId: archetypeId,
      featureIds: selectedFeatureIds,
      customs: customFeatures,
      dismissed: dismissedFeatureIds,
      qs: nextQuestions,
      rateUsd: dayRateUsd,
    });
  };

  const handleReopenQuestion = (id: string) => {
    if (!analysis) return;
    const nextQuestions = analysis.questions.map((q) =>
      q.id === id
        ? {
            ...q,
            selected_options: [],
            custom_answer: '',
            not_decided: false,
            answer_status: 'unanswered' as const,
          }
        : q,
    );
    setAnalysis({ ...analysis, questions: nextQuestions });
    void syncRecommendations({
      archId: archetypeId,
      featureIds: selectedFeatureIds,
      customs: customFeatures,
      dismissed: dismissedFeatureIds,
      qs: nextQuestions,
      rateUsd: dayRateUsd,
    });
  };

  const handleGenerateFinalBrief = async () => {
    if (!analysis) return;
    setGeneratingBrief(true);
    setBriefGenError(null);
    try {
      const response = await generateFinalBrief(analysis);
      const editedByKey = new Map(
        analysis.brief.sections.filter((s) => s.user_edited).map((s) => [s.key, s]),
      );
      const mergedSections = response.brief.sections.map(
        (sec) => editedByKey.get(sec.key) || sec,
      );
      const nextBrief = { ...response.brief, sections: mergedSections };
      setAnalysis({
        ...analysis,
        brief: nextBrief,
        deliverables: response.deliverables,
      });
      setFinalBriefGenerated(true);
      setAnalysisSubTab('brief');
      const label = projectName.trim() || archetypeLabel;
      registerDocumentSnapshot(`${label} — Clarified Brief`, 'project_brief', nextBrief, label);
      recordActivity('Generated final brief', label, 'documents');
      pushToast('Final brief updated', 'User-clarified answers integrated cleanly.', 'success');
    } catch (err) {
      setBriefGenError(
        err instanceof Error ? err.message : 'Failed to generate the final project brief.',
      );
    } finally {
      setGeneratingBrief(false);
    }
  };

  const handleEditBriefSection = (key: string, items: string[]) => {
    if (!analysis) return;
    setAnalysis({
      ...analysis,
      brief: {
        ...analysis.brief,
        sections: analysis.brief.sections.map((s) =>
          s.key === key
            ? {
                ...s,
                items,
                summary: `${items.length} item(s) documented.`,
                user_edited: true,
              }
            : s,
        ),
      },
    });
  };

  const handleResetBriefSection = (key: string) => {
    if (!analysis) return;
    const resetSections = analysis.brief.sections.map((s) =>
      s.key === key ? { ...s, user_edited: false } : s,
    );
    const synced = syncDerivedOutputs(
      analysis.findings,
      { ...analysis.brief, sections: resetSections },
      analysis.deliverables,
      analysis.project_type_reason,
    );
    setAnalysis({
      ...analysis,
      brief: synced.brief,
      deliverables: synced.deliverables,
    });
  };

  const handleToggleDeliverable = (id: string) => {
    if (!analysis) return;
    setAnalysis({
      ...analysis,
      deliverables: analysis.deliverables.map((d) =>
        d.id === id ? { ...d, completed: !d.completed } : d,
      ),
    });
  };

  const handleUpdateDeliverable = (
    id: string,
    updates: Partial<Pick<DeliverableItem, 'description' | 'notes'>>,
  ) => {
    if (!analysis) return;
    setAnalysis({
      ...analysis,
      deliverables: analysis.deliverables.map((d) =>
        d.id === id ? { ...d, ...updates, user_edited: true } : d,
      ),
    });
  };

  const handleRemoveOptionalDeliverable = (id: string) => {
    if (!analysis) return;
    setAnalysis({
      ...analysis,
      deliverables: analysis.deliverables.filter((d) => d.id !== id),
    });
  };

  const handleAddDeliverable = (
    name: string,
    description: string,
    group: DeliverableItem['group'],
  ) => {
    if (!analysis) return;
    const statusMap = {
      confirmed: 'confirmed',
      unresolved: 'unresolved',
      optional_suggestion: 'optional',
    } as const;
    const next: DeliverableItem = {
      id: `del-custom-${Date.now()}`,
      name,
      description,
      group,
      status: statusMap[group],
      source_finding_id: null,
      completed: false,
      notes: '',
      user_edited: true,
    };
    setAnalysis({
      ...analysis,
      deliverables: [...analysis.deliverables, next],
    });
  };

  // Feature Builder Handlers
  const pushFeatureSelection = (nextIds: string[]) => {
    setSelectionHistory((prev) => [...prev.slice(-19), selectedFeatureIds]);
    setSelectedFeatureIds(nextIds);
    void syncRecommendations({
      archId: archetypeId,
      featureIds: nextIds,
      customs: customFeatures,
      dismissed: dismissedFeatureIds,
      qs: analysis?.questions ?? [],
      rateUsd: dayRateUsd,
    });
  };

  const handleToggleFeature = (featureId: string) => {
    const exists = selectedFeatureIds.includes(featureId);
    const nextIds = exists
      ? selectedFeatureIds.filter((id) => id !== featureId)
      : [...selectedFeatureIds, featureId];
    if (!exists && dismissedFeatureIds.includes(featureId)) {
      setDismissedFeatureIds(dismissedFeatureIds.filter((id) => id !== featureId));
    }
    pushFeatureSelection(nextIds);
  };

  const handleAddFeaturesBulk = (featureIds: string[]) => {
    const merged = Array.from(new Set([...selectedFeatureIds, ...featureIds]));
    pushFeatureSelection(merged);
  };

  const handleClearSelections = () => {
    setSelectionHistory((prev) => [...prev.slice(-19), selectedFeatureIds]);
    setSelectedFeatureIds([]);
    setCustomFeatures([]);
    void syncRecommendations({
      archId: archetypeId,
      featureIds: [],
      customs: [],
      dismissed: dismissedFeatureIds,
      qs: analysis?.questions ?? [],
      rateUsd: dayRateUsd,
    });
  };

  const handleUndoSelection = () => {
    if (selectionHistory.length === 0) return;
    const prevSnapshot = selectionHistory[selectionHistory.length - 1];
    setSelectionHistory((prev) => prev.slice(0, -1));
    setSelectedFeatureIds(prevSnapshot);
    void syncRecommendations({
      archId: archetypeId,
      featureIds: prevSnapshot,
      customs: customFeatures,
      dismissed: dismissedFeatureIds,
      qs: analysis?.questions ?? [],
      rateUsd: dayRateUsd,
    });
  };

  const handleChangeArchetype = (nextArchId: string) => {
    setArchetypeId(nextArchId);
    void syncRecommendations({
      archId: nextArchId,
      featureIds: selectedFeatureIds,
      customs: customFeatures,
      dismissed: dismissedFeatureIds,
      qs: analysis?.questions ?? [],
      rateUsd: dayRateUsd,
    });
  };

  const handleDismissRecommendation = (featureId: string) => {
    if (dismissedFeatureIds.includes(featureId)) return;
    const nextDismissed = [...dismissedFeatureIds, featureId];
    setDismissedFeatureIds(nextDismissed);
    void syncRecommendations({
      archId: archetypeId,
      featureIds: selectedFeatureIds,
      customs: customFeatures,
      dismissed: nextDismissed,
      qs: analysis?.questions ?? [],
      rateUsd: dayRateUsd,
    });
  };

  const handleAddCustomFeature = async (
    name: string,
    category: SidebarCategory,
    description: string,
  ) => {
    const analyzed = await analyzeCustomFeature(name, description, selectedFeatureIds);
    const enriched: CustomFeatureItem = { ...analyzed, category };
    const nextCustoms = [...customFeatures, enriched];
    setCustomFeatures(nextCustoms);
    void syncRecommendations({
      archId: archetypeId,
      featureIds: selectedFeatureIds,
      customs: nextCustoms,
      dismissed: dismissedFeatureIds,
      qs: analysis?.questions ?? [],
      rateUsd: dayRateUsd,
    });
    pushToast('Custom feature added', `${name} added under ${category}.`, 'success');
  };

  const handleRemoveCustomFeature = (customId: string) => {
    const nextCustoms = customFeatures.filter((cf) => cf.id !== customId);
    setCustomFeatures(nextCustoms);
    void syncRecommendations({
      archId: archetypeId,
      featureIds: selectedFeatureIds,
      customs: nextCustoms,
      dismissed: dismissedFeatureIds,
      qs: analysis?.questions ?? [],
      rateUsd: dayRateUsd,
    });
  };

  const handleChangeDayRateUsd = (rate: number) => {
    setDayRateUsd(rate);
    void syncRecommendations({
      archId: archetypeId,
      featureIds: selectedFeatureIds,
      customs: customFeatures,
      dismissed: dismissedFeatureIds,
      qs: analysis?.questions ?? [],
      rateUsd: rate,
    });
  };

  // Report, Export & Saved Projects (Guest + Authenticated Cloud)
  const handleGenerateReport = async () => {
    if (!analysis) return;
    setReportLoading(true);
    setReportError(null);
    try {
      const res = await generateRequirementReport({
        request_text: analysis.request_text,
        project_type_label: archetypeLabel,
        archetype_id: archetypeId,
        client_objective: projectDescription || analysis.discovery?.client_objective || '',
        findings: analysis.findings,
        questions: analysis.questions,
        selected_feature_ids: selectedFeatureIds,
        custom_features: customFeatures,
        day_rate_usd: dayRateUsd,
      });
      setDiscoveryReport(res.report);
      setCompleteness(res.completeness);
      setScopeEstimation(res.scope_estimation);
      const label = projectName.trim() || archetypeLabel;
      registerDocumentSnapshot(`${label} — 19-Section Report`, 'requirement_report', res.report, label);
      recordActivity('Generated 19-section report', label, 'documents');
      pushToast('Report generated', '19-section requirement specification is ready.', 'success');
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : 'Unable to generate 19-section requirement report.',
      );
    } finally {
      setReportLoading(false);
    }
  };

  const handleUpdateReportSection = (
    sectionKey: string,
    nextItems: string[],
    nextSummary: string,
  ) => {
    if (!discoveryReport) return;
    setDiscoveryReport({
      ...discoveryReport,
      sections: discoveryReport.sections.map((sec) =>
        sec.key === sectionKey
          ? { ...sec, items: nextItems, summary: nextSummary, user_edited: true }
          : sec,
      ),
    });
  };

  const handleExportSummaryPdf = async (overrideBrief?: ProjectBrief) => {
    const targetBrief = overrideBrief || discoveryReport || analysis?.brief;
    if (!targetBrief) return;
    setPdfExporting(true);
    try {
      const blob = await exportBriefPdf(
        targetBrief,
        analysis?.questions ?? [],
        analysis?.deliverables ?? [],
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'briefready-requirement-report.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      recordActivity('Exported PDF document', targetBrief.project_type_label, 'documents');
      pushToast('PDF exported', 'Downloaded briefready-requirement-report.pdf.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to export report PDF.';
      setReportError(msg);
      pushToast('PDF export failed', msg, 'error');
    } finally {
      setPdfExporting(false);
    }
  };

  const persistGuestProjects = (records: SavedProjectRecord[]) => {
    setGuestProjects(records);
    try {
      window.localStorage.setItem(SAVED_PROJECTS_KEY, JSON.stringify(records));
    } catch {
      // Ignore quota issues
    }
  };

  const buildCurrentSavedRecord = useCallback(
    (overrideAnalysis?: AnalyzeResponse | null): SavedProjectRecord => {
      const label = projectName.trim() || archetypeLabel;
      const effectiveAnalysis = overrideAnalysis !== undefined ? overrideAnalysis : analysis;
      return {
        id: activeProjectId || `guest-${Date.now()}`,
        workspaceId: activeWorkspaceId ?? undefined,
        name: label,
        projectDescription: projectDescription || requestText,
        savedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        requestText,
        projectTypeHint,
        archetypeId,
        archetypeLabel,
        selectedFeatureIds,
        customFeatures,
        dayRateUsd,
        completenessPercent: completeness?.overall_percent ?? 0,
        readinessScore: readinessInsights.overallScore,
        confirmedCount: effectiveAnalysis?.counts.confirmed ?? 0,
        unclearCount: effectiveAnalysis?.counts.unclear ?? 0,
        missingCount: effectiveAnalysis?.counts.missing ?? 0,
        analysis: effectiveAnalysis,
        comments: commentsByFinding,
        documents,
        sourceMode: isAuthenticated ? 'cloud' : 'guest',
      };
    },
    [
      projectName,
      archetypeLabel,
      analysis,
      activeProjectId,
      activeWorkspaceId,
      projectDescription,
      requestText,
      projectTypeHint,
      archetypeId,
      selectedFeatureIds,
      customFeatures,
      dayRateUsd,
      completeness,
      readinessInsights.overallScore,
      commentsByFinding,
      documents,
      isAuthenticated,
    ],
  );

  const handleSaveCurrentProject = async (versionLabel = 'Snapshot saved') => {
    const baseRecord = buildCurrentSavedRecord();
    const label = baseRecord.name;

    if (isAuthenticated && authToken) {
      try {
        const saved = await saveCloudProject(authToken, baseRecord, versionLabel);
        setActiveProjectId(saved.id);
        setCloudProjects((prev) => {
          const rest = prev.filter((p) => p.id !== saved.id);
          return [saved, ...rest];
        });
        recordActivity('Saved cloud project', `${label} (v${saved.version ?? 1})`, 'project_history');
        pushToast('Saved to cloud workspace', `"${label}" synced cleanly (v${saved.version ?? 1}).`, 'success');
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Cloud save failed.';
        pushToast('Cloud save error', `${msg} Saving locally instead.`, 'warning');
      }
    }

    const updatedGuest = [
      baseRecord,
      ...guestProjects.filter((p) => p.id !== baseRecord.id).slice(0, 14),
    ];
    setActiveProjectId(baseRecord.id);
    persistGuestProjects(updatedGuest);
    recordActivity('Saved guest snapshot', label, 'project_history');
    pushToast('Project saved locally', `"${label}" saved in browser storage.`, 'success');
  };

  // Sync edits (clarifications, findings, features, documents, comments) back to the active local snapshot
  useEffect(() => {
    if (isAuthenticated || !activeProjectId || !analysis) return;
    setGuestProjects((prev) => {
      const idx = prev.findIndex((p) => p.id === activeProjectId);
      if (idx === -1) return prev;
      const existing = prev[idx];
      const nextComp = completeness?.overall_percent ?? existing.completenessPercent;
      if (
        existing.analysis === analysis &&
        existing.selectedFeatureIds === selectedFeatureIds &&
        existing.customFeatures === customFeatures &&
        existing.documents === documents &&
        existing.comments === commentsByFinding &&
        existing.completenessPercent === nextComp &&
        existing.readinessScore === readinessInsights.overallScore
      ) {
        return prev;
      }
      const updated: SavedProjectRecord = {
        ...existing,
        name: projectName.trim() || existing.name,
        updatedAt: new Date().toISOString(),
        archetypeId,
        archetypeLabel,
        selectedFeatureIds,
        customFeatures,
        completenessPercent: nextComp,
        readinessScore: readinessInsights.overallScore,
        confirmedCount: analysis.counts.confirmed,
        unclearCount: analysis.counts.unclear,
        missingCount: analysis.counts.missing,
        analysis,
        comments: commentsByFinding,
        documents,
      };
      const next = [...prev];
      next[idx] = updated;
      try {
        window.localStorage.setItem(SAVED_PROJECTS_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, [
    isAuthenticated,
    activeProjectId,
    analysis,
    projectName,
    archetypeId,
    archetypeLabel,
    selectedFeatureIds,
    customFeatures,
    completeness?.overall_percent,
    readinessInsights.overallScore,
    commentsByFinding,
    documents,
  ]);

  const handleMigrateGuestProjects = async () => {
    if (!isAuthenticated || !authToken) return;
    try {
      let migratedCount = 0;
      if (guestProjects.length > 0) {
        const migrated = await importGuestProjectsToCloud(
          authToken,
          activeWorkspaceId ?? undefined,
          guestProjects,
        );
        setCloudProjects((prev) => [...migrated, ...prev]);
        persistGuestProjects([]);
        migratedCount += migrated.length;
      }
      const collabMig = await migrateGuestCollabApi(
        authToken,
        activeWorkspaceId ?? undefined,
      );
      migratedCount += collabMig.migrated_count;
      await refreshCloudProjects();
      if (migratedCount > 0) {
        recordActivity(
          'Migrated guest projects',
          `${migratedCount} project(s) moved to cloud workspace`,
          'workspaces',
        );
        pushToast(
          'Guest projects migrated',
          `${migratedCount} browser-local/guest project(s) safely saved to your account.`,
          'success',
        );
      }
    } catch (err) {
      pushToast(
        'Migration failed',
        err instanceof Error ? err.message : 'Unable to migrate guest projects.',
        'error',
      );
    }
  };

  // --- Round 3 Handlers: Smart Questioner, Share Portals, Review Decisions, Versions & Scope Comparison ---

  const ensureCollabSynced = useCallback(
    async (overrideAnalysis?: AnalyzeResponse | null): Promise<CollaborationStateResponse | null> => {
      const record = buildCurrentSavedRecord(overrideAnalysis);
      if (!record.analysis && !record.requestText.trim()) return null;
      setCollabLoading(true);
      try {
        const targetId =
          collabProjectId ||
          (isAuthenticated && activeProjectId && !activeProjectId.startsWith('guest-')
            ? activeProjectId
            : null);
        const state = await ensureCollabProjectApi(authToken, record, targetId);
        setCollabProjectId(state.project_id);
        setCollabState(state);
        return state;
      } catch (err) {
        pushToast(
          'Collaboration sync error',
          err instanceof Error ? err.message : 'Could not sync project collaboration state.',
          'error',
        );
        return null;
      } finally {
        setCollabLoading(false);
      }
    },
    [authToken, activeProjectId, collabProjectId, isAuthenticated, buildCurrentSavedRecord, pushToast],
  );

  const syncAnalysisFromCollabState = useCallback((raw: AnalyzeResponse): AnalyzeResponse => {
    const { brief, deliverables } = syncDerivedOutputs(
      raw.findings,
      raw.brief,
      raw.deliverables,
      raw.project_type_reason,
    );
    return {
      ...raw,
      brief,
      deliverables,
      counts: computeCounts(raw.findings),
    };
  }, []);

  useEffect(() => {
    if (!initialDraft?.collabProjectId) return;
    fetchCollabStateApi(authToken, initialDraft.collabProjectId)
      .then((state) => {
        setCollabState(state);
        if (state.latest_analysis) {
          setAnalysis(syncAnalysisFromCollabState(state.latest_analysis));
          setCommentsByFinding(state.comments || {});
        }
      })
      .catch(() => {
        // ignore if temporary project no longer exists
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshCollabState = useCallback(async () => {
    if (!collabProjectId) return;
    setCollabLoading(true);
    try {
      const state = await fetchCollabStateApi(authToken, collabProjectId);
      setCollabState(state);
      if (state.latest_analysis && analysis) {
        const synced = syncAnalysisFromCollabState(state.latest_analysis);
        setAnalysis(synced);
        setCommentsByFinding(state.comments || {});
      }
    } catch {
      // keep existing local state if refresh fails transiently
    } finally {
      setCollabLoading(false);
    }
  }, [authToken, collabProjectId, analysis, syncAnalysisFromCollabState]);

  const handleGenerateSmartQuestions = async () => {
    if (!analysis) {
      pushToast('Analyse a request first', 'Run analysis on a client request before generating smart questions.', 'warning');
      return;
    }
    setGeneratingSmartQuestions(true);
    try {
      const res = await generateSmartQuestionsApi({
        request_text: analysis.request_text,
        project_type: analysis.project_type,
        domain_context: analysis.meta.domain_context || 'general',
        findings: analysis.findings,
        existing_questions: analysis.questions,
        selected_feature_ids: selectedFeatureIds,
      });
      setGeneratedQuestionsResult(res);
      recordActivity('Generated smart questions', `${res.generated_questions.length} candidate(s) (${res.mode})`, 'client_questions');
      pushToast(
        'Smart questions ready',
        `${res.generated_questions.length} clarification question(s) generated via ${res.mode}.`,
        'success',
      );
    } catch (err) {
      pushToast('Question generation failed', err instanceof Error ? err.message : 'Error generating questions.', 'error');
    } finally {
      setGeneratingSmartQuestions(false);
    }
  };

  const handleAcceptGeneratedQuestions = (items: ClarificationQuestion[]) => {
    if (!analysis || items.length === 0) return;
    const existingIds = new Set(analysis.questions.map((q) => q.id));
    const existingTexts = new Set(analysis.questions.map((q) => q.question.trim().toLowerCase()));
    const merged: ClarificationQuestion[] = [...analysis.questions];
    let added = 0;
    for (const item of items) {
      const norm = item.question.trim().toLowerCase();
      if (existingTexts.has(norm)) continue;
      const safeId = existingIds.has(item.id) ? `${item.id}-${Date.now()}-${added}` : item.id;
      existingIds.add(safeId);
      existingTexts.add(norm);
      merged.push({ ...item, id: safeId, sent_status: item.sent_status || 'draft' });
      added += 1;
    }
    setAnalysis({ ...analysis, questions: merged });
    if (generatedQuestionsResult) {
      const addedNorms = new Set(items.map((i) => i.question.trim().toLowerCase()));
      setGeneratedQuestionsResult({
        ...generatedQuestionsResult,
        generated_questions: generatedQuestionsResult.generated_questions.filter(
          (g) => !addedNorms.has(g.question.trim().toLowerCase()),
        ),
      });
    }
    pushToast('Questions added', `Added ${added} question(s) to your client questionnaire.`, 'success');
  };

  const handleUpdateQuestionMeta = (
    id: string,
    updates: Partial<
      Pick<
        ClarificationQuestion,
        'question_title' | 'question' | 'why_needed' | 'priority' | 'options' | 'sent_status'
      >
    >,
  ) => {
    if (!analysis) return;
    setAnalysis({
      ...analysis,
      questions: analysis.questions.map((q) =>
        q.id === id ? { ...q, ...updates, user_edited: true } : q,
      ),
    });
  };

  const handleMarkAllQuestionsSent = () => {
    if (!analysis) return;
    setAnalysis({
      ...analysis,
      questions: analysis.questions.map((q) =>
        !q.sent_status || q.sent_status === 'draft' ? { ...q, sent_status: 'sent' as const } : q,
      ),
    });
    pushToast('Questionnaire marked sent', 'Question statuses updated to Sent.', 'info');
  };

  const handleExportQuestionnairePdf = async () => {
    if (!analysis) return;
    try {
      const blob = await exportQuestionnairePdfApi({
        project_name: projectName.trim() || archetypeLabel,
        questions: analysis.questions,
        detected_conflicts: generatedQuestionsResult?.detected_conflicts || [],
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'briefready-client-questionnaire.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      pushToast('Questionnaire exported', 'Downloaded briefready-client-questionnaire.pdf.', 'success');
    } catch (err) {
      pushToast('PDF export failed', err instanceof Error ? err.message : 'Unable to export questionnaire.', 'error');
    }
  };

  const handlePublishVersion = async (label: string, summary: string, isPublished = true) => {
    const syncedState = await ensureCollabSynced();
    if (!syncedState) return null;
    try {
      const ver = await publishVersionApi(authToken, syncedState.project_id, {
        label,
        summary,
        is_published: isPublished,
        actor_name: actorName,
      });
      const updated = await fetchCollabStateApi(authToken, syncedState.project_id);
      setCollabState(updated);
      recordActivity('Published version', `v${ver.version_number} — ${ver.label}`, 'version_history');
      pushToast('Version created', `Saved v${ver.version_number}: ${ver.label}.`, 'success');
      return ver;
    } catch (err) {
      pushToast('Publish failed', err instanceof Error ? err.message : 'Unable to save version.', 'error');
      return null;
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!collabProjectId) return;
    try {
      const state = await restoreVersionApi(authToken, collabProjectId, versionId);
      setCollabState(state);
      const latestVer = state.versions[0];
      const snap = (latestVer?.snapshot || {}) as Record<string, unknown>;
      if (state.latest_analysis) {
        setAnalysis(syncAnalysisFromCollabState(state.latest_analysis));
      }
      if (typeof snap.request_text === 'string') setRequestText(snap.request_text);
      if (Array.isArray(snap.selected_feature_ids)) {
        setSelectedFeatureIds(snap.selected_feature_ids as string[]);
      }
      if (Array.isArray(snap.custom_features)) {
        setCustomFeatures(snap.custom_features as CustomFeatureItem[]);
      }
      setCommentsByFinding(state.comments || {});
      recordActivity('Restored version', `Created working revision v${state.current_version}`, 'version_history');
      pushToast('Version restored', `Created working revision v${state.current_version} without overwriting history.`, 'success');
    } catch (err) {
      pushToast('Restore failed', err instanceof Error ? err.message : 'Could not restore version.', 'error');
    }
  };

  const handleCreateShareLink = async (payload: {
    share_kind: ShareKind;
    title: string;
    expires_in_hours?: number | null;
    visibility_config: ShareVisibilityConfig;
    revision_summary: string;
  }): Promise<CreateShareLinkResponse | null> => {
    const syncedState = await ensureCollabSynced();
    if (!syncedState) return null;
    try {
      const res = await createShareLinkApi(authToken, syncedState.project_id, payload);
      setLatestShareResult(res);
      const updated = await fetchCollabStateApi(authToken, syncedState.project_id);
      setCollabState(updated);
      if (payload.share_kind !== 'brief_review' && analysis) {
        handleMarkAllQuestionsSent();
      }
      recordActivity('Shared client link', `${res.share_link.title} (v${res.published_version.version_number})`, 'client_review');
      pushToast('Client link generated', 'Copy and share the unique link — no client signup needed.', 'success');
      return res;
    } catch (err) {
      pushToast('Share link failed', err instanceof Error ? err.message : 'Could not create share link.', 'error');
      return null;
    }
  };

  const handleRevokeShareLink = async (shareId: string) => {
    if (!collabProjectId) return;
    try {
      await revokeShareLinkApi(authToken, collabProjectId, shareId);
      const updated = await fetchCollabStateApi(authToken, collabProjectId);
      setCollabState(updated);
      recordActivity('Revoked share link', shareId, 'client_review');
      pushToast('Share link revoked', 'Client access via that link is now disabled.', 'info');
    } catch (err) {
      pushToast('Revoke failed', err instanceof Error ? err.message : 'Could not revoke link.', 'error');
    }
  };

  const handleReviewClientAnswer = async (payload: {
    question_id: string;
    decision: 'accept' | 'edit_and_accept' | 'decline';
    final_selected_options: string[];
    final_custom_answer: string;
    review_note: string;
    promote_related_finding: boolean;
  }) => {
    if (!collabProjectId) return;
    try {
      const state = await reviewClientQuestionAnswerApi(authToken, collabProjectId, payload);
      setCollabState(state);
      if (state.latest_analysis) {
        const synced = syncAnalysisFromCollabState(state.latest_analysis);
        setAnalysis(synced);
        void syncRecommendations({
          archId: archetypeId,
          featureIds: selectedFeatureIds,
          customs: customFeatures,
          dismissed: dismissedFeatureIds,
          qs: synced.questions,
          rateUsd: dayRateUsd,
        });
      }
      recordActivity('Reviewed client answer', `${payload.decision} on ${payload.question_id}`, 'client_questions');
      pushToast('Client answer processed', 'Readiness & clarification status updated explicitly.', 'success');
    } catch (err) {
      pushToast('Review failed', err instanceof Error ? err.message : 'Could not update client answer.', 'error');
    }
  };

  const handleResolveFeedbackDecision = async (payload: {
    finding_id: string;
    decision: 'accept_change' | 'reject_feedback' | 'mark_approved' | 'reset_pending';
    updated_title?: string | null;
    updated_explanation?: string | null;
    updated_status?: FindingStatus | null;
    freelancer_note: string;
  }) => {
    if (!collabProjectId) return;
    try {
      const state = await resolveFreelancerFeedbackApi(authToken, collabProjectId, payload);
      setCollabState(state);
      if (state.latest_analysis) {
        setAnalysis(syncAnalysisFromCollabState(state.latest_analysis));
      }
      recordActivity('Updated approval status', `${payload.decision} on ${payload.finding_id}`, 'client_review');
      pushToast('Approval decision saved', 'Requirement collaboration state updated cleanly.', 'success');
    } catch (err) {
      pushToast('Update failed', err instanceof Error ? err.message : 'Could not save decision.', 'error');
    }
  };

  const handleRunScopeComparison = async (baseVersionId: string, targetVersionId: string) => {
    const syncedState = await ensureCollabSynced();
    if (!syncedState) return null;
    setComparingVersions(true);
    try {
      const workingSnap =
        baseVersionId === 'current' || targetVersionId === 'current'
          ? {
              version: syncedState.current_version,
              name: projectName.trim() || archetypeLabel,
              selected_feature_ids: selectedFeatureIds,
              custom_features: customFeatures,
              completeness_percent: completeness?.overall_percent ?? 0,
              readiness_score: readinessInsights.overallScore,
              analysis,
              scope_estimation: scopeEstimation,
            }
          : null;
      const result = await compareVersionsApi(authToken, syncedState.project_id, {
        base_version_id: baseVersionId,
        target_version_id: targetVersionId,
        working_snapshot: workingSnap,
      });
      setCompareResult(result);
      recordActivity(
        'Compared brief versions',
        `v${result.base_version_number} vs v${result.target_version_number} (+${result.counts.added} / -${result.counts.removed} / ~${result.counts.modified})`,
        'scope_comparison',
      );
      return result;
    } catch (err) {
      pushToast('Comparison failed', err instanceof Error ? err.message : 'Could not compare versions.', 'error');
      return null;
    } finally {
      setComparingVersions(false);
    }
  };

  const handleExportScopeComparisonPdf = async (report: ScopeCompareResponse) => {
    try {
      const blob = await exportScopeComparisonPdfApi(report);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `briefready-scope-diff-v${report.base_version_number}-v${report.target_version_number}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      pushToast('Comparison PDF exported', 'Downloaded scope comparison report.', 'success');
    } catch (err) {
      pushToast('Export failed', err instanceof Error ? err.message : 'Could not export scope PDF.', 'error');
    }
  };

  const handleLoadSavedProject = async (id: string, targetPage: AppPage = 'requirement_analysis') => {
    const target = savedProjects.find((p) => p.id === id) || guestProjects.find((p) => p.id === id);
    if (!target) return;
    setActiveProjectId(target.id);
    setProjectName(target.name);
    setProjectDescription(target.projectDescription);
    setRequestText(target.requestText);
    setProjectTypeHint(target.projectTypeHint);
    setArchetypeId(target.archetypeId);
    setSelectedFeatureIds(target.selectedFeatureIds);
    setCustomFeatures(target.customFeatures || []);
    setDayRateUsd(target.dayRateUsd);
    setCommentsByFinding(target.comments || {});
    setDocuments(target.documents || []);
    setDiscoveryReport(null);
    setCompareResult(null);
    setLatestShareResult(null);
    setGeneratedQuestionsResult(null);
    setCollabProjectId(target.sourceMode === 'cloud' ? target.id : null);
    setCollabState(null);

    if (isAuthenticated && authToken && target.sourceMode === 'cloud') {
      fetchProjectVersions(authToken, target.id)
        .then(setActiveProjectVersions)
        .catch(() => setActiveProjectVersions([]));
      fetchCollabStateApi(authToken, target.id)
        .then(setCollabState)
        .catch(() => setCollabState(null));
    } else {
      setActiveProjectVersions([]);
    }

    if (target.analysis) {
      setAnalysis(target.analysis);
      setSelectedFindingId(target.analysis.findings[0]?.id ?? null);
      setActivePage(targetPage);
      void syncRecommendations({
        archId: target.archetypeId,
        featureIds: target.selectedFeatureIds,
        customs: target.customFeatures || [],
        dismissed: [],
        qs: target.analysis.questions,
        rateUsd: target.dayRateUsd,
      });
    } else if (target.requestText.trim()) {
      setLoading(true);
      try {
        const res = await analyzeRequest(target.requestText, target.projectTypeHint);
        setAnalysis(res);
        setSelectedFindingId(res.findings[0]?.id ?? null);
        setActivePage(targetPage);
        void syncRecommendations({
          archId: target.archetypeId,
          featureIds: target.selectedFeatureIds,
          customs: target.customFeatures || [],
          dismissed: [],
          qs: res.questions,
          rateUsd: target.dayRateUsd,
        });
      } finally {
        setLoading(false);
      }
    } else {
      setActivePage('feature_library');
    }
    pushToast('Project loaded', `Opened "${target.name}".`, 'info');
  };

  const handleDeleteSavedProject = async (id: string) => {
    const isCloud = cloudProjects.some((p) => p.id === id);
    if (isAuthenticated && authToken && isCloud) {
      try {
        await deleteCloudProject(authToken, id);
        setCloudProjects((prev) => prev.filter((p) => p.id !== id));
        pushToast('Project deleted', 'Removed project from your cloud workspace.', 'info');
        return;
      } catch (err) {
        pushToast(
          'Delete failed',
          err instanceof Error ? err.message : 'Unable to delete cloud project.',
          'error',
        );
        return;
      }
    }
    persistGuestProjects(guestProjects.filter((p) => p.id !== id));
    pushToast('Project removed', 'Removed snapshot from local browser storage.', 'info');
  };

  const handleClearAllSavedProjects = () => {
    persistGuestProjects([]);
    pushToast('Local projects cleared', 'All browser snapshots deleted.', 'info');
  };

  const handleSaveDocumentVersion = (docBrief: ProjectBrief, label: string) => {
    const titleLabel = projectName.trim() || archetypeLabel;
    registerDocumentSnapshot(`${titleLabel} — ${label}`, 'project_brief', docBrief, titleLabel);
    void handleSaveCurrentProject(label);
  };

  // Live actionable notifications derived purely from real state
  const notifications = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      description: string;
      severity: 'info' | 'warning' | 'error';
      targetPage: AppPage;
      read: boolean;
    }> = [];

    if (analysis && readinessInsights.highPriorityOpenCount > 0) {
      const id = `notif-high-${readinessInsights.highPriorityOpenCount}`;
      items.push({
        id,
        title: `${readinessInsights.highPriorityOpenCount} HIGH-priority decision(s) open`,
        description: 'Answer critical client questions to stabilize project scope and timeline.',
        severity: 'warning',
        targetPage: 'requirement_analysis',
        read: dismissedNotificationIds.includes(id),
      });
    }

    if (missingDependencies.length > 0) {
      const id = `notif-deps-${missingDependencies.length}`;
      items.push({
        id,
        title: `${missingDependencies.length} missing feature dependency alert(s)`,
        description: missingDependencies[0].reason,
        severity: 'error',
        targetPage: 'feature_library',
        read: dismissedNotificationIds.includes(id),
      });
    }

    if (isAuthenticated && guestProjects.length > 0) {
      const id = `notif-migrate-${guestProjects.length}`;
      items.push({
        id,
        title: `${guestProjects.length} local guest project(s) ready to migrate`,
        description: 'Move browser-local drafts safely into your authenticated cloud workspace.',
        severity: 'info',
        targetPage: 'workspaces',
        read: dismissedNotificationIds.includes(id),
      });
    }

    return items;
  }, [
    analysis,
    readinessInsights.highPriorityOpenCount,
    missingDependencies,
    isAuthenticated,
    guestProjects.length,
    dismissedNotificationIds,
  ]);

  const markAllNotificationsRead = () => {
    setDismissedNotificationIds(notifications.map((n) => n.id));
  };

  // Global search across active findings, catalog features, and saved projects
  const searchGlobalItems = useCallback(
    (query: string) => {
      const q = query.trim().toLowerCase();
      if (!q) return [];
      const results: Array<{
        id: string;
        kind: 'Requirement' | 'Project' | 'Feature';
        title: string;
        subtitle: string;
        onSelect: () => void;
      }> = [];

      if (analysis) {
        analysis.findings.forEach((f) => {
          if (
            f.title.toLowerCase().includes(q) ||
            f.source_phrase.toLowerCase().includes(q) ||
            f.category.toLowerCase().includes(q)
          ) {
            results.push({
              id: `req-${f.id}`,
              kind: 'Requirement',
              title: f.title,
              subtitle: `${f.status.toUpperCase()} · ${f.category}`,
              onSelect: () => {
                setSelectedFindingId(f.id);
                setAnalysisSubTab('requirements');
                setActivePage('requirement_analysis');
              },
            });
          }
        });
      }

      savedProjects.forEach((p) => {
        if (p.name.toLowerCase().includes(q) || p.archetypeLabel.toLowerCase().includes(q)) {
          results.push({
            id: `proj-${p.id}`,
            kind: 'Project',
            title: p.name,
            subtitle: `${p.archetypeLabel} · ${p.completenessPercent}% complete`,
            onSelect: () => {
              void handleLoadSavedProject(p.id, 'requirement_analysis');
            },
          });
        }
      });

      (catalog?.features ?? []).forEach((feat) => {
        if (feat.name.toLowerCase().includes(q) || feat.category.toLowerCase().includes(q)) {
          results.push({
            id: `feat-${feat.id}`,
            kind: 'Feature',
            title: feat.name,
            subtitle: feat.category,
            onSelect: () => setActivePage('feature_library'),
          });
        }
      });

      return results.slice(0, 10);
    },
    [analysis, savedProjects, catalog, handleLoadSavedProject],
  );

  // Aggregate metrics across projects + active workspace (zero fake numbers)
  const dashboardStats = useMemo(() => {
    const projectMap = new Map<string, SavedProjectRecord>();
    savedProjects.forEach((p) => projectMap.set(p.id, p));
    const storedList = Array.from(projectMap.values());
    const hasUnsavedActive = Boolean(analysis && !activeProjectId);
    const totalProjects = storedList.length + (hasUnsavedActive ? 1 : 0);

    const completedBriefs =
      storedList.filter((p) => (p.readinessScore ?? p.completenessPercent) >= 75 || (p.documents?.length ?? 0) > 1).length +
      (finalBriefGenerated ? 1 : 0);

    const pendingRequirements = analysis
      ? analysis.counts.unclear + analysis.counts.missing
      : storedList.reduce((acc, p) => acc + p.unclearCount + p.missingCount, 0);

    const unresolvedQuestions = analysis
      ? clarificationStats?.remainingQuestions ?? 0
      : storedList.reduce((acc, p) => acc + p.missingCount + p.unclearCount, 0);

    return {
      totalProjects,
      completedBriefs,
      pendingRequirements,
      unresolvedQuestions,
      readinessScore: analysis
        ? readinessInsights.overallScore
        : storedList.length > 0
          ? Math.round(
              storedList.reduce(
                (acc, p) => acc + (p.readinessScore ?? p.completenessPercent),
                0,
              ) / storedList.length,
            )
          : 0,
    };
  }, [
    savedProjects,
    analysis,
    activeProjectId,
    finalBriefGenerated,
    clarificationStats,
    readinessInsights.overallScore,
  ]);

  return {
    activePage,
    navigateTo,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    health,
    toasts,
    dismissToast,
    activeProjectId,
    projectName,
    setProjectName,
    projectDescription,
    setProjectDescription,
    requestText,
    setRequestText,
    projectTypeHint,
    setProjectTypeHint,
    defaultProjectTypeHint,
    setDefaultProjectTypeHint,
    loading,
    error,
    analysis,
    analysisSubTab,
    setAnalysisSubTab,
    selectedFindingId,
    setSelectedFindingId,
    generatingBrief,
    briefGenError,
    finalBriefGenerated,
    commentsByFinding,
    documents,
    catalog,
    catalogLoading,
    catalogError,
    catalogUsingCache,
    retryCatalog: () => void loadCatalog(true),
    retryHealth,
    recommendError,
    archetypeId,
    archetypeLabel,
    featureById,
    featureNameById,
    suggestedFeatures,
    selectedFeatureIds,
    selectionHistory,
    customFeatures,
    recommendations,
    missingDependencies,
    incompatibilities,
    completeness,
    scopeEstimation,
    recommendLoading,
    dayRateUsd,
    discoveryReport,
    reportLoading,
    reportError,
    pdfExporting,
    savedProjects,
    guestProjects,
    cloudProjects,
    cloudLoading,
    activeProjectVersions,
    activityLog,
    collabProjectId,
    collabState,
    collabLoading,
    generatedQuestionsResult,
    generatingSmartQuestions,
    latestShareResult,
    compareResult,
    comparingVersions,
    clarificationStats,
    readinessInsights,
    dashboardStats,
    notifications,
    markAllNotificationsRead,
    searchGlobalItems,
    startNewProject,
    launchExample,
    runAnalysis,
    handleUpdateFinding,
    handleAddRequirement,
    handleAddFindingComment,
    handleEditQuestion,
    handleDeleteQuestion,
    handleMoveQuestion,
    handleAddQuestion,
    handleSaveQuestionAnswer,
    handleReopenQuestion,
    handleGenerateFinalBrief,
    handleEditBriefSection,
    handleResetBriefSection,
    handleToggleDeliverable,
    handleUpdateDeliverable,
    handleRemoveOptionalDeliverable,
    handleAddDeliverable,
    handleToggleFeature,
    handleAddFeaturesBulk,
    handleClearSelections,
    handleUndoSelection,
    handleChangeArchetype,
    handleDismissRecommendation,
    handleAddCustomFeature,
    handleRemoveCustomFeature,
    handleChangeDayRateUsd,
    handleGenerateReport,
    handleUpdateReportSection,
    handleExportSummaryPdf,
    handleSaveCurrentProject,
    handleMigrateGuestProjects,
    handleLoadSavedProject,
    handleDeleteSavedProject,
    handleClearAllSavedProjects,
    handleSaveDocumentVersion,
    ensureCollabSynced,
    refreshCollabState,
    handleGenerateSmartQuestions,
    handleAcceptGeneratedQuestions,
    handleUpdateQuestionMeta,
    handleMarkAllQuestionsSent,
    handleExportQuestionnairePdf,
    handlePublishVersion,
    handleRestoreVersion,
    handleCreateShareLink,
    handleRevokeShareLink,
    handleReviewClientAnswer,
    handleResolveFeedbackDecision,
    handleRunScopeComparison,
    handleExportScopeComparisonPdf,
  };
}
