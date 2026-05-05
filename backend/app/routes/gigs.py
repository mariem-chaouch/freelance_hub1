from collections import Counter
from datetime import datetime, timedelta

from flask import Blueprint, jsonify

from ..models import Feedback, FreelancerProfile, Gig


gigs_bp = Blueprint("gigs", __name__, url_prefix="/gigs")


def _gig_image(gig_id: str) -> str:
    return f"https://picsum.photos/seed/gig-{gig_id}/640/480"


def _seller_avatar(avatar_url: str | None, seller_id: str) -> str:
    return avatar_url or f"https://i.pravatar.cc/150?u=freelancer-{seller_id}"


def _serialize_gig(gig: Gig, profile: FreelancerProfile | None, reviews_count: int) -> dict:
    freelancer = gig.freelancer_id
    category_names = [category.name for category in gig.category_ids if category]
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
    approved_gigs = list(Gig.objects(status="approved").order_by("-createdAt"))
    active_gigs = [
        gig for gig in approved_gigs
        if gig.freelancer_id and gig.freelancer_id.status == "active"
    ]
    freelancer_ids = [gig.freelancer_id for gig in active_gigs if gig.freelancer_id]
    profiles_by_user_id = {
        str(profile.user_id.id): profile
        for profile in FreelancerProfile.objects(user_id__in=freelancer_ids)
        if profile.user_id
    }
    review_counts = Counter(
        str(feedback.gig_id.id)
        for feedback in Feedback.objects(gig_id__in=active_gigs).only("gig_id")
        if feedback.gig_id
    )

    serialized_gigs = [
        _serialize_gig(
            gig,
            profiles_by_user_id.get(str(gig.freelancer_id.id)) if gig.freelancer_id else None,
            review_counts.get(str(gig.id), 0),
        )
        for gig in active_gigs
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
