from mongoengine.errors import NotUniqueError, ValidationError
from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token, get_jwt, get_jwt_identity, jwt_required

from ..extensions import bcrypt
from ..models import FreelancerProfile, User


auth_bp = Blueprint("auth", __name__, url_prefix="/auth")
auth_public_bp = Blueprint("auth_public", __name__)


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
    return {
        "id": str(user.id),
        "nom": user.nom,
        "prenom": user.prenom,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "status": user.status,
        "createdAt": user.createdAt.isoformat() if user.createdAt else None,
        "updatedAt": user.updatedAt.isoformat() if user.updatedAt else None,
    }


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
    data = request.get_json() or {}
    full_name = (data.get("full_name") or "").strip()
    nom = (data.get("nom") or "").strip()
    prenom = (data.get("prenom") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = (data.get("role") or "client").strip().lower()

    if full_name and (not nom or not prenom):
        nom, prenom = split_full_name(full_name)

    if not nom or not prenom or not email or not password:
        return jsonify(message="Missing required fields"), 400
    if role not in {"client", "freelancer"}:
        return jsonify(message="Invalid role"), 400

    hashed_password = bcrypt.generate_password_hash(password).decode("utf-8")

    try:
        user = User(
            nom=nom,
            prenom=prenom,
            email=email,
            password=hashed_password,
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
    data = request.get_json() or {}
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

    access_token = create_access_token(identity=str(user.id), additional_claims=build_auth_claims(user))
    return jsonify(access_token=access_token, user=serialize_user(user)), 200


@auth_bp.get("/me")
@jwt_required()
def me():
    return get_current_user_response()


@auth_public_bp.get("/me")
@jwt_required()
def root_me():
    return get_current_user_response()
