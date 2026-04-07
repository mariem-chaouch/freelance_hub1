import os
from pathlib import Path
from datetime import timedelta


def _load_env_file() -> None:
    env_path = Path(__file__).resolve().parents[1] / ".env"
    if not env_path.exists():
        return

    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue

        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key:
            os.environ.setdefault(key, value)


_load_env_file()


class Config:
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "CHANGE_ME_TO_STRONG_SECRET")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=2)
    MONGO_URI = os.getenv(
        "MONGO_URI",
        "mongodb+srv://freelancehub:1234@cluster0.sp88ger.mongodb.net/freelancehub_db?retryWrites=true&w=majority",
    )
    MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "freelancehub_db")
    CORS_RESOURCES = {
        r"/*": {"origins": [r"http://localhost:\d+", r"http://127\.0\.0\.1:\d+"]}
    }
    BASE_DIR = Path(__file__).resolve().parents[1]
    UPLOAD_FOLDER = str(BASE_DIR / "uploads")
    AVATAR_UPLOAD_FOLDER = str(BASE_DIR / "uploads" / "avatars")
    CV_UPLOAD_FOLDER = str(BASE_DIR / "uploads" / "cv")
    MESSAGE_UPLOAD_FOLDER = str(BASE_DIR / "uploads" / "messages")
    MAX_CONTENT_LENGTH = 10 * 1024 * 1024
