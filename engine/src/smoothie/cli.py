"""`smoothie`: start the local engine and open the UI."""

import argparse
import secrets
import socket
import webbrowser
from pathlib import Path

import uvicorn

from smoothie import dotenv, paths
from smoothie.recipe import Pantry
from smoothie.server.app import Deps, create_app
from smoothie.store import Store

DEV_PORT = 5318


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def main() -> None:
    ap = argparse.ArgumentParser(prog="smoothie", description=__doc__)
    ap.add_argument(
        "--dev",
        action="store_true",
        help=f"API only, on port {DEV_PORT}, for the Vite dev server (pnpm dev).",
    )
    ap.add_argument("--no-open", action="store_true", help="Don't open a browser.")
    args = ap.parse_args()
    # .env files from here up to the repo root, e.g. engine/.env or the root .env.
    dotenv.load_nearest(Path.cwd())

    home = paths.home()
    token = secrets.token_urlsafe(24)
    port = DEV_PORT if args.dev else _free_port()
    app = create_app(token, port, Deps(store=Store(home), pantry=Pantry()))

    if args.dev:
        # Vite's proxy reads this to add the token; the file stays on this Mac.
        token_file = home / "dev-token"
        token_file.write_text(token)
        token_file.chmod(0o600)
        print(f"Smoothie engine on http://127.0.0.1:{port} (dev)")
    else:
        url = f"http://127.0.0.1:{port}/#token={token}"
        print(f"Smoothie is running at {url}\nPress Ctrl+C to quit.", flush=True)
        if not args.no_open:
            webbrowser.open(url)

    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")
