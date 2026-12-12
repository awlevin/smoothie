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


def source(provider: str) -> str | None:
    """Where the key comes from: "env" (shell or .env), "keychain", or None."""
    if os.environ.get(f"{provider.upper()}_API_KEY"):
        return "env"
    return "keychain" if get(provider) else None


def put(provider: str, value: str) -> None:
    keyring.set_password(_SERVICE, provider, value)


def delete(provider: str) -> None:
    with contextlib.suppress(keyring.errors.PasswordDeleteError):
        keyring.delete_password(_SERVICE, provider)
