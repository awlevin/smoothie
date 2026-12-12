"""API keys live in the macOS Keychain, never in files."""

import contextlib
import os

import keyring
import keyring.errors

_SERVICE = "Smoothie"


def get(provider: str) -> str | None:
    env = os.environ.get(f"{provider.upper()}_API_KEY")
    if env:
        return env
    try:
        return keyring.get_password(_SERVICE, provider)
    except keyring.errors.KeyringError:
        return None


def put(provider: str, value: str) -> None:
    keyring.set_password(_SERVICE, provider, value)


def delete(provider: str) -> None:
    with contextlib.suppress(keyring.errors.PasswordDeleteError):
        keyring.delete_password(_SERVICE, provider)
