from app.validators.evidence_verifier import verify_supporting_phrase
from app.validators.input_guard import sanitize_and_validate_input


def test_verifies_exact_contiguous_span_and_calculates_offsets():
    text = "Create an online store with product pages, payment integration and a clean design."
    span = verify_supporting_phrase(text, "product pages")
    assert span is not None
    assert span.verified_by_code is True
    assert span.phrase == "product pages"
    assert text[span.start_char : span.end_char] == "product pages"


def test_case_insensitive_and_unicode_nfkc_offset_preservation():
    raw = "Build a ﬁne restaurant website with ＭＥＮＵ and table booking."
    canonical = sanitize_and_validate_input(raw).canonical_text
    span = verify_supporting_phrase(canonical, "menu")
    assert span is not None
    assert span.phrase == "MENU"
    assert canonical[span.start_char : span.end_char] == "MENU"


def test_rejects_fabricated_or_approximate_phrases():
    text = "Build a modern website for my restaurant quickly."
    assert verify_supporting_phrase(text, "mobile app for diners") is None
    assert verify_supporting_phrase(text, "website quickly") is None  # non-contiguous!
    assert verify_supporting_phrase(text, "") is None
    assert verify_supporting_phrase(text, "a") is None
