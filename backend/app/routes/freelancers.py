from mongoengine.errors import ValidationError
from flask import Blueprint, jsonify

from ..models import FreelancerProfile, User


freelancers_bp = Blueprint("freelancers", __name__, url_prefix="/freelancers")


def _serialize_freelancer(user: User, profile: FreelancerProfile | None) -> dict:
    return {
        "id": str(user.id),
        "full_name": user.full_name,
        "nom": user.nom,
        "prenom": user.prenom,
        "email": user.email,
        "role": user.role,
        "status": user.status,
        "bio": profile.bio if profile else "",
        "skills": profile.skills if profile else [],
        "cvUrl": profile.cvUrl if profile else "",
        "portfolioLinks": profile.portfolioLinks if profile else [],
        "validationStatus": profile.validationStatus if profile else None,
        "createdAt": user.createdAt.isoformat() if user.createdAt else None,
        "updatedAt": user.updatedAt.isoformat() if user.updatedAt else None,
    }


@freelancers_bp.get("")
def list_freelancers():
    users = User.objects(role="freelancer", status="active").order_by("-updatedAt")
    freelancers = []
    for user in users:
        profile = FreelancerProfile.objects(user_id=user).first()
        freelancers.append(_serialize_freelancer(user, profile))

    return jsonify(freelancers=freelancers), 200


@freelancers_bp.get("/<user_id>")
def get_freelancer(user_id: str):
    try:
        user = User.objects(id=user_id, role="freelancer").first()
    except ValidationError:
        user = None

    if not user:
        return jsonify(message="Freelancer not found"), 404

    profile = FreelancerProfile.objects(user_id=user).first()
    return jsonify(freelancer=_serialize_freelancer(user, profile)), 200
