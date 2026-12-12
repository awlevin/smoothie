from pathlib import Path

from smoothie.ingest.contacts import Contacts, Person, handle_key, load, pretty_handle
from tests.fake_contacts import make_contacts


def test_handle_key_matches_every_way_a_number_is_written():
    assert handle_key("+15550000001") == handle_key("(555) 000-0001") == "5550000001"
    assert handle_key("+44 7700 900123") == handle_key("07700 900123")
    assert handle_key("Friend@Example.com") == "friend@example.com"
    assert handle_key("262966") == "262966"  # short codes match exactly


def test_pretty_handle():
    assert pretty_handle("+15550000001") == "(555) 000-0001"
    assert pretty_handle("+447700900123") == "+447700900123"
    assert pretty_handle("friend@example.com") == "friend@example.com"


def test_load_reads_every_account(tmp_path: Path):
    contacts = load(make_contacts(tmp_path))
    assert contacts.person("+15550000001") == Person(full="Ada Quill", first="Ada")
    assert contacts.person("hello@example.com") == Person("Juniper Bakery", "Juniper Bakery")
    assert contacts.person("+15550000003") == Person("Theo", "Theo")
    assert contacts.person("+15550000009") is None  # blank card
    assert len(contacts) == 3


def test_load_without_contacts_gives_no_names(tmp_path: Path):
    assert len(load(tmp_path / "missing")) == 0
    broken = tmp_path / "AddressBook-v22.abcddb"
    broken.write_text("not a database")
    assert len(load(tmp_path)) == 0


def test_chat_names():
    c = Contacts(
        {
            handle_key("+15550000001"): Person("Ada Quill", "Ada"),
            handle_key("+15550000003"): Person("Theo Marsh", "Theo"),
            handle_key("+15550000004"): Person("Bea Lin", "Bea"),
            handle_key("+15550000005"): Person("Cy Ono", "Cy"),
        }
    )
    assert c.chat_name("Trivia night", ["+15550000001"]) == "Trivia night"
    assert c.chat_name(None, ["+15550000001"]) == "Ada Quill"
    assert c.chat_name("", ["+15550000002"]) == "(555) 000-0002"
    assert c.chat_name(None, ["+15550000003", "+15550000002", "+15550000001"]) == (
        "Ada, Theo and (555) 000-0002"
    )
    four = ["+15550000001", "+15550000003", "+15550000004", "+15550000005"]
    assert c.chat_name(None, four) == "Ada, Bea, Cy and 1 other"
    assert c.chat_name(None, []) == "Unknown chat"
