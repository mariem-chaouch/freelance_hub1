from datetime import timedelta

from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_jwt_extended import (
    JWTManager,
    create_access_token,
    get_jwt_identity,
    jwt_required,
)

app = Flask(__name__)

CORS(app, resources={r"/*": {"origins": ["http://localhost:8100", "http://localhost:4200"]}})

app.config["JWT_SECRET_KEY"] = "CHANGE_ME_TO_STRONG_SECRET"
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(hours=2)

jwt = JWTManager(app)

USERS = {
    "test@test.com": {
        "full_name": "Test User",
        "password": "1234",
        "role": "client",
    }
}


@app.post("/auth/login")
def login():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    user = USERS.get(email)

    if user and user["password"] == password:
        access_token = create_access_token(identity={"email": email})
        return jsonify(access_token=access_token), 200

    return jsonify(message="Invalid credentials"), 401


@app.post("/auth/signup")
def signup():
    data = request.get_json() or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = (data.get("role") or "client").strip().lower()

    if not full_name or not email or not password:
        return jsonify(message="Missing required fields"), 400

    if email in USERS:
        return jsonify(message="Email already exists"), 409

    if role not in {"client", "freelancer"}:
        return jsonify(message="Invalid role"), 400

    USERS[email] = {
        "full_name": full_name,
        "password": password,
        "role": role,
    }

    access_token = create_access_token(identity={"email": email})
    return jsonify(access_token=access_token), 201


@app.get("/me")
@jwt_required()
def me():
    user = get_jwt_identity()
    return jsonify(user=user), 200


if __name__ == "__main__":
    app.run(debug=True, port=8000)
