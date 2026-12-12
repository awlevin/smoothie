from smoothie.ingest.typedstream import decode_attributed_body


def blob(text: str) -> bytes:
    """Build a minimal typedstream-like blob around `text`, the way Messages lays it out."""
    raw = text.encode()
    n = len(raw)
    if n < 0x80:
        length = bytes([n])
    elif n < 0x10000:
        length = b"\x81" + n.to_bytes(2, "little")
    else:
        length = b"\x82" + n.to_bytes(4, "little")
    head = b"\x04\x0bstreamtyped\x81\xe8\x03\x84\x01@\x84\x84\x84\x12NSAttributedString\x00"
    return (
        head
        + b"\x84\x84\x08NSObject\x00\x85\x92\x84\x84\x84\x08NSString\x01\x94\x84\x01+"
        + length
        + raw
        + b"\x86\x84\x02iI"
    )


def test_short_text():
    assert decode_attributed_body(blob("see you at 7")) == "see you at 7"


def test_long_text_uses_two_byte_length():
    text = "long one " * 40
    assert decode_attributed_body(blob(text)) == text.strip()


def test_emoji_and_accents():
    assert decode_attributed_body(blob("café 🍓 ok")) == "café 🍓 ok"


def test_empty_or_garbage():
    assert decode_attributed_body(None) is None
    assert decode_attributed_body(b"") is None
    assert decode_attributed_body(b"no marker here") is None


def test_truncated_blob():
    assert decode_attributed_body(blob("hello there")[:-12]) is None
