import os
import sys
from datetime import datetime, timedelta

from flask import Flask, jsonify, request
from flask_bcrypt import Bcrypt
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, get_jwt_identity, jwt_required
from pymongo import MongoClient
from pymongo.server_api import ServerApi

app = Flask(__name__)
bcrypt = Bcrypt(app)

# CORS for Angular/Ionic dev servers (localhost:8100, 8101, 4200, etc.)
CORS(
    app,
    resources={r"/*": {"origins": [r"http://localhost:\d+", r"http://127\.0\.0\.1:\d+"]}},
    allow_headers=["Content-Type", "Authorization"],
    methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
)

app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "CHANGE_ME_TO_STRONG_SECRET")
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(hours=2)
jwt = JWTManager(app)

MONGO_URI = os.getenv(
    "MONGO_URI",
    "mongodb+srv://freelancehub:1234@cluster0.sp88ger.mongodb.net/freelancehub_db?retryWrites=true&w=majority",
)
client = MongoClient(MONGO_URI, server_api=ServerApi("1"), serverSelectionTimeoutMS=5000)
db = client["freelancehub_db"]
users_collection = db["users"]


def _env_flag(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@app.get("/")
def home():
    return jsonify(message="FreelanceHub auth API is running"), 200


@app.get("/health")
def health():
    try:
        client.admin.command("ping")
        return jsonify(status="ok"), 200
    except Exception:
        return jsonify(status="degraded", message="Database unreachable"), 503


@app.post("/auth/signup")
def signup():
    data = request.get_json() or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = (data.get("role") or "client").strip().lower()

    if not full_name or not email or not password:
        return jsonify(message="Missing required fields"), 400
    if role not in {"client", "freelancer"}:
        return jsonify(message="Invalid role"), 400

    try:
        if users_collection.find_one({"email": email}):
            return jsonify(message="Email already exists"), 409

        hashed_password = bcrypt.generate_password_hash(password).decode("utf-8")
        users_collection.insert_one(
            {
                "full_name": full_name,
                "email": email,
                "password": hashed_password,
                "role": role,
                "status": "active",
                "created_at": datetime.utcnow(),
            }
        )
    except Exception:
        return jsonify(message="Authentication service unavailable"), 503

    access_token = create_access_token(identity={"email": email, "role": role, "full_name": full_name})
    return jsonify(access_token=access_token), 201


@app.post("/auth/login")
def login():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify(message="Missing required fields"), 400

    try:
        user = users_collection.find_one({"email": email})
    except Exception:
        return jsonify(message="Authentication service unavailable"), 503

    if not user:
        return jsonify(message="Invalid credentials"), 401

    hashed_password = user.get("password") or ""
    if not hashed_password or not bcrypt.check_password_hash(hashed_password, password):
        return jsonify(message="Invalid credentials"), 401

    full_name = user.get("full_name") or user.get("name") or ""
    role = user.get("role") or "client"
    access_token = create_access_token(identity={"email": email, "role": role, "full_name": full_name})
    return jsonify(access_token=access_token), 200


@app.get("/auth/me")
@app.get("/me")
@jwt_required()
def me():
    return jsonify(user=get_jwt_identity()), 200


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
