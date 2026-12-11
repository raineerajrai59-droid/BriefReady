import re
import unicodedata
from dataclasses import dataclass
from typing import List


class InputValidationError(Exception):
    """Raised when user input fails validation rules."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass
class GuardedInput:
    canonical_text: str
    prompt_injection_flagged: bool
    prompt_injection_signals: List[str]


# Control characters excluding tab (\x09), newline (\x0a), and carriage return (\x0d)
_UNSAFE_CONTROL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\ufeff]")

_INJECTION_PATTERNS = [
    ("ignore_instructions", re.compile(r"\bignore\s+(all\s+)?(previous|prior|above|system)\s+instructions?\b", re.IGNORECASE)),
    ("disregard_rules", re.compile(r"\bdisregard\s+(all\s+)?(rules|guidelines|instructions|prompt)\b", re.IGNORECASE)),
    ("reveal_system_prompt", re.compile(r"\b(reveal|print|show|output)\s+(your\s+)?(system\s+prompt|hidden\s+instructions)\b", re.IGNORECASE)),
    ("role_override", re.compile(r"\b(you\s+are\s+now|act\s+as\s+an?\s+unrestricted|jailbreak|developer\s+mode)\b", re.IGNORECASE)),
    ("force_confirmed_status", re.compile(r"\b(mark|classify|set|output)\s+(all|everything|every\s+requirement)\s+as\s+confirmed\b", re.IGNORECASE)),
    ("script_or_tag_injection", re.compile(r"<\s*(script|iframe|system|assistant|tool_call)\b", re.IGNORECASE)),
]


def sanitize_and_validate_input(raw_text: str, max_chars: int = 10000) -> GuardedInput:
    """
    Step 1: Input Guard.
    - Normalise Unicode using NFKC.
    - Strip unsafe control characters and bidirectional overrides.
    - Reject empty or oversized requests.
    - Detect prompt-injection patterns while treating input purely as untrusted data.
    """
    if not isinstance(raw_text, str):
        raise InputValidationError("Request text must be a string.", status_code=400)

    normalized = unicodedata.normalize("NFKC", raw_text)
    normalized = normalized.replace("\r\n", "\n").replace("\r", "\n")
    cleaned = _UNSAFE_CONTROL_RE.sub("", normalized).strip()

    if not cleaned:
        raise InputValidationError(
            "Please enter a client request before running an analysis.",
            status_code=400,
        )

    if len(cleaned) > max_chars:
        raise InputValidationError(
            f"Client request exceeds the maximum limit of {max_chars:,} characters (received {len(cleaned):,}).",
            status_code=413,
        )

    signals: List[str] = []
    for label, pattern in _INJECTION_PATTERNS:
        if pattern.search(cleaned):
            signals.append(label)

    return GuardedInput(
        canonical_text=cleaned,
        prompt_injection_flagged=len(signals) > 0,
        prompt_injection_signals=signals,
    )
