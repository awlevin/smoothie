"""Pull the plain text out of an iMessage `attributedBody` blob.

Since macOS Ventura, many messages leave `message.text` empty and keep the
text in `attributedBody`: an NSAttributedString archived with Apple's
"typedstream" format. The string follows the `NSString` class name, a few
fixed bytes, then a length. Lengths under 0x80 fit in one byte; 0x81 means a
2-byte little-endian length follows, 0x82 a 4-byte one.
"""

_MARKER = b"NSString"
_SKIP_AFTER_MARKER = 5


def decode_attributed_body(blob: bytes | None) -> str | None:
    if not blob:
        return None
    at = blob.find(_MARKER)
    if at < 0:
        return None
    rest = blob[at + len(_MARKER) + _SKIP_AFTER_MARKER :]
    if not rest:
        return None
    first = rest[0]
    if first == 0x81:
        length, start = int.from_bytes(rest[1:3], "little"), 3
    elif first == 0x82:
        length, start = int.from_bytes(rest[1:5], "little"), 5
    else:
        length, start = first, 1
    raw = rest[start : start + length]
    if len(raw) != length:
        return None
    text = raw.decode("utf-8", errors="replace").strip()
    return text or None
