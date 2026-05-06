import uuid
from pathlib import Path

from flask import Blueprint, current_app, jsonify, request, send_from_directory, url_for
from flask_jwt_extended import get_jwt_identity, jwt_required, verify_jwt_in_request
from mongoengine.errors import ValidationError
from werkzeug.utils import secure_filename

from ..notifications import create_notification
from ..models import Category, Feedback, FreelancerProfile, Gig, Product, User
from ..subscriptions import build_subscription_payload, require_freelancer_subscription, renew_freelancer_subscription


freelancers_bp = Blueprint("freelancers", __name__, url_prefix="/freelancers")


def _get_request_identity() -> dict:
    verify_jwt_in_request(optional=True)
    identity = get_jwt_identity()
    if isinstance(identity, dict):
        return identity
    if isinstance(identity, str) and identity:
        return {"legacy_identity": identity}
    return {}


def _is_owner(user: User, identity: dict) -> bool:
    return identity.get("user_id") == str(user.id) or identity.get("legacy_identity") == str(user.id)


def _is_publicly_visible(user: User, profile: FreelancerProfile | None) -> bool:
    if user.role != "freelancer" or user.status != "active":
        return False
    return bool(profile and profile.validationStatus == "approved")


def _serialize_gig(gig: Gig) -> dict:
    return {
        "id": str(gig.id),
        "title": gig.title,
        "description": gig.description,
        "price": gig.price,
        "category": next((category.name for category in gig.category_ids if category), "Autres"),
        "categories": [category.name for category in gig.category_ids if category],
        "tags": gig.tags or [],
        "status": gig.status,
        "createdAt": gig.createdAt.isoformat() if gig.createdAt else None,
        "updatedAt": gig.updatedAt.isoformat() if gig.updatedAt else None,
    }


def _serialize_product(product: Product) -> dict:
    return {
        "id": str(product.id),
        "title": product.title,
        "description": product.description,
        "version": product.version,
        "license": product.license,
        "price": product.price,
        "tags": product.tags or [],
        "status": product.status,
        "createdAt": product.createdAt.isoformat() if product.createdAt else None,
        "updatedAt": product.updatedAt.isoformat() if product.updatedAt else None,
    }


def _serialize_feedback(feedback: Feedback) -> dict:
    return {
        "id": str(feedback.id),
        "authorName": feedback.user_id.full_name if feedback.user_id else "Client",
        "comment": feedback.comment,
        "gig_id": str(feedback.gig_id.id) if feedback.gig_id else None,
        "product_id": str(feedback.product_id.id) if feedback.product_id else None,
        "createdAt": feedback.createdAt.isoformat() if feedback.createdAt else None,
    }


def _serialize_profile_response(user: User, profile: FreelancerProfile) -> dict:
    return {
        "freelancer": _serialize_freelancer(
            user,
            profile,
            include_details=True,
            include_all_gigs=True,
            include_subscription=True,
        ),
    }


def _get_current_freelancer() -> tuple[User | None, FreelancerProfile | None]:
    current_user_id = get_jwt_identity()
    if not current_user_id:
        return None, None

    user = User.objects(id=current_user_id, role="freelancer").first()
    if not user:
        return None, None

    profile = FreelancerProfile.objects(user_id=user).first()
    if not profile:
        profile = FreelancerProfile(user_id=user)

    return user, profile


def _parse_list_field(value) -> list[str]:
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]

    if isinstance(value, str):
        separators = ["\n", ",", ";"]
        items = [value]
        for separator in separators:
            if separator in value:
                items = [chunk for item in items for chunk in item.split(separator)]
        return [item.strip() for item in items if item.strip()]

    return []


def _resolve_categories(category_values) -> tuple[list[Category], str | None]:
    category_names = _parse_list_field(category_values)
    if not category_names:
        return [], "Au moins une categorie est requise"

    categories: list[Category] = []
    missing: list[str] = []
    seen: set[str] = set()

    for raw_name in category_names:
        normalized = raw_name.strip()
        if not normalized:
            continue

        lowered = normalized.lower()
        if lowered in seen:
            continue
        seen.add(lowered)

        category = Category.objects(name__iexact=normalized).first()
        if not category:
            missing.append(normalized)
            continue
        categories.append(category)

    if missing:
        return [], f"Categories introuvables: {', '.join(missing)}"

    if not categories:
        return [], "Au moins une categorie valide est requise"

    return categories, None


def _save_cv(uploaded_file) -> str:
    original_name = secure_filename(uploaded_file.filename or "cv.pdf")
    extension = Path(original_name).suffix.lower() or ".pdf"
    generated_name = f"{uuid.uuid4().hex}{extension}"
    target_dir = Path(current_app.config["CV_UPLOAD_FOLDER"])
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = target_dir / generated_name
    uploaded_file.save(target_path)
    return url_for("freelancers.get_uploaded_cv", filename=generated_name, _external=True)


def _serialize_freelancer(
    user: User,
    profile: FreelancerProfile | None,
    include_details: bool = False,
    include_all_gigs: bool = False,
    include_subscription: bool = False,
) -> dict:
    approved_gigs = Gig.objects(freelancer_id=user, status="approved").order_by("-updatedAt")
    visible_gigs = Gig.objects(freelancer_id=user).order_by("-updatedAt") if include_all_gigs else approved_gigs
    approved_products = Product.objects(freelancer_id=user, status="approved").order_by("-updatedAt")
    reviews = Feedback.objects(target_user_id=user).order_by("-createdAt")

    payload = {
        "id": str(user.id),
        "full_name": user.full_name,
        "nom": user.nom,
        "prenom": user.prenom,
        "email": user.email,
        "avatarUrl": user.avatarUrl or "",
        "role": user.role,
        "status": user.status,
        "bio": profile.bio if profile else "",
        "skills": profile.skills if profile else [],
        "cvUrl": profile.cvUrl if profile else "",
        "portfolioLinks": profile.portfolioLinks if profile else [],
        "validationStatus": profile.validationStatus if profile else None,
        "subscription": build_subscription_payload(user) if include_subscription else None,
        "stats": {
            "skills": len(profile.skills) if profile and profile.skills else 0,
            "projects": approved_gigs.count(),
            "products": approved_products.count(),
            "reviews": reviews.count(),
        },
        "createdAt": user.createdAt.isoformat() if user.createdAt else None,
        "updatedAt": user.updatedAt.isoformat() if user.updatedAt else None,
    }

    if include_details:
        payload["gigs"] = [_serialize_gig(gig) for gig in visible_gigs]
        payload["products"] = [_serialize_product(product) for product in approved_products]
        payload["reviews"] = [_serialize_feedback(feedback) for feedback in reviews[:10]]

    return payload


@freelancers_bp.get("")
def list_freelancers():
    identity = _get_request_identity()
    users = User.objects(role="freelancer").order_by("-updatedAt")
    freelancers = []

    for user in users:
        profile = FreelancerProfile.objects(user_id=user).first()
        if _is_publicly_visible(user, profile) or _is_owner(user, identity):
            freelancers.append(_serialize_freelancer(user, profile, include_details=False))

    return jsonify(freelancers=freelancers), 200


@freelancers_bp.get("/<user_id>")
def get_freelancer(user_id: str):
    identity = _get_request_identity()

    try:
        user = User.objects(id=user_id, role="freelancer").first()
    except ValidationError:
        user = None

    if not user:
        return jsonify(message="Freelancer not found"), 404

    profile = FreelancerProfile.objects(user_id=user).first()
    if not (_is_publicly_visible(user, profile) or _is_owner(user, identity)):
        return jsonify(message="Freelancer profile is not publicly available"), 404

    return jsonify(
        freelancer=_serialize_freelancer(
            user,
            profile,
            include_details=True,
            include_all_gigs=_is_owner(user, identity),
            include_subscription=_is_owner(user, identity),
        )
    ), 200


@freelancers_bp.get("/uploads/cv/<path:filename>")
def get_uploaded_cv(filename: str):
    return send_from_directory(current_app.config["CV_UPLOAD_FOLDER"], filename, as_attachment=False)


@freelancers_bp.patch("/me/profile")
@jwt_required()
def update_my_profile():
    user, profile = _get_current_freelancer()
    if not user or not profile:
        return jsonify(message="Freelancer not found"), 404
    subscription_error = require_freelancer_subscription(user)
    if subscription_error:
        return subscription_error

    data = request.get_json() or {}

    if "bio" in data:
        profile.bio = (data.get("bio") or "").strip()
    if "skills" in data:
        profile.skills = _parse_list_field(data.get("skills"))
    if "portfolioLinks" in data:
        profile.portfolioLinks = _parse_list_field(data.get("portfolioLinks"))

    if profile.validationStatus == "rejected":
        profile.validationStatus = "draft"

    profile.save()
    return jsonify(**_serialize_profile_response(user, profile)), 200


@freelancers_bp.post("/me/cv")
@jwt_required()
def upload_my_cv():
    user, profile = _get_current_freelancer()
    if not user or not profile:
        return jsonify(message="Freelancer not found"), 404
    subscription_error = require_freelancer_subscription(user)
    if subscription_error:
        return subscription_error

    uploaded_file = request.files.get("cv")
    if not uploaded_file or not uploaded_file.filename:
        return jsonify(message="cv is required"), 400

    extension = Path(secure_filename(uploaded_file.filename)).suffix.lower()
    if extension != ".pdf":
        return jsonify(message="Only PDF files are allowed"), 400

    profile.cvUrl = _save_cv(uploaded_file)
    if profile.validationStatus == "rejected":
        profile.validationStatus = "draft"
    profile.save()

    return jsonify(**_serialize_profile_response(user, profile)), 200


@freelancers_bp.post("/me/submit")
@jwt_required()
def submit_my_profile_for_review():
    user, profile = _get_current_freelancer()
    if not user or not profile:
        return jsonify(message="Freelancer not found"), 404
    subscription_error = require_freelancer_subscription(user)
    if subscription_error:
        return subscription_error

    if not (profile.bio or "").strip():
        return jsonify(message="La bio est obligatoire avant soumission"), 400
    if not (profile.skills or []):
        return jsonify(message="Ajoutez au moins une competence avant soumission"), 400
    if not (profile.cvUrl or "").strip():
        return jsonify(message="Ajoutez votre CV PDF avant soumission"), 400

    profile.validationStatus = "pending"
    user.status = "pending"
    profile.save()
    user.save()

    return jsonify(**_serialize_profile_response(user, profile)), 200


@freelancers_bp.patch("/me/gigs/<gig_id>")
@jwt_required()
def update_my_gig(gig_id: str):
    user, _profile = _get_current_freelancer()
    if not user:
        return jsonify(message="Freelancer not found"), 404
    subscription_error = require_freelancer_subscription(user)
    if subscription_error:
        return subscription_error

    try:
        gig = Gig.objects(id=gig_id, freelancer_id=user).first()
    except ValidationError:
        gig = None

    if not gig:
        return jsonify(message="Gig not found"), 404

    data = request.get_json() or {}

    title = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()
    tags = _parse_list_field(data.get("tags"))
    categories, category_error = _resolve_categories(data.get("categories"))

    price_raw = data.get("price")
    try:
        price = float(price_raw)
    except (TypeError, ValueError):
        return jsonify(message="Le prix doit etre un nombre valide"), 400

    if not title:
        return jsonify(message="Le titre est obligatoire"), 400
    if not description:
        return jsonify(message="La description est obligatoire"), 400
    if price < 0:
        return jsonify(message="Le prix doit etre positif"), 400
    if category_error:
        return jsonify(message=category_error), 400

    gig.title = title
    gig.description = description
    gig.price = price
    gig.tags = tags
    gig.category_ids = categories
    gig.status = "pending"
    gig.save()

    return jsonify(gig=_serialize_gig(gig)), 200


@freelancers_bp.post("/me/gigs")
@jwt_required()
def create_my_gig():
    user, _profile = _get_current_freelancer()
    if not user:
        return jsonify(message="Freelancer not found"), 404
    subscription_error = require_freelancer_subscription(user)
    if subscription_error:
        return subscription_error

    data = request.get_json() or {}
    title = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()
    tags = _parse_list_field(data.get("tags"))
    categories, category_error = _resolve_categories(data.get("categories"))

    price_raw = data.get("price")
    try:
        price = float(price_raw)
    except (TypeError, ValueError):
        return jsonify(message="Le prix doit etre un nombre valide"), 400

    if not title:
        return jsonify(message="Le titre est obligatoire"), 400
    if not description:
        return jsonify(message="La description est obligatoire"), 400
    if price < 0:
        return jsonify(message="Le prix doit etre positif"), 400
    if category_error:
        return jsonify(message=category_error), 400

    gig = Gig(
        freelancer_id=user,
        title=title,
        description=description,
        price=price,
        tags=tags,
        category_ids=categories,
        status="pending",
    )
    gig.save()

    return jsonify(gig=_serialize_gig(gig)), 201


@freelancers_bp.post("/me/products")
@jwt_required()
def create_my_product():
    user, _profile = _get_current_freelancer()
    if not user:
        return jsonify(message="Freelancer not found"), 404

    data = request.get_json() or {}
    title = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()
    version = (data.get("version") or "").strip()
    license_value = (data.get("license") or "").strip()
    file_url = (data.get("fileUrl") or "").strip()
    tags = _parse_list_field(data.get("tags"))
    categories, category_error = _resolve_categories(data.get("categories"))

    price_raw = data.get("price")
    try:
        price = float(price_raw)
    except (TypeError, ValueError):
        return jsonify(message="Le prix doit etre un nombre valide"), 400

    if not title:
        return jsonify(message="Le titre est obligatoire"), 400
    if not description:
        return jsonify(message="La description est obligatoire"), 400
    if price < 0:
        return jsonify(message="Le prix doit etre positif"), 400
    if not version:
        return jsonify(message="La version est obligatoire"), 400
    if not license_value:
        return jsonify(message="La licence est obligatoire"), 400
    if not file_url:
        return jsonify(message="L'URL du fichier est requise"), 400
    if category_error:
        return jsonify(message=category_error), 400

    product = Product(
        freelancer_id=user,
        title=title,
        description=description,
        version=version,
        license=license_value,
        price=price,
        fileUrl=file_url,
        tags=tags,
        category_ids=categories,
        status="pending",
    )
    product.save()

    return jsonify(product=_serialize_product(product)), 201


@freelancers_bp.post("/me/subscription/renew")
@jwt_required()
def renew_my_subscription():
    user, profile = _get_current_freelancer()
    if not user or not profile:
        return jsonify(message="Freelancer not found"), 404

    renew_freelancer_subscription(user)
    return jsonify(**_serialize_profile_response(user, profile)), 200


@freelancers_bp.get("/gigs/<gig_id>")
def get_gig_detail(gig_id: str):
    identity = _get_request_identity()

    try:
        gig = Gig.objects(id=gig_id).first()
    except ValidationError:
        gig = None

    if not gig:
        return jsonify(message="Gig not found"), 404

    freelancer = gig.freelancer_id
    profile = FreelancerProfile.objects(user_id=freelancer).first() if freelancer else None

    if not freelancer or not (_is_publicly_visible(freelancer, profile) or _is_owner(freelancer, identity)):
        return jsonify(message="Gig not found"), 404

    return jsonify(
        project={
            "id": str(gig.id),
            "title": gig.title,
            "description": gig.description,
            "price": gig.price,
            "tags": gig.tags or [],
            "status": gig.status,
            "createdAt": gig.createdAt.isoformat() if gig.createdAt else None,
            "updatedAt": gig.updatedAt.isoformat() if gig.updatedAt else None,
            "freelancerId": str(freelancer.id),
            "freelancerName": freelancer.full_name,
            "skills": profile.skills if profile else [],
            "validationStatus": profile.validationStatus if profile else None,
        }
    ), 200


@freelancers_bp.post("/<user_id>/reviews")
@jwt_required()
def create_or_update_review(user_id: str):
    current_user_id = get_jwt_identity()
    current_user = User.objects(id=current_user_id).first()
    if not current_user:
        return jsonify(message="User not found"), 404
    if current_user.role != "client":
        return jsonify(message="Only clients can leave reviews"), 403

    try:
        freelancer = User.objects(id=user_id, role="freelancer").first()
    except ValidationError:
        freelancer = None

    if not freelancer:
        return jsonify(message="Freelancer not found"), 404

    if str(current_user.id) == str(freelancer.id):
        return jsonify(message="You cannot review yourself"), 400

    data = request.get_json() or {}
    comment = (data.get("comment") or "").strip()
    if not comment:
        return jsonify(message="comment is required"), 400

    review = Feedback.objects(
        user_id=current_user,
        target_user_id=freelancer,
        gig_id=None,
        product_id=None,
    ).first()

    if review:
        review.comment = comment
        review.save()
    else:
        review = Feedback(
            user_id=current_user,
            target_user_id=freelancer,
            comment=comment,
        ).save()

    create_notification(
        freelancer,
        "feedback_received",
        "Nouveau feedback client",
        f"{current_user.full_name} a laisse un feedback sur votre profil freelance.",
        f"/freelancer-profile/{freelancer.id}",
    )

    return jsonify(review=_serialize_feedback(review)), 201
