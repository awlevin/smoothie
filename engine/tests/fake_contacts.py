"""A tiny Contacts database with invented people, same schema subset as AddressBook-v22."""

import sqlite3
from pathlib import Path

SCHEMA = """
CREATE TABLE ZABCDRECORD (
  Z_PK INTEGER PRIMARY KEY, ZFIRSTNAME TEXT, ZLASTNAME TEXT, ZNICKNAME TEXT, ZORGANIZATION TEXT
);
CREATE TABLE ZABCDPHONENUMBER (Z_PK INTEGER PRIMARY KEY, ZOWNER INTEGER, ZFULLNUMBER TEXT);
CREATE TABLE ZABCDEMAILADDRESS (Z_PK INTEGER PRIMARY KEY, ZOWNER INTEGER, ZADDRESS TEXT);
"""


def make_contacts(folder: Path, source: str = "ABCD-1234") -> Path:
    """An AddressBook folder with one account in Sources/, like macOS keeps it."""
    db = folder / "Sources" / source / "AddressBook-v22.abcddb"
    db.parent.mkdir(parents=True)
    conn = sqlite3.connect(db)
    conn.executescript(SCHEMA)
    conn.executemany(
        "INSERT INTO ZABCDRECORD VALUES (?, ?, ?, ?, ?)",
        [
            (1, "Ada", "Quill", None, None),
            (2, None, None, None, "Juniper Bakery"),
            (3, "Theo", None, None, None),
            (4, None, None, None, None),  # a blank card
        ],
    )
    conn.executemany(
        "INSERT INTO ZABCDPHONENUMBER VALUES (?, ?, ?)",
        [(1, 1, "(555) 000-0001"), (2, 3, "555.000.0003"), (3, 4, "555-000-0009")],
    )
    conn.executemany(
        "INSERT INTO ZABCDEMAILADDRESS VALUES (?, ?, ?)", [(1, 2, "Hello@Example.com")]
    )
    conn.commit()
    conn.close()
    return folder
