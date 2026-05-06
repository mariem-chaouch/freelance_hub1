import json
import uuid
from pathlib import Path

from mongoengine.errors import NotUniqueError, ValidationError
from flask import Blueprint, current_app, jsonify, request, send_from_directory, url_for
from flask_jwt_extended import create_access_token, get_jwt, get_jwt_identity, jwt_required
from werkzeug.utils import secure_filename

from ..extensions import bcrypt
from ..models import FreelancerProfile, User
from ..subscriptions import build_subscription_payload, ensure_freelancer_subscription


auth_bp = Blueprint("auth", __name__, url_prefix="/auth")
auth_public_bp = Blueprint("auth_public", __name__)


def get_json_payload() -> dict:
    raw_body = request.get_data(cache=True, as_text=True) or ""
    if not raw_body.strip():
        return {}

    try:
        payload = json.loads(raw_body)
    except json.JSONDecodeError:
        return {}

    return payload if isinstance(payload, dict) else {}


def split_full_name(full_name: str) -> tuple[str, str]:
    parts = [part for part in full_name.strip().split() if part]
    if not parts:
        return "", ""
    if len(parts) == 1:
        return parts[0], ""
    return parts[0], " ".join(parts[1:])


def build_auth_claims(user: User) -> dict:
    return {
        "email": user.email,
        "role": user.role,
        "full_name": user.full_name,
        "nom": user.nom,
        "prenom": user.prenom,
    }


def serialize_user(user: User) -> dict:
    ensure_freelancer_subscription(user)
    return {
        "id": str(user.id),
        "nom": user.nom,
        "prenom": user.prenom,
        "full_name": user.full_name,
        "email": user.email,
        "avatarUrl": user.avatarUrl or "",
        "role": user.role,
        "status": user.status,
        "subscription": build_subscription_payload(user),
        "createdAt": user.createdAt.isoformat() if user.createdAt else None,
        "updatedAt": user.updatedAt.isoformat() if user.updatedAt else None,
    }


def _save_avatar(uploaded_file) -> str:
    original_name = secure_filename(uploaded_file.filename or "avatar")
    extension = Path(original_name).suffix or ".jpg"
    generated_name = f"{uuid.uuid4().hex}{extension}"
    target_dir = Path(current_app.config["AVATAR_UPLOAD_FOLDER"])
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = target_dir / generated_name
    uploaded_file.save(target_path)
    return url_for("auth.get_uploaded_avatar", filename=generated_name, _external=True)


def get_current_user_response():
    user_id = get_jwt_identity()
    claims = get_jwt() or {}

    if not user_id:
        return jsonify(user=claims), 200

    try:
        user = User.objects(id=user_id).first()
    except Exception:
        user = None

    if not user:
        fallback_user = {
            "id": user_id,
            "email": claims.get("email"),
            "role": claims.get("role"),
            "full_name": claims.get("full_name"),
            "nom": claims.get("nom"),
            "prenom": claims.get("prenom"),
        }
        return jsonify(user=fallback_user), 200

    return jsonify(user=serialize_user(user)), 200


@auth_bp.post("/signup")
def signup():
    is_multipart = request.content_type and request.content_type.startswith("multipart/form-data")
    data = request.form if is_multipart else get_json_payload()
    full_name = (data.get("full_name") or "").strip()
    nom = (data.get("nom") or "").strip()
    prenom = (data.get("prenom") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = (data.get("role") or "client").strip().lower()
    avatar_file = request.files.get("avatar") if is_multipart else None

    if full_name and (not nom or not prenom):
        nom, prenom = split_full_name(full_name)

    if not nom or not prenom or not email or not password:
        return jsonify(message="Missing required fields"), 400
    if role not in {"client", "freelancer"}:
        return jsonify(message="Invalid role"), 400

    hashed_password = bcrypt.generate_password_hash(password).decode("utf-8")
    avatar_url = _save_avatar(avatar_file) if avatar_file and avatar_file.filename else ""

    try:
        user = User(
            nom=nom,
            prenom=prenom,
            email=email,
            password=hashed_password,
            avatarUrl=avatar_url,
            role=role,
            status="active",
        ).save()

        if role == "freelancer":
            FreelancerProfile.objects(user_id=user).modify(
                upsert=True,
                new=True,
                set_on_insert__user_id=user,
                set_on_insert__validationStatus="draft",
            )
    except NotUniqueError:
        return jsonify(message="Email already exists"), 409
    except ValidationError as exc:
        return jsonify(message=str(exc)), 400
    except Exception:
        return jsonify(message="Authentication service unavailable"), 503

    access_token = create_access_token(identity=str(user.id), additional_claims=build_auth_claims(user))
    return jsonify(access_token=access_token, user=serialize_user(user)), 201


@auth_bp.post("/login")
def login():
    data = get_json_payload()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify(message="Missing required fields"), 400

    try:
        user = User.objects(email=email).first()
    except Exception:
        return jsonify(message="Authentication service unavailable"), 503

    if not user:
        return jsonify(message="Invalid credentials"), 401

    if user.status == "blocked":
        return jsonify(message="User account is blocked"), 403

    if not user.password or not bcrypt.check_password_hash(user.password, password):
        return jsonify(message="Invalid credentials"), 401

    ensure_freelancer_subscription(user)
    access_token = create_access_token(identity=str(user.id), additional_claims=build_auth_claims(user))
    return jsonify(access_token=access_token, user=serialize_user(user)), 200


@auth_bp.get("/me")
@jwt_required()
def me():
    return get_current_user_response()


@auth_bp.get("/uploads/avatars/<path:filename>")
def get_uploaded_avatar(filename: str):
    return send_from_directory(current_app.config["AVATAR_UPLOAD_FOLDER"], filename, as_attachment=False)


@auth_bp.post("/avatar")
@jwt_required()
def update_avatar():
    user_id = get_jwt_identity()
    user = User.objects(id=user_id).first()
    if not user:
        return jsonify(message="User not found"), 404

    avatar_file = request.files.get("avatar")
    if not avatar_file or not avatar_file.filename:
        return jsonify(message="avatar is required"), 400

    user.avatarUrl = _save_avatar(avatar_file)
    user.save()

    return jsonify(user=serialize_user(user)), 200


@auth_public_bp.get("/me")
@jwt_required()
def root_me():
    return get_current_user_response()
