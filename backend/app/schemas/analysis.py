from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator


ProjectType = Literal["website", "ecommerce", "mobile_app", "general_software"]
ProjectTypeHint = Literal["auto", "website", "ecommerce", "mobile_app", "general_software"]
FindingStatus = Literal["confirmed", "unclear", "missing"]
FindingCategory = Literal[
    "purpose",
    "scope",
    "feature",
    "deliverable",
    "design",
    "timeline",
    "responsibility",
    "constraint",
    "integration",
    "acceptance",
    "decision",
]
PriorityLevel = Literal["HIGH", "MEDIUM", "LOW"]
OriginType = Literal["ai+verified", "rule_detected", "checklist_gap", "user_edited"]
SourceOriginType = Literal[
    "explicit_evidence",
    "rule_detected",
    "ai_inference",
    "checklist_inference",
    "user_added",
]
SelectionMode = Literal["single", "multiple"]
AnswerStatus = Literal["unanswered", "answered", "not_decided"]
CollaborationStatus = Literal["pending_review", "approved", "changes_requested", "rejected"]
QuestionSentStatus = Literal["draft", "sent", "responded", "accepted", "declined"]
QuestionIssueType = Literal["missing", "unclear", "incomplete", "conflict", "technical_decision"]


class AnalyzeRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=False)

    request_text: str = Field(..., description="Raw informal client message.")
    project_type_hint: ProjectTypeHint = Field(
        default="auto",
        description="Optional user-selected project type or 'auto'.",
    )


class EvidenceSpan(BaseModel):
    phrase: str
    start_char: int = Field(..., ge=0)
    end_char: int = Field(..., ge=0)
    verified_by_code: bool = True


class FindingItem(BaseModel):
    id: str
    title: str
    category: FindingCategory
    status: FindingStatus
    priority: PriorityLevel
    source_phrase: str
    evidence: Optional[EvidenceSpan] = None
    explanation: str
    why_needed: Optional[str] = None
    vague_terms_detected: List[str] = Field(default_factory=list)
    checklist_slot_id: Optional[str] = None
    brief_section: str
    origin: OriginType
    question_id: Optional[str] = None
    user_edited: bool = False
    parent_id: Optional[str] = None
    depends_on: List[str] = Field(default_factory=list)
    related_finding_ids: List[str] = Field(default_factory=list)
    source_type: SourceOriginType = "explicit_evidence"
    reasoning: str = ""
    # Round 3 Client Collaboration status (strictly separate from Confirmed/Unclear/Missing)
    collaboration_status: CollaborationStatus = "pending_review"
    client_feedback_note: str = ""
    suggested_change_text: str = ""
    last_updated_by: str = "System"
    last_updated_at: Optional[str] = None


class ClarificationQuestion(BaseModel):
    id: str
    finding_id: str
    priority: PriorityLevel
    question: str
    related_topic: str
    status_context: Literal["unclear", "missing"]
    why_needed: str = ""
    selection_mode: SelectionMode = "single"
    options: List[str] = Field(default_factory=list)
    allow_other: bool = True
    allow_not_decided: bool = True
    selected_options: List[str] = Field(default_factory=list)
    custom_answer: str = ""
    not_decided: bool = False
    answer_status: AnswerStatus = "unanswered"
    brief_category: str = "functional_requirements"
    source_evidence_phrase: Optional[str] = None
    user_edited: bool = False
    # Round 3 Questionnaire & Client Response Tracking fields
    question_title: str = ""
    issue_type: Optional[QuestionIssueType] = None
    sent_status: QuestionSentStatus = "draft"
    client_selected_options: List[str] = Field(default_factory=list)
    client_custom_answer: str = ""
    client_not_decided: bool = False
    client_submitted_at: Optional[str] = None
    freelancer_review_note: str = ""

    @model_validator(mode="after")
    def validate_saved_answer_consistency(self) -> "ClarificationQuestion":
        if self.answer_status == "answered":
            has_selection = len(self.selected_options) > 0
            has_custom = bool(self.custom_answer.strip())
            if not has_selection and not has_custom:
                raise ValueError(
                    f"Question '{self.related_topic}' cannot be marked answered without a selected option or custom answer."
                )
        return self


class BriefSection(BaseModel):
    key: str
    title: str
    items: List[str] = Field(default_factory=list)
    summary: str
    status_tag: Literal["confirmed_only", "to_be_clarified", "to_be_confirmed", "mixed"]
    user_edited: bool = False


class ProjectBrief(BaseModel):
    banner: str = "DRAFT — REVIEW BEFORE SHARING"
    project_type_label: str
    sections: List[BriefSection]


class DeliverableItem(BaseModel):
    id: str
    name: str
    description: str
    group: Literal["confirmed", "unresolved", "optional_suggestion"]
    status: Literal["confirmed", "unresolved", "optional"]
    source_finding_id: Optional[str] = None
    completed: bool = False
    notes: str = ""
    user_edited: bool = False


class VagueMatch(BaseModel):
    term: str
    category: str
    priority: PriorityLevel
    start_char: int
    end_char: int
    reason: str
    question: str


class RuleScanSummary(BaseModel):
    vague_terms: List[VagueMatch] = Field(default_factory=list)
    dates_detected: List[str] = Field(default_factory=list)
    numbers_detected: List[str] = Field(default_factory=list)
    technologies_detected: List[str] = Field(default_factory=list)
    integrations_detected: List[str] = Field(default_factory=list)
    explicit_features_detected: List[str] = Field(default_factory=list)
    prompt_injection_flagged: bool = False
    prompt_injection_signals: List[str] = Field(default_factory=list)


class AnalysisMeta(BaseModel):
    schema_version: str = "1.0"
    mode: Literal["llm+rules", "rules_only"]
    notice: str
    fallback_reason: Optional[str] = None
    vague_dict_version: str
    checklist_version: str
    ai_provider: str
    domain_context: str = "general"
    prompt_injection_flagged: bool = False
    rejected_candidates_count: int = 0
    processing_ms: int = 0


class FeatureNextEdge(BaseModel):
    feature_id: str
    reason: str


class FeatureCatalogItem(BaseModel):
    id: str
    name: str
    category: str
    category_code: str
    completeness_domain: str
    description: str
    why_useful: str
    real_world_example: str
    level: Literal["basic", "intermediate", "advanced"]
    project_types: List[str] = Field(default_factory=list)
    priority: Literal["required", "recommended", "optional"]
    complexity: Literal["low", "medium", "high"]
    effort_days: int = 2
    dependencies: List[str] = Field(default_factory=list)
    related_features: List[str] = Field(default_factory=list)
    recommended_next: List[FeatureNextEdge] = Field(default_factory=list)
    incompatible_with: List[str] = Field(default_factory=list)
    technical_tags: List[str] = Field(default_factory=list)


class ArchetypeInfo(BaseModel):
    id: str
    label: str
    core_project_type: ProjectType
    domain_context: str
    description: str
    core_feature_ids: List[str] = Field(default_factory=list)
    missing_essential_ids: List[str] = Field(default_factory=list)
    suggested_advanced_ids: List[str] = Field(default_factory=list)
    target_audience: str
    default_user_roles: List[str] = Field(default_factory=list)
    requires_payment: bool = True
    requires_notifications: bool = True


class FeatureCatalogResponse(BaseModel):
    version: str
    categories: List[Dict[str, str]]
    features: List[FeatureCatalogItem]
    archetypes: List[ArchetypeInfo]


class FeatureRecommendationItem(BaseModel):
    feature_id: str
    feature_name: str
    category: str
    priority: Literal["required", "recommended", "optional"]
    level: Literal["basic", "intermediate", "advanced"]
    depth: int = 1
    source_feature_id: str
    source_feature_name: str
    reason: str
    dependencies: List[str] = Field(default_factory=list)
    complexity: Literal["low", "medium", "high"]


class FeatureDependencyAlert(BaseModel):
    feature_id: str
    feature_name: str
    required_by_id: str
    required_by_name: str
    reason: str


class FeatureIncompatibilityAlert(BaseModel):
    feature_a_id: str
    feature_a_name: str
    feature_b_id: str
    feature_b_name: str
    reason: str


class CompletenessBreakdownItem(BaseModel):
    key: str
    label: str
    percent: int = Field(..., ge=0, le=100)
    covered: int = 0
    target: int = 0
    applicable: bool = True
    missing_items: List[str] = Field(default_factory=list)


class CompletenessScore(BaseModel):
    overall_percent: int = Field(..., ge=0, le=100)
    breakdown: List[CompletenessBreakdownItem]
    critical_missing: List[str] = Field(default_factory=list)


class CustomFeatureItem(BaseModel):
    id: str
    name: str
    description: str
    category: str = "Additional & Domain Features"
    complexity: Literal["low", "medium", "high"] = "medium"
    inferred_dependencies: List[str] = Field(default_factory=list)
    related_feature_ids: List[str] = Field(default_factory=list)


class ScopeEstimation(BaseModel):
    project_archetype: str
    selected_count: int
    mandatory_features: List[str] = Field(default_factory=list)
    recommended_features: List[str] = Field(default_factory=list)
    optional_features: List[str] = Field(default_factory=list)
    custom_features: List[str] = Field(default_factory=list)
    technical_dependencies: List[str] = Field(default_factory=list)
    suggested_tech_stack: List[str] = Field(default_factory=list)
    frontend_requirements: List[str] = Field(default_factory=list)
    backend_requirements: List[str] = Field(default_factory=list)
    database_requirements: List[str] = Field(default_factory=list)
    api_requirements: List[str] = Field(default_factory=list)
    third_party_integrations: List[str] = Field(default_factory=list)
    security_requirements: List[str] = Field(default_factory=list)
    complexity_tier: Literal["Low", "Medium", "High", "Enterprise"]
    estimated_days_range: str
    estimated_timeline: str
    indicative_estimate_usd: str


class DiscoverySnapshot(BaseModel):
    archetype_id: str
    archetype_label: str
    archetype_description: str
    client_objective: str
    target_audience: str
    default_user_roles: List[str] = Field(default_factory=list)
    detected_feature_ids: List[str] = Field(default_factory=list)
    missing_feature_ids: List[str] = Field(default_factory=list)
    suggested_advanced_ids: List[str] = Field(default_factory=list)
    recommended_next: List[FeatureRecommendationItem] = Field(default_factory=list)
    completeness: CompletenessScore
    scope_estimation: ScopeEstimation


class FeatureRecommendRequest(BaseModel):
    archetype_id: str = "custom_business_app"
    selected_feature_ids: List[str] = Field(default_factory=list, max_length=150)
    custom_features: List[CustomFeatureItem] = Field(default_factory=list, max_length=40)
    dismissed_feature_ids: List[str] = Field(default_factory=list, max_length=150)
    questions: List[ClarificationQuestion] = Field(default_factory=list, max_length=60)
    day_rate_usd: int = Field(default=250, ge=50, le=5000)


class FeatureRecommendResponse(BaseModel):
    recommendations: List[FeatureRecommendationItem]
    missing_dependencies: List[FeatureDependencyAlert]
    incompatibilities: List[FeatureIncompatibilityAlert]
    completeness: CompletenessScore
    scope_estimation: ScopeEstimation


class CustomFeatureAnalyzeRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    description: str = Field(..., min_length=3, max_length=500)
    selected_feature_ids: List[str] = Field(default_factory=list, max_length=150)


class RequirementReportRequest(BaseModel):
    request_text: str = Field(..., min_length=1, max_length=15000)
    project_type_label: str = Field(..., min_length=1, max_length=100)
    archetype_id: str = "custom_business_app"
    client_objective: str = ""
    findings: List[FindingItem] = Field(default_factory=list, max_length=60)
    questions: List[ClarificationQuestion] = Field(default_factory=list, max_length=60)
    selected_feature_ids: List[str] = Field(default_factory=list, max_length=150)
    custom_features: List[CustomFeatureItem] = Field(default_factory=list, max_length=40)
    day_rate_usd: int = Field(default=250, ge=50, le=5000)


class RequirementReportResponse(BaseModel):
    report: ProjectBrief
    completeness: CompletenessScore
    scope_estimation: ScopeEstimation


class AnalyzeResponse(BaseModel):
    request_text: str
    project_type: ProjectType
    project_type_confidence: Literal["high", "medium", "low"]
    project_type_reason: str
    domain_context: str = "general"
    counts: Dict[str, int]
    findings: List[FindingItem]
    questions: List[ClarificationQuestion]
    brief: ProjectBrief
    deliverables: List[DeliverableItem]
    rule_scan: RuleScanSummary
    meta: AnalysisMeta
    discovery: Optional[DiscoverySnapshot] = None


class FinalBriefRequest(BaseModel):
    request_text: str = Field(..., min_length=1, max_length=15000)
    project_type: ProjectType
    project_type_label: str = Field(..., min_length=1, max_length=100)
    project_type_reason: str = ""
    domain_context: str = "general"
    findings: List[FindingItem] = Field(default_factory=list, max_length=60)
    questions: List[ClarificationQuestion] = Field(default_factory=list, max_length=60)
    deliverables: List[DeliverableItem] = Field(default_factory=list, max_length=60)


class FinalBriefResponse(BaseModel):
    brief: ProjectBrief
    deliverables: List[DeliverableItem]
    summary: Dict[str, int]


class RawLLMRequirementCandidate(BaseModel):
    """Structured candidate extracted by the LLM. Notice status is NEVER accepted from LLM."""

    model_config = ConfigDict(extra="ignore")

    title: str = Field(..., min_length=2, max_length=160)
    category: FindingCategory = "scope"
    supporting_phrase: str = Field(..., min_length=1, max_length=500)
    ambiguity_reason: Optional[str] = Field(default=None, max_length=400)
    clarification_question: Optional[str] = Field(default=None, max_length=300)
    suggested_options: List[str] = Field(default_factory=list, max_length=8)
    selection_mode: Optional[SelectionMode] = None
    proposed_deliverable: Optional[str] = Field(default=None, max_length=160)
    checklist_slot_hint: Optional[str] = Field(default=None, max_length=80)
    priority_hint: Optional[PriorityLevel] = None


class RawLLMExtraction(BaseModel):
    """Schema for LLM structured extraction output."""

    model_config = ConfigDict(extra="ignore")

    detected_project_type: ProjectType = "general_software"
    project_summary: Optional[str] = Field(default=None, max_length=400)
    candidates: List[RawLLMRequirementCandidate] = Field(default_factory=list, max_length=35)
    optional_deliverable_suggestions: List[str] = Field(default_factory=list, max_length=10)


class ExportPdfRequest(BaseModel):
    project_type_label: str = Field(..., min_length=1, max_length=100)
    banner: str = Field(default="DRAFT — REVIEW BEFORE SHARING", max_length=120)
    sections: List[BriefSection] = Field(..., min_length=1, max_length=25)
    questions: List[ClarificationQuestion] = Field(default_factory=list, max_length=60)
    deliverables: List[DeliverableItem] = Field(default_factory=list, max_length=60)


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    app_name: str
    version: str
    schema_version: str
    ai_configured: bool
    ai_provider: str
    vague_dict_version: str
    checklist_version: str
    auth_enabled: bool = True
    smtp_configured: bool = False
