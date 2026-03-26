import os
from datetime import timedelta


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
