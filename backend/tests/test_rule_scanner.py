from app.rules.rule_scanner import resolve_project_type, scan_request_rules


def test_detects_vague_terms_with_exact_offsets():
    text = "Build a modern website for my restaurant quickly."
    scan = scan_request_rules(text)
    terms = {v.term: (v.start_char, v.end_char) for v in scan.vague_terms}
    assert "modern" in terms
    assert "quickly" in terms
    assert text[terms["modern"][0] : terms["modern"][1]] == "modern"
    assert text[terms["quickly"][0] : terms["quickly"][1]] == "quickly"


def test_detects_dates_numbers_tech_and_integrations():
    text = "Build a 5 pages e-commerce store on Shopify with Stripe payment integration by 2026-12-20."
    scan = scan_request_rules(text)
    assert "2026-12-20" in scan.dates_detected
    assert "5 pages" in scan.numbers_detected
    assert "Shopify" in scan.technologies_detected
    assert "Stripe" in scan.technologies_detected
    assert any("payment integration" in i.lower() for i in scan.integrations_detected)


def test_project_type_detection_and_general_software_fallback():
    assert resolve_project_type("Build a modern website for my restaurant quickly.", "auto").project_type == "website"
    assert resolve_project_type("Create an online store with product pages.", "auto").project_type == "ecommerce"
    assert resolve_project_type("Build an app like Uber for home tutors.", "auto").project_type == "mobile_app"
    assert resolve_project_type("Create a simple inventory management system.", "auto").project_type == "general_software"
    # Ambiguous request falls back to general_software
    fallback = resolve_project_type("Need help launching my idea ASAP.", "auto")
    assert fallback.project_type == "general_software"
    assert fallback.confidence == "low"
