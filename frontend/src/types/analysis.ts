export type ProjectType = 'website' | 'ecommerce' | 'mobile_app' | 'general_software';
export type ProjectTypeHint = 'auto' | ProjectType;
export type FindingStatus = 'confirmed' | 'unclear' | 'missing';
export type PriorityLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type OriginType = 'ai+verified' | 'rule_detected' | 'checklist_gap' | 'user_edited';
export type SelectionMode = 'single' | 'multiple';
export type AnswerStatus = 'unanswered' | 'answered' | 'not_decided';

export interface EvidenceSpan {
  phrase: string;
  start_char: number;
  end_char: number;
  verified_by_code: boolean;
}

export interface FindingItem {
  id: string;
  title: string;
  category: string;
  status: FindingStatus;
  priority: PriorityLevel;
  source_phrase: string;
  evidence: EvidenceSpan | null;
  explanation: string;
  why_needed?: string | null;
  vague_terms_detected: string[];
  checklist_slot_id: string | null;
  brief_section: string;
  origin: OriginType;
  question_id: string | null;
  user_edited: boolean;
}

export interface ClarificationQuestion {
  id: string;
  finding_id: string;
  priority: PriorityLevel;
  question: string;
  related_topic: string;
  status_context: 'unclear' | 'missing';
  why_needed: string;
  selection_mode: SelectionMode;
  options: string[];
  allow_other: boolean;
  allow_not_decided: boolean;
  selected_options: string[];
  custom_answer: string;
  not_decided: boolean;
  answer_status: AnswerStatus;
  brief_category: string;
  source_evidence_phrase?: string | null;
  user_edited: boolean;
}

export interface BriefSection {
  key: string;
  title: string;
  items: string[];
  summary: string;
  status_tag: 'confirmed_only' | 'to_be_clarified' | 'to_be_confirmed' | 'mixed';
  user_edited: boolean;
}

export interface ProjectBrief {
  banner: string;
  project_type_label: string;
  sections: BriefSection[];
}

export interface DeliverableItem {
  id: string;
  name: string;
  description: string;
  group: 'confirmed' | 'unresolved' | 'optional_suggestion';
  status: 'confirmed' | 'unresolved' | 'optional';
  source_finding_id: string | null;
  completed: boolean;
  notes: string;
  user_edited: boolean;
}

export interface VagueMatch {
  term: string;
  category: string;
  priority: PriorityLevel;
  start_char: number;
  end_char: number;
  reason: string;
  question: string;
}

export interface RuleScanSummary {
  vague_terms: VagueMatch[];
  dates_detected: string[];
  numbers_detected: string[];
  technologies_detected: string[];
  integrations_detected: string[];
  explicit_features_detected: string[];
  prompt_injection_flagged: boolean;
  prompt_injection_signals: string[];
}

export interface AnalysisMeta {
  schema_version: string;
  mode: 'llm+rules' | 'rules_only';
  notice: string;
  fallback_reason: string | null;
  vague_dict_version: string;
  checklist_version: string;
  ai_provider: string;
  domain_context?: string;
  prompt_injection_flagged: boolean;
  rejected_candidates_count: number;
  processing_ms: number;
}

export interface FeatureNextEdge {
  feature_id: string;
  reason: string;
}

export interface FeatureCatalogItem {
  id: string;
  name: string;
  category: string;
  category_code: string;
  completeness_domain: string;
  description: string;
  why_useful: string;
  real_world_example: string;
  level: 'basic' | 'intermediate' | 'advanced';
  project_types: string[];
  priority: 'required' | 'recommended' | 'optional';
  complexity: 'low' | 'medium' | 'high';
  effort_days: number;
  dependencies: string[];
  related_features: string[];
  recommended_next: FeatureNextEdge[];
  incompatible_with: string[];
  technical_tags: string[];
}

export interface ArchetypeInfo {
  id: string;
  label: string;
  core_project_type: ProjectType;
  domain_context: string;
  description: string;
  core_feature_ids: string[];
  missing_essential_ids: string[];
  suggested_advanced_ids: string[];
  target_audience: string;
  default_user_roles: string[];
  requires_payment: boolean;
  requires_notifications: boolean;
}

export interface FeatureCatalogResponse {
  version: string;
  categories: Array<{ code: string; name: string }>;
  features: FeatureCatalogItem[];
  archetypes: ArchetypeInfo[];
}

export interface FeatureRecommendationItem {
  feature_id: string;
  feature_name: string;
  category: string;
  priority: 'required' | 'recommended' | 'optional';
  level: 'basic' | 'intermediate' | 'advanced';
  depth: number;
  source_feature_id: string;
  source_feature_name: string;
  reason: string;
  dependencies: string[];
  complexity: 'low' | 'medium' | 'high';
}

export interface FeatureDependencyAlert {
  feature_id: string;
  feature_name: string;
  required_by_id: string;
  required_by_name: string;
  reason: string;
}

export interface FeatureIncompatibilityAlert {
  feature_a_id: string;
  feature_a_name: string;
  feature_b_id: string;
  feature_b_name: string;
  reason: string;
}

export interface CompletenessBreakdownItem {
  key: string;
  label: string;
  percent: number;
  covered: number;
  target: number;
  applicable: boolean;
  missing_items: string[];
}

export interface CompletenessScore {
  overall_percent: number;
  breakdown: CompletenessBreakdownItem[];
  critical_missing: string[];
}

export interface CustomFeatureItem {
  id: string;
  name: string;
  description: string;
  category: string;
  complexity: 'low' | 'medium' | 'high';
  inferred_dependencies: string[];
  related_feature_ids: string[];
}

export interface ScopeEstimation {
  project_archetype: string;
  selected_count: number;
  mandatory_features: string[];
  recommended_features: string[];
  optional_features: string[];
  custom_features: string[];
  technical_dependencies: string[];
  suggested_tech_stack: string[];
  frontend_requirements: string[];
  backend_requirements: string[];
  database_requirements: string[];
  api_requirements: string[];
  third_party_integrations: string[];
  security_requirements: string[];
  complexity_tier: 'Low' | 'Medium' | 'High' | 'Enterprise';
  estimated_days_range: string;
  estimated_timeline: string;
  indicative_estimate_usd: string;
}

export interface DiscoverySnapshot {
  archetype_id: string;
  archetype_label: string;
  archetype_description: string;
  client_objective: string;
  target_audience: string;
  default_user_roles: string[];
  detected_feature_ids: string[];
  missing_feature_ids: string[];
  suggested_advanced_ids: string[];
  recommended_next: FeatureRecommendationItem[];
  completeness: CompletenessScore;
  scope_estimation: ScopeEstimation;
}

export interface FeatureRecommendResponse {
  recommendations: FeatureRecommendationItem[];
  missing_dependencies: FeatureDependencyAlert[];
  incompatibilities: FeatureIncompatibilityAlert[];
  completeness: CompletenessScore;
  scope_estimation: ScopeEstimation;
}

export interface RequirementReportResponse {
  report: ProjectBrief;
  completeness: CompletenessScore;
  scope_estimation: ScopeEstimation;
}

export interface AnalyzeResponse {
  request_text: string;
  project_type: ProjectType;
  project_type_confidence: 'high' | 'medium' | 'low';
  project_type_reason: string;
  domain_context?: string;
  counts: {
    confirmed: number;
    unclear: number;
    missing: number;
    total_findings: number;
  };
  findings: FindingItem[];
  questions: ClarificationQuestion[];
  brief: ProjectBrief;
  deliverables: DeliverableItem[];
  rule_scan: RuleScanSummary;
  meta: AnalysisMeta;
  discovery?: DiscoverySnapshot | null;
}

export interface FinalBriefResponse {
  brief: ProjectBrief;
  deliverables: DeliverableItem[];
  summary: {
    total_requirements: number;
    confirmed_requirements: number;
    answered_questions: number;
    remaining_questions: number;
  };
}

export interface HealthResponse {
  status: 'ok';
  app_name: string;
  version: string;
  schema_version: string;
  ai_configured: boolean;
  ai_provider: string;
  vague_dict_version: string;
  checklist_version: string;
}

export type ResultsTab =
  | 'overview'
  | 'feature_builder'
  | 'requirements'
  | 'evidence'
  | 'questions'
  | 'brief'
  | 'deliverables'
  | 'scope_report';

export type AppPage =
  | 'dashboard'
  | 'new_project'
  | 'my_projects'
  | 'requirement_analysis'
  | 'feature_library'
  | 'saved_requirements'
  | 'settings';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface SavedProjectRecord {
  id: string;
  name: string;
  projectDescription: string;
  savedAt: string;
  requestText: string;
  projectTypeHint: ProjectTypeHint;
  archetypeId: string;
  archetypeLabel: string;
  selectedFeatureIds: string[];
  customFeatures: CustomFeatureItem[];
  dayRateUsd: number;
  completenessPercent: number;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  analysis?: AnalyzeResponse | null;
}
