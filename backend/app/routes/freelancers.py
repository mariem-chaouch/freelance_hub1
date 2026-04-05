from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required, verify_jwt_in_request
from mongoengine.errors import ValidationError

from ..notifications import create_notification
from ..models import Feedback, FreelancerProfile, Gig, Product, User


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
    return identity.get("user_id") == str(user.id)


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


def _serialize_freelancer(user: User, profile: FreelancerProfile | None, include_details: bool = False) -> dict:
    approved_gigs = Gig.objects(freelancer_id=user, status="approved").order_by("-updatedAt")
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
        payload["gigs"] = [_serialize_gig(gig) for gig in approved_gigs]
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

    return jsonify(freelancer=_serialize_freelancer(user, profile, include_details=True)), 200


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
