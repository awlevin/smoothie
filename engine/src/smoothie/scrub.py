"""Replace contact details with placeholders before text leaves the Mac.

This catches emails, phone numbers and links. It can't catch names or
addresses written in plain words; the UI lets the user drop pairs that show
something private.
"""

import re

_EMAIL = re.compile(r"\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b")
_URL = re.compile(r"\b(?:https?://|www\.)\S+", re.IGNORECASE)
# 7+ digits with common separators, optional +country code.
_PHONE = re.compile(r"(?<![\w$])(?:\+?\d|\(\d)[\d\s().-]{5,}\d(?!\w)")


def _phone(match: re.Match[str]) -> str:
    digits = re.sub(r"\D", "", match.group())
    return "[phone]" if 7 <= len(digits) <= 15 else match.group()


def scrub(text: str) -> str:
    text = _EMAIL.sub("[email]", text)
    text = _URL.sub("[link]", text)
    return _PHONE.sub(_phone, text)
