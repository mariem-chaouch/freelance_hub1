from datetime import datetime, timedelta

from flask import Blueprint, jsonify

from ..models import Feedback, FreelancerProfile, Gig


gigs_bp = Blueprint("gigs", __name__, url_prefix="/gigs")


def _gig_image(gig_id: str) -> str:
    return f"https://picsum.photos/seed/gig-{gig_id}/640/480"


def _seller_avatar(avatar_url: str | None, seller_id: str) -> str:
    return avatar_url or f"https://i.pravatar.cc/150?u=freelancer-{seller_id}"


def _serialize_gig(gig: Gig) -> dict:
    freelancer = gig.freelancer_id
    profile = FreelancerProfile.objects(user_id=freelancer).first() if freelancer else None
    category_names = [category.name for category in gig.category_ids if category]
    reviews_count = Feedback.objects(gig_id=gig).count()
    seller_id = str(freelancer.id) if freelancer else ""

    return {
        "id": str(gig.id),
        "title": gig.title,
        "description": gig.description,
        "price": gig.price,
        "category": category_names[0] if category_names else "Autres",
        "categories": category_names,
        "tags": gig.tags or [],
        "rating": 5 if reviews_count else 0,
        "reviewsCount": reviews_count,
        "sellerId": seller_id,
        "sellerName": freelancer.full_name if freelancer else "Freelancer inconnu",
        "sellerAvatar": _seller_avatar(freelancer.avatarUrl if freelancer else "", seller_id or str(gig.id)),
        "image": _gig_image(str(gig.id)),
        "isNew": bool(gig.createdAt and gig.createdAt >= datetime.utcnow() - timedelta(days=14)),
        "isPopular": False,
        "status": gig.status,
        "deliveryTime": "A definir",
        "createdAt": gig.createdAt.isoformat() if gig.createdAt else None,
        "updatedAt": gig.updatedAt.isoformat() if gig.updatedAt else None,
        "validationStatus": profile.validationStatus if profile else None,
    }


@gigs_bp.get("")
def list_gigs():
    serialized_gigs = [
        _serialize_gig(gig)
        for gig in Gig.objects(status="approved").order_by("-createdAt")
        if gig.freelancer_id and gig.freelancer_id.status == "active"
    ]

    popular_ids = {
        item["id"]
        for item in sorted(
            serialized_gigs,
            key=lambda gig: (gig["reviewsCount"], gig["createdAt"] or ""),
            reverse=True,
        )[:3]
        if item["reviewsCount"]
    }

    for gig in serialized_gigs:
        gig["isPopular"] = gig["id"] in popular_ids

    return jsonify(gigs=serialized_gigs), 200
