import os
import sys
from pathlib import Path


def _env_flag(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _ensure_local_venv() -> None:
    backend_dir = Path(__file__).resolve().parent
    venv_python = backend_dir / "venv" / "Scripts" / "python.exe"
    if not venv_python.exists():
        return

    current_python = Path(sys.executable).resolve()
    if current_python == venv_python.resolve():
        return

    if os.getenv("FREELANCE_HUB_VENV_BOOTSTRAPPED") == "1":
        return

    env = os.environ.copy()
    env["FREELANCE_HUB_VENV_BOOTSTRAPPED"] = "1"

    import subprocess

    completed = subprocess.run([str(venv_python), str(Path(__file__).resolve()), *sys.argv[1:]], env=env)
    raise SystemExit(completed.returncode)


_ensure_local_venv()

from server import app


if __name__ == "__main__":
    debug = _env_flag("FLASK_DEBUG", True)
    use_reloader = _env_flag("FLASK_USE_RELOADER", debug)

    # Avoid a Windows/Python 3.14 dev-server shutdown bug in Werkzeug's reloader thread.
    if os.name == "nt" and sys.version_info >= (3, 14):
        use_reloader = False

    app.run(
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "8000")),
        debug=debug,
        use_reloader=use_reloader,
    )
