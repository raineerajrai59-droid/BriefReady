from fpdf import FPDF

from app.schemas.analysis import ExportPdfRequest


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
    }
    out = text or ""
    for k, v in replacements.items():
        out = out.replace(k, v)
    return out.encode("latin-1", errors="replace").decode("latin-1")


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
