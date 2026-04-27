from flask import Blueprint, jsonify

from ..models import Category, Feedback, FreelancerProfile, Gig, Offer, Product, Proposal, User


discovery_bp = Blueprint("discovery", __name__, url_prefix="/discover")


def _serialize_category(category: Category) -> dict:
    gigs_count = Gig.objects(category_ids=category).count()
    products_count = Product.objects(category_ids=category).count()

    return {
        "id": str(category.id),
        "name": category.name,
        "description": category.description or "",
        "count": gigs_count + products_count,
    }


def _serialize_offer(offer: Offer) -> dict:
    client = offer.client_id if isinstance(offer.client_id, User) else None
    proposals_count = Proposal.objects(offer_id=offer).count()

    return {
        "id": str(offer.id),
        "title": offer.title,
        "description": offer.description,
        "budget": offer.budget,
        "status": offer.status,
        "deadline": offer.deadline.isoformat() if offer.deadline else None,
        "clientName": client.full_name if client else "Client",
        "createdAt": offer.createdAt.isoformat() if offer.createdAt else None,
        "proposalsCount": proposals_count,
    }


def _serialize_proposal(proposal: Proposal) -> dict:
    freelancer = proposal.freelancer_id if isinstance(proposal.freelancer_id, User) else None
    offer = proposal.offer_id if isinstance(proposal.offer_id, Offer) else None

    return {
        "id": str(proposal.id),
        "amount": proposal.amount,
        "message": proposal.message,
        "status": proposal.status,
        "createdAt": proposal.createdAt.isoformat() if proposal.createdAt else None,
        "freelancerName": freelancer.full_name if freelancer else "Freelancer",
        "offerTitle": offer.title if offer else "Offre",
    }


def _serialize_featured_freelancer(user: User, profile: FreelancerProfile) -> dict:
    approved_gigs = Gig.objects(freelancer_id=user, status="approved")
    approved_products = Product.objects(freelancer_id=user, status="approved")
    feedback_count = Feedback.objects(target_user_id=user).count()

    return {
        "id": str(user.id),
        "fullName": user.full_name,
        "bio": profile.bio or "Freelancer disponible pour vos projets.",
        "skills": profile.skills or [],
        "validationStatus": profile.validationStatus,
        "avatarUrl": user.avatarUrl or "",
        "completedProjects": approved_gigs.count(),
        "gigsCount": approved_gigs.count(),
        "productsCount": approved_products.count(),
        "feedbackCount": feedback_count,
        "createdAt": user.createdAt.isoformat() if user.createdAt else None,
        "updatedAt": user.updatedAt.isoformat() if user.updatedAt else None,
    }


@discovery_bp.get("/home-data")
def home_data():
    categories = [
        _serialize_category(category)
        for category in Category.objects.order_by("name")
    ]
    offers = [
        _serialize_offer(offer)
        for offer in Offer.objects.order_by("-createdAt")[:6]
    ]
    proposals = [
        _serialize_proposal(proposal)
        for proposal in Proposal.objects.order_by("-createdAt")[:6]
    ]
    approved_profiles = FreelancerProfile.objects(validationStatus="approved")
    featured_freelancers = [
        _serialize_featured_freelancer(profile.user_id, profile)
        for profile in approved_profiles
        if profile.user_id and profile.user_id.status == "active"
    ]
    featured_freelancers.sort(
        key=lambda item: (
            item["completedProjects"],
            item["feedbackCount"],
            item["productsCount"],
            item["createdAt"] or "",
        ),
        reverse=True,
    )

    stats = {
        "freelancers": User.objects(role="freelancer").count(),
        "clients": User.objects(role="client").count(),
        "services": Gig.objects.count(),
        "products": Product.objects.count(),
    }

    return jsonify(
        stats=stats,
        categories=categories,
        offers=offers,
        proposals=proposals,
        featuredFreelancers=featured_freelancers[:6],
    ), 200
