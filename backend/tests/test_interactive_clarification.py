from fastapi.testclient import TestClient

from app.main import create_app


def _analyze(client: TestClient, text: str) -> dict:
    resp = client.post("/api/v1/analyze", json={"request_text": text})
    assert resp.status_code == 200
    return resp.json()


def test_rental_driver_app_dynamic_questions_and_options():
    app = create_app()
    client = TestClient(app)
    data = _analyze(client, "Build an app where users can rent a driver for a car owner.")

    assert data["project_type"] == "mobile_app"
    assert data["domain_context"] == "rental_marketplace"

    topics = {q["related_topic"]: q for q in data["questions"]}
    assert "Booking process" in topics
    assert "Availability management" in topics
    assert "Cancellation policy" in topics
    assert "Location tracking" in topics
    assert "Supported platforms" in topics
    assert "User roles" in topics
    assert "Login and authentication" in topics

    assert "Android App" in topics["Supported platforms"]["options"]
    assert "Both Android and iOS" in topics["Supported platforms"]["options"]
    assert "Car Owner" in topics["User roles"]["options"]
    assert "Driver" in topics["User roles"]["options"]
    assert topics["User roles"]["selection_mode"] == "multiple"
    assert all(q["why_needed"] for q in data["questions"])


def test_modern_ecommerce_website_unclear_and_missing_options():
    app = create_app()
    client = TestClient(app)
    data = _analyze(client, "Build a modern e-commerce website.")

    assert data["project_type"] == "ecommerce"
    topics = {q["related_topic"]: q for q in data["questions"]}

    modern_q = next(q for q in data["questions"] if q["status_context"] == "unclear")
    assert "modern" in modern_q["question"].lower()
    assert modern_q["source_evidence_phrase"].lower() == "modern"
    assert "Minimal design" in modern_q["options"]
    assert "Professional business design" in modern_q["options"]
    assert "Reference website available" in modern_q["options"]

    assert "Product categories & catalogue size" in topics
    assert "Shopping cart & checkout" in topics
    assert "Payment gateway" in topics
    assert "Payment methods" in topics
    assert "Delivery & shipping options" in topics
    assert "Order tracking" in topics
    assert "Inventory management" in topics
    assert "UPI" in topics["Payment methods"]["options"]
    assert "Cash on Delivery" in topics["Payment methods"]["options"]


def test_restaurant_website_with_online_ordering_avoids_redundant_question():
    app = create_app()
    client = TestClient(app)
    data = _analyze(client, "Create a restaurant website with online ordering.")

    assert data["project_type"] == "website"
    assert data["domain_context"] == "restaurant"

    confirmed_phrases = [f["source_phrase"].lower() for f in data["findings"] if f["status"] == "confirmed"]
    assert any("online ordering" in p for p in confirmed_phrases)

    missing_topics = {f["title"] for f in data["findings"] if f["status"] == "missing"}
    assert "Online ordering" not in missing_topics
    assert "Menu management" in missing_topics
    assert "Table reservations" in missing_topics
    assert "Delivery & pickup options" in missing_topics
    assert "Payment methods" in missing_topics


def test_student_management_system_domain_questions_and_omits_irrelevant_payment():
    app = create_app()
    client = TestClient(app)
    data = _analyze(client, "Develop a student management system.")

    assert data["project_type"] == "general_software"
    assert data["domain_context"] == "education_management"

    topics = {q["related_topic"]: q for q in data["questions"]}
    assert "Student management modules" in topics
    assert "Attendance tracking" in topics["Student management modules"]["options"]
    assert "Teacher / Faculty" in topics["User roles"]["options"]
    assert "Student" in topics["User roles"]["options"]
    assert "Payment gateway" not in topics
    assert "Payment methods" not in topics

    # Answer two questions and leave the rest unanswered
    questions = data["questions"]
    for q in questions:
        if q["related_topic"] == "Student management modules":
            q["selected_options"] = ["Attendance tracking", "Grades, exams & report cards"]
            q["custom_answer"] = "Parent SMS absence alerts"
            q["answer_status"] = "answered"
        elif q["related_topic"] == "Supported platforms":
            q["selected_options"] = ["Web Application"]
            q["answer_status"] = "answered"
        elif q["related_topic"] == "Deadline":
            q["not_decided"] = True
            q["answer_status"] = "not_decided"

    final_resp = client.post(
        "/api/v1/brief/generate",
        json={
            "request_text": data["request_text"],
            "project_type": data["project_type"],
            "project_type_label": data["brief"]["project_type_label"],
            "project_type_reason": data["project_type_reason"],
            "domain_context": data["domain_context"],
            "findings": data["findings"],
            "questions": questions,
            "deliverables": data["deliverables"],
        },
    )
    assert final_resp.status_code == 200
    final_data = final_resp.json()
    sections_by_key = {s["key"]: s for s in final_data["brief"]["sections"]}

    # Payment Requirements omitted when not relevant
    assert "payment_requirements" not in sections_by_key

    # Selected & custom answers appear; unselected options NEVER appear
    func_text = "\n".join(sections_by_key["functional_requirements"]["items"])
    assert "Attendance tracking" in func_text
    assert "Other: Parent SMS absence alerts" in func_text
    assert "Fee tracking & receipts" not in func_text  # unselected option excluded!

    plat_text = "\n".join(sections_by_key["supported_platforms"]["items"])
    assert "Web Application" in plat_text
    assert "Android App" not in plat_text

    # Not decided yet / unanswered items remain To be confirmed
    timeline_text = "\n".join(sections_by_key["project_timeline"]["items"])
    assert "To be confirmed" in timeline_text
    assert len(sections_by_key["remaining_questions"]["items"]) >= 1


def test_generate_final_brief_rejects_answered_question_without_value():
    app = create_app()
    client = TestClient(app)
    data = _analyze(client, "Build a modern e-commerce website.")
    q0 = dict(data["questions"][0])
    q0["answer_status"] = "answered"
    q0["selected_options"] = []
    q0["custom_answer"] = "   "

    bad = client.post(
        "/api/v1/brief/generate",
        json={
            "request_text": data["request_text"],
            "project_type": data["project_type"],
            "project_type_label": data["brief"]["project_type_label"],
            "project_type_reason": data["project_type_reason"],
            "domain_context": data["domain_context"],
            "findings": data["findings"],
            "questions": [q0],
            "deliverables": data["deliverables"],
        },
    )
    assert bad.status_code == 422
