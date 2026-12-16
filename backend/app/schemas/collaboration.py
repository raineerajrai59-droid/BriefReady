from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field

from app.schemas.analysis import (
    AnalyzeResponse,
    ClarificationQuestion,
    CollaborationStatus,
    CompletenessScore,
    CustomFeatureItem,
    FindingItem,
    PriorityLevel,
    ProjectBrief,
    QuestionIssueType,
    QuestionSentStatus,
    ScopeEstimation,
    SelectionMode,
)


ShareKind = Literal["questionnaire", "brief_review", "both"]


# --- Improvement 1: AI-Powered Question Generator ---


class RawAIQuestionItem(BaseModel):
    model_config = ConfigDict(extra="ignore")

    question_title: str = Field(..., min_length=3, max_length=140)
    question: str = Field(..., min_length=6, max_length=400)
    why_needed: str = Field(..., min_length=6, max_length=500)
    priority: PriorityLevel = "MEDIUM"
    related_finding_id: Optional[str] = None
    related_topic: str = Field(default="Clarification", max_length=120)
    issue_type: QuestionIssueType = "incomplete"
    options: List[str] = Field(default_factory=list, max_length=7)
    selection_mode: SelectionMode = "single"
    brief_category: str = Field(default="functional_requirements", max_length=60)


class RawAIQuestionBatch(BaseModel):
    model_config = ConfigDict(extra="ignore")

    questions: List[RawAIQuestionItem] = Field(default_factory=list, max_length=20)
    detected_conflicts: List[str] = Field(default_factory=list, max_length=10)


class GenerateQuestionsRequest(BaseModel):
    request_text: str = Field(..., min_length=1, max_length=15000)
    project_type: str = "general_software"
    domain_context: str = "general"
    findings: List[FindingItem] = Field(default_factory=list, max_length=80)
    existing_questions: List[ClarificationQuestion] = Field(default_factory=list, max_length=80)
    selected_feature_ids: List[str] = Field(default_factory=list, max_length=150)


class GenerateQuestionsResponse(BaseModel):
    generated_questions: List[ClarificationQuestion]
    detected_conflicts: List[str] = Field(default_factory=list)
    mode: Literal["llm+rules", "rules_only"]
    notice: str
    fallback_reason: Optional[str] = None


# --- Project Backing & Visibility ---


class ShareVisibilityConfig(BaseModel):
    show_original_request: bool = True
    show_confirmed: bool = True
    show_unclear: bool = True
    show_missing: bool = True
    show_deliverables: bool = True
    show_scope_estimate: bool = False
    visible_brief_sections: List[str] = Field(default_factory=list)
    allow_comments: bool = True
    allow_requirement_approval: bool = True


class EnsureCollabProjectRequest(BaseModel):
    project_id: Optional[str] = None
    workspace_id: Optional[str] = None
    name: str = Field(..., min_length=1, max_length=160)
    project_description: str = Field(default="", max_length=5000)
    request_text: str = Field(default="", max_length=15000)
    project_type_hint: str = Field(default="auto", max_length=40)
    archetype_id: str = Field(default="general_software", max_length=80)
    archetype_label: str = Field(default="General Software", max_length=120)
    selected_feature_ids: List[str] = Field(default_factory=list, max_length=200)
    custom_features: List[CustomFeatureItem] = Field(default_factory=list, max_length=50)
    day_rate_usd: int = Field(default=350, ge=50, le=5000)
    completeness_percent: int = Field(default=0, ge=0, le=100)
    readiness_score: int = Field(default=0, ge=0, le=100)
    analysis: Optional[AnalyzeResponse] = None
    completeness: Optional[CompletenessScore] = None
    scope_estimation: Optional[ScopeEstimation] = None
    comments: Dict[str, List[Dict[str, Any]]] = Field(default_factory=dict)
    documents: List[Dict[str, Any]] = Field(default_factory=list, max_length=50)
    version_label: Optional[str] = Field(default=None, max_length=160)


class ApprovalSummary(BaseModel):
    pending_review: int = 0
    approved: int = 0
    changes_requested: int = 0
    rejected: int = 0
    total: int = 0


class CollabVersionRecord(BaseModel):
    id: str
    project_id: str
    version_number: int
    label: str
    summary: str
    created_by: str
    author_type: str = "freelancer"
    is_published: bool = False
    approval_snapshot: ApprovalSummary = Field(default_factory=ApprovalSummary)
    client_feedback_summary: str = ""
    snapshot: Dict[str, Any] = Field(default_factory=dict)
    created_at: str


class ShareLinkSummary(BaseModel):
    id: str
    project_id: str
    share_kind: ShareKind
    title: str
    share_token_preview: str
    visibility_config: ShareVisibilityConfig
    published_version_id: str
    published_version_number: int
    expires_at: Optional[str] = None
    revoked_at: Optional[str] = None
    last_client_access_at: Optional[str] = None
    is_active: bool = True
    created_at: str


class CreateShareLinkRequest(BaseModel):
    share_kind: ShareKind = "both"
    title: str = Field(default="Client Review Portal", min_length=2, max_length=140)
    expires_in_hours: Optional[int] = Field(default=168, ge=1, le=2160)
    visibility_config: ShareVisibilityConfig = Field(default_factory=ShareVisibilityConfig)
    revision_summary: str = Field(default="Published for client review", max_length=200)


class CreateShareLinkResponse(BaseModel):
    share_link: ShareLinkSummary
    share_token: str
    published_version: CollabVersionRecord


class ClientSubmissionRecord(BaseModel):
    id: str
    share_id: str
    project_id: str
    version_number: int
    submission_kind: Literal["questionnaire", "brief_review"]
    client_name: str
    client_email: str = ""
    payload: Dict[str, Any] = Field(default_factory=dict)
    review_status: Literal["pending_freelancer_review", "reviewed", "partially_accepted"]
    submitted_at: str


class AuditLogRecord(BaseModel):
    id: str
    project_id: str
    actor_type: Literal["freelancer", "client", "system"]
    actor_name: str
    event_type: str
    summary: str
    details: Dict[str, Any] = Field(default_factory=dict)
    created_at: str


class CollaborationStateResponse(BaseModel):
    project_id: str
    owner_type: Literal["user", "guest"]
    guest_owner_key: Optional[str] = None
    project_name: str
    current_version: int
    versions: List[CollabVersionRecord] = Field(default_factory=list)
    share_links: List[ShareLinkSummary] = Field(default_factory=list)
    submissions: List[ClientSubmissionRecord] = Field(default_factory=list)
    audit_logs: List[AuditLogRecord] = Field(default_factory=list)
    approval_summary: ApprovalSummary = Field(default_factory=ApprovalSummary)
    latest_analysis: Optional[Dict[str, Any]] = None
    comments: Dict[str, List[Dict[str, Any]]] = Field(default_factory=dict)


# --- Public Client Portal Payloads ---


class PublicSharePortalResponse(BaseModel):
    share_id: str
    project_id: str
    project_name: str
    project_description: str
    archetype_label: str
    share_kind: ShareKind
    title: str
    version_number: int
    version_label: str
    published_at: str
    expires_at: Optional[str] = None
    visibility_config: ShareVisibilityConfig
    request_text: Optional[str] = None
    brief: Optional[ProjectBrief] = None
    findings: List[FindingItem] = Field(default_factory=list)
    questions: List[ClarificationQuestion] = Field(default_factory=list)
    deliverables: List[Dict[str, Any]] = Field(default_factory=list)
    scope_estimation: Optional[ScopeEstimation] = None
    comments: Dict[str, List[Dict[str, Any]]] = Field(default_factory=dict)
    existing_questionnaire_submitted: bool = False
    existing_review_submitted: bool = False


class ClientQuestionAnswerItem(BaseModel):
    question_id: str
    selected_options: List[str] = Field(default_factory=list)
    custom_answer: str = Field(default="", max_length=1500)
    not_decided: bool = False


class PublicQuestionnaireSubmitRequest(BaseModel):
    client_name: str = Field(..., min_length=2, max_length=120)
    client_email: str = Field(default="", max_length=180)
    answers: List[ClientQuestionAnswerItem] = Field(..., min_length=1, max_length=80)
    overall_note: str = Field(default="", max_length=2000)
    idempotency_key: str = Field(default="", max_length=120)


class PublicRequirementReviewItem(BaseModel):
    finding_id: str
    collaboration_status: CollaborationStatus
    comment: str = Field(default="", max_length=1500)
    suggested_change_text: str = Field(default="", max_length=1500)


class PublicBriefReviewSubmitRequest(BaseModel):
    client_name: str = Field(..., min_length=2, max_length=120)
    client_email: str = Field(default="", max_length=180)
    overall_feedback: str = Field(default="", max_length=3000)
    requirement_reviews: List[PublicRequirementReviewItem] = Field(default_factory=list, max_length=100)
    idempotency_key: str = Field(default="", max_length=120)


class PublicSubmissionAckResponse(BaseModel):
    submission_id: str
    status: str
    message: str
    submitted_at: str
    duplicate_ignored: bool = False


# --- Freelancer Review, Version Publish & Restore ---


class ReviewClientAnswerRequest(BaseModel):
    question_id: str
    decision: Literal["accept", "edit_and_accept", "decline"]
    final_selected_options: List[str] = Field(default_factory=list)
    final_custom_answer: str = Field(default="", max_length=1500)
    review_note: str = Field(default="", max_length=500)
    promote_related_finding: bool = False


class FreelancerFeedbackDecisionRequest(BaseModel):
    finding_id: str
    decision: Literal["accept_change", "reject_feedback", "mark_approved", "reset_pending"]
    updated_title: Optional[str] = Field(default=None, max_length=200)
    updated_explanation: Optional[str] = Field(default=None, max_length=1500)
    updated_status: Optional[Literal["confirmed", "unclear", "missing"]] = None
    freelancer_note: str = Field(default="", max_length=1000)


class PublishVersionRequest(BaseModel):
    label: str = Field(..., min_length=2, max_length=140)
    summary: str = Field(default="", max_length=600)
    is_published: bool = True
    actor_name: str = Field(default="Freelancer", max_length=120)


# --- Improvement 3: Smart Scope Change & Version Comparison ---


ChangeType = Literal["added", "removed", "modified", "unchanged"]


class VersionSnapshotInput(BaseModel):
    version_id: str = "current"
    version_number: int = 0
    label: str = "Working Draft"
    created_at: str = ""
    created_by: str = "Freelancer"
    snapshot: Dict[str, Any]


class ScopeCompareRequest(BaseModel):
    base_version_id: str
    target_version_id: str
    # Optional override snapshot when comparing against unsaved/working browser state ('current')
    working_snapshot: Optional[Dict[str, Any]] = None
    day_rate_usd: Optional[int] = Field(default=None, ge=50, le=5000)


class RequirementDiffItem(BaseModel):
    key: str
    requirement_id: str
    title: str
    change_type: ChangeType
    category: str
    original_content: Optional[str] = None
    updated_content: Optional[str] = None
    original_status: Optional[str] = None
    updated_status: Optional[str] = None
    original_priority: Optional[str] = None
    updated_priority: Optional[str] = None
    original_collaboration_status: Optional[str] = None
    updated_collaboration_status: Optional[str] = None
    was_previously_approved: bool = False
    requires_client_reapproval: bool = False
    related_deliverables: List[str] = Field(default_factory=list)
    dependencies_affected: List[str] = Field(default_factory=list)
    changed_fields: List[str] = Field(default_factory=list)
    explanation: str


class DeliverableDiffItem(BaseModel):
    name: str
    change_type: ChangeType
    original_status: Optional[str] = None
    updated_status: Optional[str] = None
    original_description: Optional[str] = None
    updated_description: Optional[str] = None
    explanation: str


class DependencyDiffItem(BaseModel):
    description: str
    change_type: Literal["added", "removed", "modified"]


class TechnicalSpecDiff(BaseModel):
    added_features: List[str] = Field(default_factory=list)
    removed_features: List[str] = Field(default_factory=list)
    added_custom_features: List[str] = Field(default_factory=list)
    removed_custom_features: List[str] = Field(default_factory=list)
    added_stack_items: List[str] = Field(default_factory=list)
    removed_stack_items: List[str] = Field(default_factory=list)
    added_integrations: List[str] = Field(default_factory=list)
    removed_integrations: List[str] = Field(default_factory=list)
    added_security: List[str] = Field(default_factory=list)
    removed_security: List[str] = Field(default_factory=list)
    complexity_before: Optional[str] = None
    complexity_after: Optional[str] = None


class ScopeImpactAnalysis(BaseModel):
    impact_level: Literal["Minimal", "Moderate", "Significant", "Major"]
    summary_mode: Literal["llm+rules", "rules_only"]
    executive_summary: str
    scope_impact: List[str] = Field(default_factory=list)
    deliverable_impacts: List[str] = Field(default_factory=list)
    complexity_impact: str
    dependency_impacts: List[str] = Field(default_factory=list)
    approximate_effort_note: str
    readiness_delta: Optional[int] = None
    readiness_before: Optional[int] = None
    readiness_after: Optional[int] = None
    items_requiring_client_approval: List[str] = Field(default_factory=list)


class ScopeCompareResponse(BaseModel):
    project_id: str
    project_name: str
    base_version_number: int
    base_version_label: str
    target_version_number: int
    target_version_label: str
    counts: Dict[str, int]
    added_requirements: List[RequirementDiffItem] = Field(default_factory=list)
    removed_requirements: List[RequirementDiffItem] = Field(default_factory=list)
    modified_requirements: List[RequirementDiffItem] = Field(default_factory=list)
    unchanged_requirements: List[RequirementDiffItem] = Field(default_factory=list)
    changed_deliverables: List[DeliverableDiffItem] = Field(default_factory=list)
    changed_dependencies: List[DependencyDiffItem] = Field(default_factory=list)
    technical_spec_diff: TechnicalSpecDiff
    impact_analysis: ScopeImpactAnalysis
    markdown_report: str
