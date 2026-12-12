from smoothie.scrub import scrub


def test_email_url_phone():
    text = "mail sam@example.com or see https://example.com/x?y=1 or call (415) 555-0134"
    assert scrub(text) == "mail [email] or see [link] or call [phone]"


def test_international_phone():
    assert scrub("+44 20 7946 0958 works") == "[phone] works"


def test_keeps_small_numbers_money_and_times():
    text = "it's $90 each, 3 of us, meet at 7:30 on 12/14"
    assert scrub(text) == text


def test_www_link():
    assert scrub("check www.example.org now") == "check [link] now"
