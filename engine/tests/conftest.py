"""Keep every test away from the real Messages and Contacts databases on this Mac."""

import os

os.environ["SMOOTHIE_MESSAGES_DB"] = "/nonexistent/chat.db"
os.environ["SMOOTHIE_CONTACTS_DIR"] = "/nonexistent/AddressBook"
