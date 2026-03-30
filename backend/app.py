import os
import sys

from app import create_app


def _env_flag(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


app = create_app()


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
