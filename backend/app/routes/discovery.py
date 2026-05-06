from collections import Counter

from flask import Blueprint, jsonify

from ..models import Category, Feedback, FreelancerProfile, Gig, Offer, Product, Proposal, User


discovery_bp = Blueprint("discovery", __name__, url_prefix="/discover")


def _serialize_category(category: Category, usage_count: int) -> dict:
    return {
        "id": str(category.id),
        "name": category.name,
        "description": category.description or "",
        "count": usage_count,
    }


def _serialize_offer(offer: Offer, proposals_count: int) -> dict:
    client = offer.client_id if isinstance(offer.client_id, User) else None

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


def _serialize_featured_freelancer(
    user: User,
    profile: FreelancerProfile,
    gigs_count: int,
    products_count: int,
    feedback_count: int,
) -> dict:
    return {
        "id": str(user.id),
        "fullName": user.full_name,
        "bio": profile.bio or "Freelancer disponible pour vos projets.",
        "skills": profile.skills or [],
        "validationStatus": profile.validationStatus,
        "avatarUrl": user.avatarUrl or "",
        "completedProjects": gigs_count,
        "gigsCount": gigs_count,
        "productsCount": products_count,
        "feedbackCount": feedback_count,
        "createdAt": user.createdAt.isoformat() if user.createdAt else None,
        "updatedAt": user.updatedAt.isoformat() if user.updatedAt else None,
    }


@discovery_bp.get("/home-data")
def home_data():
    categories_list = list(Category.objects.order_by("name"))
    approved_gigs = list(Gig.objects(status="approved"))
    approved_products = list(Product.objects(status="approved"))
    latest_offers = list(Offer.objects.order_by("-createdAt")[:6])
    latest_proposals = list(Proposal.objects.order_by("-createdAt")[:6])
    approved_profiles = list(FreelancerProfile.objects(validationStatus="approved"))

    category_usage = Counter()
    for gig in approved_gigs:
        for category in gig.category_ids or []:
            if category:
                category_usage[str(category.id)] += 1
    for product in approved_products:
        for category in product.category_ids or []:
            if category:
                category_usage[str(category.id)] += 1

    categories = [
        _serialize_category(category, category_usage.get(str(category.id), 0))
        for category in categories_list
    ]

    offer_proposal_counts = Counter(
        str(proposal.offer_id.id)
        for proposal in Proposal.objects(offer_id__in=latest_offers).only("offer_id")
        if proposal.offer_id
    )
    offers = [
        _serialize_offer(offer, offer_proposal_counts.get(str(offer.id), 0))
        for offer in latest_offers
    ]
    proposals = [_serialize_proposal(proposal) for proposal in latest_proposals]

    gigs_per_user = Counter(
        str(gig.freelancer_id.id)
        for gig in approved_gigs
        if gig.freelancer_id and gig.freelancer_id.status == "active"
    )
    products_per_user = Counter(
        str(product.freelancer_id.id)
        for product in approved_products
        if product.freelancer_id and product.freelancer_id.status == "active"
    )

    active_profiles = [
        profile
        for profile in approved_profiles
        if profile.user_id and profile.user_id.status == "active"
    ]
    active_user_ids = [profile.user_id for profile in active_profiles if profile.user_id]
    feedback_per_user = Counter(
        str(feedback.target_user_id.id)
        for feedback in Feedback.objects(target_user_id__in=active_user_ids).only("target_user_id")
        if feedback.target_user_id
    )

    featured_freelancers = [
        _serialize_featured_freelancer(
            profile.user_id,
            profile,
            gigs_per_user.get(str(profile.user_id.id), 0),
            products_per_user.get(str(profile.user_id.id), 0),
            feedback_per_user.get(str(profile.user_id.id), 0),
        )
        for profile in active_profiles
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
        "freelancers": len(featured_freelancers),
        "clients": User.objects(role="client", status="active").count(),
        "services": len(approved_gigs),
        "products": len(approved_products),
    }

    return jsonify(
        stats=stats,
        categories=categories,
        offers=offers,
        proposals=proposals,
        featuredFreelancers=featured_freelancers[:6],
    ), 200
