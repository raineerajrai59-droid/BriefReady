from fastapi import APIRouter, Depends, HTTPException, Request, Response

from app.config.settings import Settings, get_settings
from app.discovery.discovery_engine import (
    analyze_custom_feature_input,
    compose_requirement_report,
    compute_completeness_score,
    compute_next_level_recommendations,
    compute_scope_estimation,
    get_cached_catalog_json_and_etag,
)
from app.rules.rule_scanner import load_checklists_config, load_vague_terms_config
from app.schemas.analysis import (
    AnalyzeRequest,
    AnalyzeResponse,
    CustomFeatureAnalyzeRequest,
    CustomFeatureItem,
    ExportPdfRequest,
    FeatureCatalogResponse,
    FeatureRecommendRequest,
    FeatureRecommendResponse,
    FinalBriefRequest,
    FinalBriefResponse,
    HealthResponse,
    RequirementReportRequest,
    RequirementReportResponse,
)
from app.services.analysis_service import analyze_client_request, generate_final_project_brief
from app.services.pdf_service import generate_brief_pdf
from app.validators.input_guard import InputValidationError


router = APIRouter(prefix="/api/v1", tags=["BriefReady API"])


@router.get("/health", response_model=HealthResponse, summary="Service Health Check")
async def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    vague_cfg = load_vague_terms_config()
    checklist_cfg = load_checklists_config()
    return HealthResponse(
        status="ok",
        app_name=settings.app_name,
        version=settings.app_version,
        schema_version=settings.schema_version,
        ai_configured=settings.is_ai_configured,
        ai_provider=settings.ai_provider if settings.is_ai_configured else "none",
        vague_dict_version=vague_cfg["version"],
        checklist_version=checklist_cfg["version"],
        auth_enabled=True,
        smtp_configured=settings.is_smtp_configured,
    )


@router.post("/analyze", response_model=AnalyzeResponse, summary="Analyse Client Request")
async def analyze_endpoint(
    payload: AnalyzeRequest,
    settings: Settings = Depends(get_settings),
) -> AnalyzeResponse:
    try:
        return await analyze_client_request(payload=payload, settings=settings)
    except InputValidationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/brief/generate", response_model=FinalBriefResponse, summary="Generate Updated Project Brief")
def generate_brief_endpoint(payload: FinalBriefRequest) -> FinalBriefResponse:
    return generate_final_project_brief(payload)


@router.get("/features/catalog", response_model=FeatureCatalogResponse, summary="Get Universal Feature Library")
async def feature_catalog_endpoint(request: Request) -> Response:
    payload_bytes, etag = get_cached_catalog_json_and_etag()
    headers = {
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "ETag": etag,
    }
    inm = request.headers.get("if-none-match")
    if inm and (inm == etag or inm.strip() == "*"):
        return Response(status_code=304, headers=headers)
    return Response(content=payload_bytes, media_type="application/json", headers=headers)


@router.post("/features/recommend", response_model=FeatureRecommendResponse, summary="Dynamic Feature Recommendations & Scope")
def feature_recommend_endpoint(payload: FeatureRecommendRequest) -> FeatureRecommendResponse:
    recs, missing_deps, incompatibilities = compute_next_level_recommendations(
        archetype_id=payload.archetype_id,
        selected_feature_ids=payload.selected_feature_ids,
        dismissed_feature_ids=payload.dismissed_feature_ids,
    )
    completeness = compute_completeness_score(
        archetype_id=payload.archetype_id,
        selected_feature_ids=payload.selected_feature_ids,
        questions=payload.questions,
        missing_deps=missing_deps,
    )
    scope = compute_scope_estimation(
        archetype_id=payload.archetype_id,
        selected_feature_ids=payload.selected_feature_ids,
        custom_features=payload.custom_features,
        missing_deps=missing_deps,
        day_rate_usd=payload.day_rate_usd,
    )
    return FeatureRecommendResponse(
        recommendations=recs,
        missing_dependencies=missing_deps,
        incompatibilities=incompatibilities,
        completeness=completeness,
        scope_estimation=scope,
    )


@router.post("/features/custom-analyze", response_model=CustomFeatureItem, summary="Analyze Custom Client Feature")
def custom_feature_analyze_endpoint(payload: CustomFeatureAnalyzeRequest) -> CustomFeatureItem:
    return analyze_custom_feature_input(
        name=payload.name,
        description=payload.description,
        selected_feature_ids=payload.selected_feature_ids,
    )


@router.post("/discovery/report", response_model=RequirementReportResponse, summary="Generate 19-Section Client Requirement Report")
def requirement_report_endpoint(payload: RequirementReportRequest) -> RequirementReportResponse:
    return compose_requirement_report(payload)


@router.post("/export/pdf", summary="Export Reviewed Brief as Stateless PDF")
def export_pdf_endpoint(payload: ExportPdfRequest) -> Response:
    pdf_bytes = generate_brief_pdf(payload)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="briefready-project-brief.pdf"',
            "Cache-Control": "no-store",
        },
    )
