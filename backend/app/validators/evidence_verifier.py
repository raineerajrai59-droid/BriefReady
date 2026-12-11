import re
import unicodedata
from typing import List, Optional, Tuple

from app.schemas.analysis import EvidenceSpan


def _build_nfkc_casefold_map(text: str) -> Tuple[str, List[int]]:
    """
    Build a casefolded NFKC string alongside an index table mapping every character
    in the folded string back to its source character index in `text`.
    """
    folded_chars: List[str] = []
    index_map: List[int] = []
    for orig_idx, ch in enumerate(text):
        nfkc = unicodedata.normalize("NFKC", ch).casefold()
        for fch in nfkc:
            folded_chars.append(fch)
            index_map.append(orig_idx)
    return "".join(folded_chars), index_map


def _is_word_boundary_match(text: str, start: int, end: int) -> bool:
    left_ok = start == 0 or not text[start - 1].isalnum() or not text[start].isalnum()
    right_ok = end == len(text) or not text[end - 1].isalnum() or not text[end].isalnum()
    return left_ok and right_ok


def verify_supporting_phrase(canonical_text: str, supporting_phrase: str) -> Optional[EvidenceSpan]:
    """
    Step 5: Evidence Verification.
    - Normalises phrase and text with Unicode NFKC + case-insensitive folding.
    - Verifies that the phrase exists as a contiguous span inside `canonical_text`.
    - Computes exact [start_char, end_char] character offsets into `canonical_text`.
    - Rejects empty, overly short (<2 non-space chars), or non-contiguous / fabricated phrases.
    - Never uses LLM-supplied character offsets.
    """
    if not supporting_phrase or not isinstance(supporting_phrase, str):
        return None

    phrase_clean = unicodedata.normalize("NFKC", supporting_phrase).strip()
    if len(phrase_clean.replace(" ", "")) < 2:
        return None

    # 1. Exact substring search first (prefers boundary-aligned match)
    exact_positions = [m.start() for m in re.finditer(re.escape(phrase_clean), canonical_text)]
    if exact_positions:
        for pos in exact_positions:
            end = pos + len(phrase_clean)
            if _is_word_boundary_match(canonical_text, pos, end):
                return EvidenceSpan(
                    phrase=canonical_text[pos:end],
                    start_char=pos,
                    end_char=end,
                    verified_by_code=True,
                )
        pos = exact_positions[0]
        end = pos + len(phrase_clean)
        return EvidenceSpan(
            phrase=canonical_text[pos:end],
            start_char=pos,
            end_char=end,
            verified_by_code=True,
        )

    # 2. NFKC + case-insensitive contiguous match with exact original offset mapping
    folded_text, index_map = _build_nfkc_casefold_map(canonical_text)
    folded_phrase = unicodedata.normalize("NFKC", phrase_clean).casefold()
    if not folded_phrase:
        return None

    search_start = 0
    candidate_spans: List[Tuple[int, int]] = []
    while True:
        idx = folded_text.find(folded_phrase, search_start)
        if idx == -1:
            break
        orig_start = index_map[idx]
        last_folded_idx = idx + len(folded_phrase) - 1
        orig_end = index_map[last_folded_idx] + 1
        candidate_spans.append((orig_start, orig_end))
        search_start = idx + 1

    if candidate_spans:
        for orig_start, orig_end in candidate_spans:
            if _is_word_boundary_match(canonical_text, orig_start, orig_end):
                return EvidenceSpan(
                    phrase=canonical_text[orig_start:orig_end],
                    start_char=orig_start,
                    end_char=orig_end,
                    verified_by_code=True,
                )
        orig_start, orig_end = candidate_spans[0]
        return EvidenceSpan(
            phrase=canonical_text[orig_start:orig_end],
            start_char=orig_start,
            end_char=orig_end,
            verified_by_code=True,
        )

    # 3. Whitespace-collapsed contiguous match (e.g. newline/double-space in input vs single space in quote)
    tokens = re.split(r"\s+", phrase_clean)
    if len(tokens) > 1:
        ws_pattern = r"\s+".join(re.escape(tok) for tok in tokens)
        match = re.search(ws_pattern, canonical_text, flags=re.IGNORECASE)
        if match:
            s, e = match.start(), match.end()
            return EvidenceSpan(
                phrase=canonical_text[s:e],
                start_char=s,
                end_char=e,
                verified_by_code=True,
            )

    return None
