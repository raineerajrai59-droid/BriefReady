export type ProjectType = 'website' | 'ecommerce' | 'mobile_app' | 'general_software';
export type ProjectTypeHint = 'auto' | ProjectType;
export type FindingStatus = 'confirmed' | 'unclear' | 'missing';
export type PriorityLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type OriginType = 'ai+verified' | 'rule_detected' | 'checklist_gap' | 'user_edited';
export type SourceOriginType =
  | 'explicit_evidence'
  | 'rule_detected'
  | 'ai_inference'
  | 'checklist_inference'
  | 'user_added';
export type SelectionMode = 'single' | 'multiple';
export type AnswerStatus = 'unanswered' | 'answered' | 'not_decided';
export type CollaborationStatus = 'pending_review' | 'approved' | 'changes_requested' | 'rejected';
export type QuestionIssueType = 'missing' | 'unclear' | 'incomplete' | 'conflict' | 'technical_decision';
export type QuestionSentStatus = 'draft' | 'sent' | 'responded' | 'accepted' | 'declined';

export interface EvidenceSpan {
  phrase: string;
  start_char: number;
  end_char: number;
  verified_by_code: boolean;
}

export interface RequirementComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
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
  parent_id?: string | null;
  depends_on?: string[];
  related_finding_ids?: string[];
  source_type?: SourceOriginType;
  reasoning?: string;
  collaboration_status?: CollaborationStatus;
  client_feedback_note?: string;
  suggested_change_text?: string;
  last_updated_by?: string;
  last_updated_at?: string | null;
}

export interface ClarificationQuestion {
  id: string;
  finding_id: string;
  priority: PriorityLevel;
  question: string;
  question_title?: string;
  related_topic: string;
  status_context: 'unclear' | 'missing';
  why_needed: string;
  issue_type?: QuestionIssueType;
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
  sent_status?: QuestionSentStatus;
  client_selected_options?: string[];
  client_custom_answer?: string;
  client_not_decided?: boolean;
  client_submitted_at?: string | null;
  freelancer_review_note?: string;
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
  auth_enabled?: boolean;
  smtp_configured?: boolean;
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
  | 'workspaces'
  | 'new_project'
  | 'requirement_analysis'
  | 'client_questions'
  | 'client_review'
  | 'version_history'
  | 'scope_comparison'
  | 'feature_library'
  | 'traceability'
  | 'documents'
  | 'project_history'
  | 'settings'
  | 'help_support';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface DocumentRecord {
  id: string;
  title: string;
  docType: 'project_brief' | 'requirement_report';
  version: number;
  updatedAt: string;
  brief: ProjectBrief;
  projectName: string;
}

export interface SavedProjectRecord {
  id: string;
  workspaceId?: string;
  name: string;
  projectDescription: string;
  savedAt: string;
  updatedAt?: string;
  requestText: string;
  projectTypeHint: ProjectTypeHint;
  archetypeId: string;
  archetypeLabel: string;
  selectedFeatureIds: string[];
  customFeatures: CustomFeatureItem[];
  dayRateUsd: number;
  completenessPercent: number;
  readinessScore?: number;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  analysis?: AnalyzeResponse | null;
  comments?: Record<string, RequirementComment[]>;
  documents?: DocumentRecord[];
  version?: number;
  sourceMode?: 'guest' | 'cloud';
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
}

export interface WorkspaceRecord {
  id: string;
  name: string;
  description: string;
  project_count: number;
  created_at: string;
  updated_at: string;
}

export interface AuthSessionResponse {
  access_token: string;
  token_type: string;
  expires_at: string;
  remember_me: boolean;
  user: UserProfile;
  workspaces: WorkspaceRecord[];
}

export interface ForgotPasswordResponse {
  message: string;
  smtp_configured: boolean;
  email_sent: boolean;
}

export interface ProjectVersionRecord {
  id: string;
  project_id: string;
  version_number: number;
  label: string;
  summary: string;
  snapshot: Record<string, unknown>;
  created_at: string;
}

export interface ActivityLogEntry {
  id: string;
  action: string;
  detail: string;
  timestamp: string;
  targetPage: AppPage;
}

export interface ReadinessInsights {
  overallScore: number;
  clarificationRatio: number;
  architecturePercent: number;
  dependencyHealthPercent: number;
  missingCount: number;
  unresolvedQuestionsCount: number;
  highPriorityOpenCount: number;
  scopeRisks: string[];
  dependencyWarnings: string[];
  disclaimer: string;
}

// --- Round 3 Collaboration, Question Generator, Versions & Scope Comparison Types ---

export type ShareKind = 'questionnaire' | 'brief_review' | 'both';
export type DiffChangeType = 'added' | 'removed' | 'modified' | 'unchanged';

export interface GenerateQuestionsResponse {
  generated_questions: ClarificationQuestion[];
  detected_conflicts: string[];
  mode: 'llm+rules' | 'rules_only';
  notice: string;
  fallback_reason: string | null;
}

export interface ShareVisibilityConfig {
  show_original_request: boolean;
  show_confirmed: boolean;
  show_unclear: boolean;
  show_missing: boolean;
  show_deliverables: boolean;
  show_scope_estimate: boolean;
  visible_brief_sections: string[];
  allow_comments: boolean;
  allow_requirement_approval: boolean;
}

export interface ApprovalSummary {
  pending_review: number;
  approved: number;
  changes_requested: number;
  rejected: number;
  total: number;
}

export interface CollabVersionRecord {
  id: string;
  project_id: string;
  version_number: number;
  label: string;
  summary: string;
  created_by: string;
  author_type: string;
  is_published: boolean;
  approval_snapshot: ApprovalSummary;
  client_feedback_summary: string;
  snapshot: Record<string, unknown>;
  created_at: string;
}

export interface ShareLinkSummary {
  id: string;
  project_id: string;
  share_kind: ShareKind;
  title: string;
  share_token_preview: string;
  visibility_config: ShareVisibilityConfig;
  published_version_id: string;
  published_version_number: number;
  expires_at: string | null;
  revoked_at: string | null;
  last_client_access_at: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ClientSubmissionRecord {
  id: string;
  share_id: string;
  project_id: string;
  version_number: number;
  submission_kind: 'questionnaire' | 'brief_review';
  client_name: string;
  client_email: string;
  payload: Record<string, unknown>;
  review_status: 'pending_freelancer_review' | 'reviewed' | 'partially_accepted';
  submitted_at: string;
}

export interface AuditLogRecord {
  id: string;
  project_id: string;
  actor_type: 'freelancer' | 'client' | 'system';
  actor_name: string;
  event_type: string;
  summary: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface CollaborationStateResponse {
  project_id: string;
  owner_type: 'user' | 'guest';
  guest_owner_key?: string | null;
  project_name: string;
  current_version: number;
  versions: CollabVersionRecord[];
  share_links: ShareLinkSummary[];
  submissions: ClientSubmissionRecord[];
  audit_logs: AuditLogRecord[];
  approval_summary: ApprovalSummary;
  latest_analysis?: AnalyzeResponse | null;
  comments: Record<string, RequirementComment[]>;
}

export interface CreateShareLinkResponse {
  share_link: ShareLinkSummary;
  share_token: string;
  published_version: CollabVersionRecord;
}

export interface PublicSharePortalResponse {
  share_id: string;
  project_id: string;
  project_name: string;
  project_description: string;
  archetype_label: string;
  share_kind: ShareKind;
  title: string;
  version_number: number;
  version_label: string;
  published_at: string;
  expires_at: string | null;
  visibility_config: ShareVisibilityConfig;
  request_text: string | null;
  brief: ProjectBrief | null;
  findings: FindingItem[];
  questions: ClarificationQuestion[];
  deliverables: DeliverableItem[];
  scope_estimation: ScopeEstimation | null;
  comments: Record<string, RequirementComment[]>;
  existing_questionnaire_submitted: boolean;
  existing_review_submitted: boolean;
}

export interface RequirementDiffItem {
  key: string;
  requirement_id: string;
  title: string;
  change_type: DiffChangeType;
  category: string;
  original_content: string | null;
  updated_content: string | null;
  original_status: string | null;
  updated_status: string | null;
  original_priority: string | null;
  updated_priority: string | null;
  original_collaboration_status: string | null;
  updated_collaboration_status: string | null;
  was_previously_approved: boolean;
  requires_client_reapproval: boolean;
  related_deliverables: string[];
  dependencies_affected: string[];
  changed_fields: string[];
  explanation: string;
}

export interface DeliverableDiffItem {
  name: string;
  change_type: DiffChangeType;
  original_status: string | null;
  updated_status: string | null;
  original_description: string | null;
  updated_description: string | null;
  explanation: string;
}

export interface DependencyDiffItem {
  description: string;
  change_type: 'added' | 'removed' | 'modified';
}

export interface TechnicalSpecDiff {
  added_features: string[];
  removed_features: string[];
  added_custom_features: string[];
  removed_custom_features: string[];
  added_stack_items: string[];
  removed_stack_items: string[];
  added_integrations: string[];
  removed_integrations: string[];
  added_security: string[];
  removed_security: string[];
  complexity_before: string | null;
  complexity_after: string | null;
}

export interface ScopeImpactAnalysis {
  impact_level: 'Minimal' | 'Moderate' | 'Significant' | 'Major';
  summary_mode: 'llm+rules' | 'rules_only';
  executive_summary: string;
  scope_impact: string[];
  deliverable_impacts: string[];
  complexity_impact: string;
  dependency_impacts: string[];
  approximate_effort_note: string;
  readiness_delta: number | null;
  readiness_before: number | null;
  readiness_after: number | null;
  items_requiring_client_approval: string[];
}

export interface ScopeCompareResponse {
  project_id: string;
  project_name: string;
  base_version_number: number;
  base_version_label: string;
  target_version_number: number;
  target_version_label: string;
  counts: {
    added: number;
    removed: number;
    modified: number;
    unchanged: number;
    changed_deliverables: number;
    changed_dependencies: number;
  };
  added_requirements: RequirementDiffItem[];
  removed_requirements: RequirementDiffItem[];
  modified_requirements: RequirementDiffItem[];
  unchanged_requirements: RequirementDiffItem[];
  changed_deliverables: DeliverableDiffItem[];
  changed_dependencies: DependencyDiffItem[];
  technical_spec_diff: TechnicalSpecDiff;
  impact_analysis: ScopeImpactAnalysis;
  markdown_report: string;
}
