import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnalyzeResponse,
  AnswerStatus,
  AppPage,
  ClarificationQuestion,
  CompletenessScore,
  CustomFeatureItem,
  DeliverableItem,
  FeatureCatalogItem,
  FeatureCatalogResponse,
  FeatureDependencyAlert,
  FeatureIncompatibilityAlert,
  FeatureRecommendationItem,
  FindingItem,
  HealthResponse,
  PriorityLevel,
  ProjectBrief,
  ProjectTypeHint,
  SavedProjectRecord,
  ScopeEstimation,
  SelectionMode,
  ToastMessage,
} from '../types/analysis';
import {
  analyzeCustomFeature,
  analyzeRequest,
  exportBriefPdf,
  fetchFeatureCatalog,
  fetchFeatureRecommendations,
  fetchHealth,
  generateFinalBrief,
  generateRequirementReport,
} from '../services/api';
import { computeCounts, getClarificationStats, syncDerivedOutputs } from '../utils/briefSync';
import { AnalysisSubTab } from '../features/analysis/RequirementAnalysisView';
import { SidebarCategory } from '../features/discovery/categoryMapping';

export const MAX_CHARS = 10000;
const SAVED_PROJECTS_KEY = 'briefready_saved_projects_v2';

export function useBriefReadyWorkspace() {
  const [activePage, setActivePage] = useState<AppPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Core Project & Analysis State
  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [requestText, setRequestText] = useState('');
  const [defaultProjectTypeHint, setDefaultProjectTypeHint] =
    useState<ProjectTypeHint>('auto');
  const [projectTypeHint, setProjectTypeHint] = useState<ProjectTypeHint>('auto');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const [analysisSubTab, setAnalysisSubTab] = useState<AnalysisSubTab>('overview');
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [briefGenError, setBriefGenError] = useState<string | null>(null);
  const [finalBriefGenerated, setFinalBriefGenerated] = useState(false);

  // Discovery & Feature Builder State
  const [catalog, setCatalog] = useState<FeatureCatalogResponse | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [archetypeId, setArchetypeId] = useState('general_software');
  const [selectedFeatureIds, setSelectedFeatureIds] = useState<string[]>([]);
  const [selectionHistory, setSelectionHistory] = useState<string[][]>([]);
  const [customFeatures, setCustomFeatures] = useState<CustomFeatureItem[]>([]);
  const [dismissedFeatureIds, setDismissedFeatureIds] = useState<string[]>([]);
  const [recommendations, setRecommendations] = useState<FeatureRecommendationItem[]>([]);
  const [missingDependencies, setMissingDependencies] = useState<FeatureDependencyAlert[]>([]);
  const [incompatibilities, setIncompatibilities] = useState<FeatureIncompatibilityAlert[]>([]);
  const [completeness, setCompleteness] = useState<CompletenessScore | null>(null);
  const [scopeEstimation, setScopeEstimation] = useState<ScopeEstimation | null>(null);
  const [recommendLoading, setRecommendLoading] = useState(false);

  // Scope Report, Estimation & Browser-Local Saved Projects
  const [dayRateUsd, setDayRateUsd] = useState<number>(350);
  const [discoveryReport, setDiscoveryReport] = useState<ProjectBrief | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [pdfExporting, setPdfExporting] = useState(false);

  const [savedProjects, setSavedProjects] = useState<SavedProjectRecord[]>(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_PROJECTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SavedProjectRecord[]) : [];
    } catch {
      return [];
    }
  });

  const recommendSeqRef = useRef(0);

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
      } catch {
        // Ignore transient background refresh errors cleanly
      } finally {
        if (seq === recommendSeqRef.current) {
          setRecommendLoading(false);
        }
      }
    },
    [],
  );

  // Initial health & catalog load
  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch(() => setHealth(null));

    let active = true;
    setCatalogLoading(true);
    fetchFeatureCatalog()
      .then((res) => {
        if (active && res && Array.isArray(res.features)) {
          setCatalog(res);
          void syncRecommendations({
            archId: 'general_software',
            featureIds: [],
            customs: [],
            dismissed: [],
            qs: [],
            rateUsd: 350,
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, [syncRecommendations]);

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
    async (overrideText?: string, overrideHint?: ProjectTypeHint) => {
      const textToAnalyse = overrideText ?? requestText;
      const hintToUse = overrideHint ?? projectTypeHint;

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
      try {
        const result = await analyzeRequest(textToAnalyse, hintToUse);
        setAnalysis(result);
        if (!projectDescription.trim()) {
          setProjectDescription(result.discovery?.client_objective || result.request_text);
        }
        setSelectedFindingId(result.findings[0]?.id ?? null);
        setAnalysisSubTab('overview');
        applyDiscoveryFromResult(result);
        setActivePage('requirement_analysis');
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
      applyDiscoveryFromResult,
      pushToast,
    ],
  );

  const startNewProject = useCallback(() => {
    setProjectName('');
    setProjectDescription('');
    setRequestText('');
    setProjectTypeHint(defaultProjectTypeHint);
    setError(null);
    setAnalysis(null);
    setDiscoveryReport(null);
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
      setProjectName('');
      setProjectDescription('');
      setRequestText(text);
      setProjectTypeHint(hint);
      setError(null);
      void runAnalysis(text, hint);
    },
    [runAnalysis],
  );

  const navigateTo = useCallback(
    (page: AppPage) => {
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
    [catalog, catalogLoading],
  );

  // Finding & Clarification Handlers
  const handleUpdateFinding = (
    findingId: string,
    updates: Partial<Pick<FindingItem, 'title' | 'explanation' | 'status'>>,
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
      setAnalysis({
        ...analysis,
        brief: { ...response.brief, sections: mergedSections },
        deliverables: response.deliverables,
      });
      setFinalBriefGenerated(true);
      setAnalysisSubTab('brief');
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

  // Report, Export & Saved Projects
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

  const handleExportSummaryPdf = async () => {
    const targetBrief = discoveryReport || analysis?.brief;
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
      pushToast('PDF exported', 'Downloaded briefready-requirement-report.pdf.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to export report PDF.';
      setReportError(msg);
      pushToast('PDF export failed', msg, 'error');
    } finally {
      setPdfExporting(false);
    }
  };

  const persistSavedProjects = (records: SavedProjectRecord[]) => {
    setSavedProjects(records);
    try {
      window.localStorage.setItem(SAVED_PROJECTS_KEY, JSON.stringify(records));
    } catch {
      // Ignore quota issues
    }
  };

  const handleSaveCurrentProject = () => {
    const label = projectName.trim() || archetypeLabel;
    const record: SavedProjectRecord = {
      id: `proj-${Date.now()}`,
      name: label,
      projectDescription: projectDescription || requestText,
      savedAt: new Date().toISOString(),
      requestText,
      projectTypeHint,
      archetypeId,
      archetypeLabel,
      selectedFeatureIds,
      customFeatures,
      dayRateUsd,
      completenessPercent: completeness?.overall_percent ?? 0,
      confirmedCount: analysis?.counts.confirmed ?? 0,
      unclearCount: analysis?.counts.unclear ?? 0,
      missingCount: analysis?.counts.missing ?? 0,
      analysis,
    };
    persistSavedProjects([record, ...savedProjects.slice(0, 14)]);
    pushToast('Project saved locally', `"${label}" saved in browser storage.`, 'success');
  };

  const handleLoadSavedProject = async (id: string) => {
    const target = savedProjects.find((p) => p.id === id);
    if (!target) return;
    setProjectName(target.name);
    setProjectDescription(target.projectDescription);
    setRequestText(target.requestText);
    setProjectTypeHint(target.projectTypeHint);
    setArchetypeId(target.archetypeId);
    setSelectedFeatureIds(target.selectedFeatureIds);
    setCustomFeatures(target.customFeatures || []);
    setDayRateUsd(target.dayRateUsd);
    setDiscoveryReport(null);

    if (target.analysis) {
      setAnalysis(target.analysis);
      setSelectedFindingId(target.analysis.findings[0]?.id ?? null);
      setActivePage('saved_requirements');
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
        setActivePage('saved_requirements');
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
    pushToast('Project loaded', `Resumed "${target.name}".`, 'info');
  };

  const handleDeleteSavedProject = (id: string) => {
    persistSavedProjects(savedProjects.filter((p) => p.id !== id));
    pushToast('Project removed', 'Removed snapshot from local browser storage.', 'info');
  };

  const handleClearAllSavedProjects = () => {
    persistSavedProjects([]);
    pushToast('Local projects cleared', 'All browser snapshots deleted.', 'info');
  };

  return {
    activePage,
    navigateTo,
    mobileMenuOpen,
    setMobileMenuOpen,
    health,
    toasts,
    dismissToast,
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
    catalog,
    catalogLoading,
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
    clarificationStats,
    startNewProject,
    launchExample,
    runAnalysis,
    handleUpdateFinding,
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
    handleLoadSavedProject,
    handleDeleteSavedProject,
    handleClearAllSavedProjects,
  };
}
