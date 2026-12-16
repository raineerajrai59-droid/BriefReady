from typing import List
from fpdf import FPDF

from app.schemas.analysis import ClarificationQuestion, ExportPdfRequest
from app.schemas.collaboration import ScopeCompareResponse


def _pdf_safe(text: str) -> str:
    """Normalise typography for core Latin-1 PDF fonts without crashing on Unicode symbols."""
    replacements = {
        "\u2014": "--",
        "\u2013": "-",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2022": "*",
        "\u2026": "...",
        "\u20b9": "INR ",
        "\u20ac": "EUR ",
        "\u2192": "->",
        "\u2713": "[ok]",
    }
    out = text or ""
    for k, v in replacements.items():
        out = out.replace(k, v)
    return out.encode("latin-1", errors="replace").decode("latin-1")


def generate_questionnaire_pdf(
    project_name: str,
    questions: List[ClarificationQuestion],
    detected_conflicts: List[str] | None = None,
) -> bytes:
    """Generate a clean stateless PDF questionnaire for offline client sharing or records."""
    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    pdf.set_font("Helvetica", "B", 18)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(0, 10, _pdf_safe("BriefReady -- Client Clarification Questionnaire"), new_x="LMARGIN", new_y="NEXT")

    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(71, 85, 105)
    pdf.cell(0, 6, _pdf_safe(f"Project: {project_name or 'Client Project'}"), new_x="LMARGIN", new_y="NEXT")
    pdf.ln(3)

    if detected_conflicts:
        pdf.set_font("Helvetica", "B", 11)
        pdf.set_text_color(180, 83, 9)
        pdf.multi_cell(pdf.epw, 6, _pdf_safe("Potential Conflicts / Trade-offs Flagged"))
        pdf.set_font("Helvetica", "", 9.5)
        pdf.set_text_color(51, 65, 85)
        for c in detected_conflicts:
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 5, _pdf_safe(f"  - {c}"))
        pdf.ln(3)

    for idx, q in enumerate(questions, start=1):
        pdf.set_x(pdf.l_margin)
        pdf.set_font("Helvetica", "B", 11)
        pdf.set_text_color(15, 23, 42)
        q_title = q.question_title or q.related_topic
        pdf.multi_cell(pdf.epw, 6, _pdf_safe(f"Q{idx}. [{q.priority}] {q_title} -- {q.question}"))

        if q.why_needed:
            pdf.set_x(pdf.l_margin)
            pdf.set_font("Helvetica", "I", 9.5)
            pdf.set_text_color(71, 85, 105)
            pdf.multi_cell(pdf.epw, 5, _pdf_safe(f"Why needed: {q.why_needed}"))

        if q.options:
            pdf.set_x(pdf.l_margin)
            pdf.set_font("Helvetica", "", 9.5)
            pdf.set_text_color(51, 65, 85)
            pdf.multi_cell(pdf.epw, 5, _pdf_safe(f"Suggested options: {' | '.join(q.options)} | Other"))

        ans_parts = [o for o in q.selected_options if o]
        if q.custom_answer.strip():
            ans_parts.append(f"Other: {q.custom_answer.strip()}")
        if q.answer_status == "answered" and ans_parts:
            status_line = f"Confirmed Answer: {', '.join(ans_parts)}"
        elif q.client_selected_options or q.client_custom_answer.strip():
            c_parts = [*q.client_selected_options]
            if q.client_custom_answer.strip():
                c_parts.append(f"Other: {q.client_custom_answer.strip()}")
            status_line = f"Client Response (Pending Freelancer Review): {', '.join(c_parts)}"
        elif q.answer_status == "not_decided" or q.client_not_decided:
            status_line = "Status: Not decided yet"
        else:
            status_line = f"Status: {q.sent_status.replace('_', ' ').title()}"
        pdf.set_x(pdf.l_margin)
        pdf.set_font("Helvetica", "", 9.5)
        pdf.set_text_color(30, 41, 59)
        pdf.multi_cell(pdf.epw, 5, _pdf_safe(status_line))
        pdf.ln(2.5)

    return bytes(pdf.output())


def generate_scope_comparison_pdf(report: ScopeCompareResponse) -> bytes:
    """Generate a stateless PDF export for Round 3 Smart Scope Change & Version Comparison."""
    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    pdf.set_font("Helvetica", "B", 17)
    pdf.set_text_color(15, 23, 42)
    pdf.multi_cell(pdf.epw, 8.5, _pdf_safe(f"BriefReady -- Scope Change & Comparison Report"))

    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(71, 85, 105)
    pdf.multi_cell(
        pdf.epw,
        5.5,
        _pdf_safe(
            f"Project: {report.project_name} | Previous: v{report.base_version_number} ({report.base_version_label}) "
            f"-> Current: v{report.target_version_number} ({report.target_version_label})"
        ),
    )
    pdf.ln(3)

    # Impact Summary
    imp = report.impact_analysis
    pdf.set_font("Helvetica", "B", 12)
    pdf.set_text_color(79, 70, 229)
    pdf.multi_cell(pdf.epw, 6.5, _pdf_safe(f"Executive Impact Summary ({imp.impact_level} · {imp.summary_mode})"))
    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(51, 65, 85)
    pdf.multi_cell(pdf.epw, 5.5, _pdf_safe(imp.executive_summary))
    pdf.multi_cell(pdf.epw, 5.5, _pdf_safe(f"Complexity: {imp.complexity_impact}"))
    pdf.multi_cell(pdf.epw, 5.5, _pdf_safe(f"Approximate Effort: {imp.approximate_effort_note}"))
    if imp.readiness_delta is not None:
        pdf.multi_cell(
            pdf.epw,
            5.5,
            _pdf_safe(f"Readiness Change: {imp.readiness_before}% -> {imp.readiness_after}% (Delta {imp.readiness_delta:+d}%)"),
        )
    pdf.ln(2.5)

    for label, bucket in [
        ("Added Requirements", report.added_requirements),
        ("Removed Requirements", report.removed_requirements),
        ("Modified Requirements", report.modified_requirements),
    ]:
        pdf.set_x(pdf.l_margin)
        pdf.set_font("Helvetica", "B", 12)
        pdf.set_text_color(15, 23, 42)
        pdf.multi_cell(pdf.epw, 7, _pdf_safe(f"{label} ({len(bucket)})"))
        pdf.set_font("Helvetica", "", 9.5)
        pdf.set_text_color(51, 65, 85)
        if not bucket:
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 5, _pdf_safe("  - None"))
        else:
            for item in bucket:
                pdf.set_x(pdf.l_margin)
                pdf.multi_cell(pdf.epw, 5.2, _pdf_safe(f"  - {item.title} [{item.change_type.upper()}]: {item.explanation}"))
                if item.original_content:
                    pdf.set_x(pdf.l_margin)
                    pdf.multi_cell(pdf.epw, 4.8, _pdf_safe(f"      Previous: {item.original_content}"))
                if item.updated_content:
                    pdf.set_x(pdf.l_margin)
                    pdf.multi_cell(pdf.epw, 4.8, _pdf_safe(f"      Updated: {item.updated_content}"))
        pdf.ln(2)

    pdf.set_x(pdf.l_margin)
    pdf.set_font("Helvetica", "B", 12)
    pdf.set_text_color(15, 23, 42)
    pdf.multi_cell(pdf.epw, 7, _pdf_safe(f"Affected Deliverables ({len(report.changed_deliverables)})"))
    pdf.set_font("Helvetica", "", 9.5)
    pdf.set_text_color(51, 65, 85)
    if not report.changed_deliverables:
        pdf.multi_cell(pdf.epw, 5, _pdf_safe("  - None"))
    else:
        for d in report.changed_deliverables:
            pdf.multi_cell(pdf.epw, 5, _pdf_safe(f"  - {d.name} ({d.change_type}): {d.explanation}"))
    pdf.ln(2)

    pdf.set_x(pdf.l_margin)
    pdf.set_font("Helvetica", "B", 12)
    pdf.set_text_color(15, 23, 42)
    pdf.multi_cell(pdf.epw, 7, _pdf_safe("Dependency & Technical Specification Changes"))
    pdf.set_font("Helvetica", "", 9.5)
    pdf.set_text_color(51, 65, 85)
    for dep in report.changed_dependencies:
        pdf.multi_cell(pdf.epw, 5, _pdf_safe(f"  - [{dep.change_type.upper()}] {dep.description}"))
    spec = report.technical_spec_diff
    if spec.added_features:
        pdf.multi_cell(pdf.epw, 5, _pdf_safe(f"  - Added Features: {', '.join(spec.added_features)}"))
    if spec.removed_features:
        pdf.multi_cell(pdf.epw, 5, _pdf_safe(f"  - Removed Features: {', '.join(spec.removed_features)}"))
    if spec.added_stack_items:
        pdf.multi_cell(pdf.epw, 5, _pdf_safe(f"  - Added Stack Requirements: {', '.join(spec.added_stack_items)}"))
    if not report.changed_dependencies and not spec.added_features and not spec.removed_features and not spec.added_stack_items:
        pdf.multi_cell(pdf.epw, 5, _pdf_safe("  - No dependency or technical specification changes."))
    pdf.ln(2)

    pdf.set_x(pdf.l_margin)
    pdf.set_font("Helvetica", "B", 12)
    pdf.set_text_color(180, 83, 9)
    pdf.multi_cell(pdf.epw, 7, _pdf_safe("Items Requiring Client Approval"))
    pdf.set_font("Helvetica", "", 9.5)
    pdf.set_text_color(51, 65, 85)
    if not imp.items_requiring_client_approval:
        pdf.multi_cell(pdf.epw, 5, _pdf_safe("  - No previously approved items invalidated."))
    else:
        for req_item in imp.items_requiring_client_approval:
            pdf.multi_cell(pdf.epw, 5, _pdf_safe(f"  - {req_item}"))

    return bytes(pdf.output())


def generate_brief_pdf(payload: ExportPdfRequest) -> bytes:
    """
    Generate an in-memory PDF document from the client-reviewed brief.
    Stateless: nothing is persisted to disk or logged.
    """
    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    # Header
    pdf.set_font("Helvetica", "B", 18)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(0, 10, _pdf_safe("BriefReady -- Project Brief"), new_x="LMARGIN", new_y="NEXT")

    pdf.set_font("Helvetica", "B", 10)
    pdf.set_text_color(13, 148, 136)
    pdf.cell(0, 6, _pdf_safe(payload.banner), new_x="LMARGIN", new_y="NEXT")

    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(71, 85, 105)
    pdf.cell(
        0,
        6,
        _pdf_safe(f"Project Type: {payload.project_type_label}"),
        new_x="LMARGIN",
        new_y="NEXT",
    )
    pdf.ln(4)

    # Brief Sections
    for idx, section in enumerate(payload.sections, start=1):
        pdf.set_x(pdf.l_margin)
        pdf.set_font("Helvetica", "B", 12)
        pdf.set_text_color(15, 23, 42)
        pdf.multi_cell(pdf.epw, 7, _pdf_safe(f"{idx}. {section.title}"))

        pdf.set_x(pdf.l_margin)
        pdf.set_font("Helvetica", "", 10)
        pdf.set_text_color(51, 65, 85)
        items = section.items or [section.summary]
        for item in items:
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 5.5, _pdf_safe(f"  - {item}"))
        pdf.ln(2)

    # Client Questions
    if payload.questions:
        pdf.ln(2)
        pdf.set_x(pdf.l_margin)
        pdf.set_font("Helvetica", "B", 13)
        pdf.set_text_color(15, 23, 42)
        pdf.multi_cell(pdf.epw, 8, _pdf_safe("Prioritised Clarification Questions"))
        pdf.set_font("Helvetica", "", 10)
        pdf.set_text_color(51, 65, 85)
        for q in payload.questions:
            pdf.set_x(pdf.l_margin)
            ans_parts = [opt for opt in q.selected_options if opt]
            if q.custom_answer.strip():
                ans_parts.append(f"Other: {q.custom_answer.strip()}")
            if q.answer_status == "answered" and ans_parts:
                ans_label = f"Answer: {', '.join(ans_parts)}"
            elif q.answer_status == "not_decided":
                ans_label = "Status: Not decided yet (To be confirmed)"
            else:
                ans_label = "Status: Unanswered (To be confirmed)"
            pdf.multi_cell(
                pdf.epw,
                5.5,
                _pdf_safe(f"[{q.priority}] {q.question} ({q.related_topic}) -- {ans_label}"),
            )
        pdf.ln(2)

    # Deliverables
    if payload.deliverables:
        pdf.ln(2)
        pdf.set_x(pdf.l_margin)
        pdf.set_font("Helvetica", "B", 13)
        pdf.set_text_color(15, 23, 42)
        pdf.multi_cell(pdf.epw, 8, _pdf_safe("Deliverables Checklist"))
        pdf.set_font("Helvetica", "", 10)
        pdf.set_text_color(51, 65, 85)
        for d in payload.deliverables:
            mark = "[x]" if d.completed else "[ ]"
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 5.5, _pdf_safe(f"{mark} ({d.status.upper()}) {d.name}: {d.description}"))

    return bytes(pdf.output())
