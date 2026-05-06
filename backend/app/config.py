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


def _split_csv_env(name: str) -> list[str]:
    value = os.getenv(name, "")
    return [item.strip() for item in value.split(",") if item.strip()]


class Config:
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "CHANGE_ME_TO_STRONG_SECRET")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=2)
    MONGO_URI = os.getenv(
        "MONGO_URI",
        "mongodb+srv://freelancehub:1234@cluster0.sp88ger.mongodb.net/freelancehub_db?retryWrites=true&w=majority",
    )
    MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "freelancehub_db")
    CORS_ALLOWED_ORIGINS = [
        r"http://localhost",
        r"http://localhost:\d+",
        r"https://localhost",
        r"https://localhost:\d+",
        r"capacitor://localhost",
        r"ionic://localhost",
        r"http://127\.0\.0\.1:\d+",
        r"http://10\.0\.2\.2:\d+",
        r"https://.*\.vercel\.app",
        *_split_csv_env("CORS_ALLOWED_ORIGINS"),
    ]
    CORS_RESOURCES = {r"/*": {"origins": CORS_ALLOWED_ORIGINS}}
    BASE_DIR = Path(__file__).resolve().parents[1]
    STORAGE_BASE_DIR = Path("/tmp/freelancehub") if os.getenv("VERCEL") else BASE_DIR
    UPLOAD_FOLDER = str(STORAGE_BASE_DIR / "uploads")
    AVATAR_UPLOAD_FOLDER = str(STORAGE_BASE_DIR / "uploads" / "avatars")
    CV_UPLOAD_FOLDER = str(STORAGE_BASE_DIR / "uploads" / "cv")
    MESSAGE_UPLOAD_FOLDER = str(STORAGE_BASE_DIR / "uploads" / "messages")
    MAX_CONTENT_LENGTH = 10 * 1024 * 1024
