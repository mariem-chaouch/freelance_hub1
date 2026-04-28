from datetime import datetime

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required, verify_jwt_in_request
from mongoengine.errors import ValidationError

from ..notifications import create_notification
from ..models import Conversation, LastMessage, Offer, Proposal, User
from ..subscriptions import require_freelancer_subscription


offers_bp = Blueprint("offers", __name__, url_prefix="/offers")


def _get_optional_user() -> User | None:
    verify_jwt_in_request(optional=True)
    user_id = get_jwt_identity()
    if not user_id:
        return None
    return User.objects(id=user_id).first()


def _get_current_user() -> User | None:
    user_id = get_jwt_identity()
    if not user_id:
        return None
    return User.objects(id=user_id).first()


def _serialize_offer(offer: Offer) -> dict:
    client = offer.client_id if isinstance(offer.client_id, User) else None
    proposals = Proposal.objects(offer_id=offer).order_by("-createdAt")

    return {
        "id": str(offer.id),
        "title": offer.title,
        "description": offer.description,
        "budget": offer.budget,
        "status": offer.status,
        "deadline": offer.deadline.isoformat() if offer.deadline else None,
        "createdAt": offer.createdAt.isoformat() if offer.createdAt else None,
        "updatedAt": offer.updatedAt.isoformat() if offer.updatedAt else None,
        "clientId": str(client.id) if client else None,
        "clientName": client.full_name if client else "Client",
        "proposalsCount": proposals.count(),
        "acceptedProposalId": next(
            (str(proposal.id) for proposal in proposals if proposal.status == "acceptee"),
            None,
        ),
    }


def _serialize_proposal(proposal: Proposal) -> dict:
    freelancer = proposal.freelancer_id if isinstance(proposal.freelancer_id, User) else None

    return {
        "id": str(proposal.id),
        "offerId": str(proposal.offer_id.id) if proposal.offer_id else None,
        "freelancerId": str(freelancer.id) if freelancer else None,
        "freelancerName": freelancer.full_name if freelancer else "Freelancer",
        "amount": proposal.amount,
        "message": proposal.message,
        "status": proposal.status,
        "createdAt": proposal.createdAt.isoformat() if proposal.createdAt else None,
        "updatedAt": proposal.updatedAt.isoformat() if proposal.updatedAt else None,
    }


def _get_offer_or_none(offer_id: str) -> Offer | None:
    try:
        return Offer.objects(id=offer_id).first()
    except ValidationError:
        return None


def _get_proposal_or_none(proposal_id: str) -> Proposal | None:
    try:
        return Proposal.objects(id=proposal_id).first()
    except ValidationError:
        return None


def _parse_deadline(raw_value: str | None):
    if not raw_value:
        return None

    try:
        return datetime.fromisoformat(raw_value.replace("Z", "+00:00"))
    except ValueError:
        return None


@offers_bp.get("")
def list_offers():
    current_user = _get_optional_user()
    queryset = Offer.objects.order_by("-createdAt")

    if current_user and current_user.role == "client":
      queryset = queryset.filter(client_id=current_user)
    else:
      queryset = queryset.filter(status="open")

    return jsonify(offers=[_serialize_offer(offer) for offer in queryset]), 200


@offers_bp.get("/mine")
@jwt_required()
def list_my_offers():
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404
    if current_user.role != "client":
        return jsonify(message="Only clients can access their offers"), 403

    offers = Offer.objects(client_id=current_user).order_by("-createdAt")
    return jsonify(offers=[_serialize_offer(offer) for offer in offers]), 200


@offers_bp.get("/<offer_id>")
def get_offer_detail(offer_id: str):
    current_user = _get_optional_user()
    offer = _get_offer_or_none(offer_id)
    if not offer:
        return jsonify(message="Offer not found"), 404

    is_owner = bool(current_user and str(offer.client_id.id) == str(current_user.id))
    if offer.status != "open" and not is_owner:
        return jsonify(message="Offer not found"), 404

    return jsonify(offer=_serialize_offer(offer)), 200


@offers_bp.post("")
@jwt_required()
def create_offer():
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404
    if current_user.role != "client":
        return jsonify(message="Only clients can create offers"), 403

    data = request.get_json() or {}
    title = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()
    status = (data.get("status") or "open").strip()
    deadline = _parse_deadline(data.get("deadline"))

    try:
        budget = float(data.get("budget") or 0)
    except (TypeError, ValueError):
        budget = -1

    if not title or not description:
        return jsonify(message="title and description are required"), 400
    if budget < 0:
        return jsonify(message="budget must be a positive number"), 400
    if status not in {"open", "closed", "draft"}:
        return jsonify(message="Invalid status"), 400
    if not deadline:
        return jsonify(message="deadline is required"), 400

    offer = Offer(
        client_id=current_user,
        title=title,
        description=description,
        budget=budget,
        deadline=deadline,
        status=status,
    ).save()

    return jsonify(offer=_serialize_offer(offer)), 201


@offers_bp.patch("/<offer_id>")
@jwt_required()
def update_offer(offer_id: str):
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404
    if current_user.role != "client":
        return jsonify(message="Only clients can update offers"), 403

    offer = _get_offer_or_none(offer_id)
    if not offer or str(offer.client_id.id) != str(current_user.id):
        return jsonify(message="Offer not found"), 404

    data = request.get_json() or {}

    if "title" in data:
        offer.title = (data.get("title") or "").strip()
    if "description" in data:
        offer.description = (data.get("description") or "").strip()
    if "budget" in data:
        try:
            offer.budget = float(data.get("budget") or 0)
        except (TypeError, ValueError):
            return jsonify(message="budget must be a positive number"), 400
    if "status" in data:
        status = (data.get("status") or "").strip()
        if status not in {"open", "closed", "draft"}:
            return jsonify(message="Invalid status"), 400
        offer.status = status
    if "deadline" in data:
        deadline = _parse_deadline(data.get("deadline"))
        if not deadline:
            return jsonify(message="Invalid deadline"), 400
        offer.deadline = deadline

    if not offer.title or not offer.description:
        return jsonify(message="title and description are required"), 400

    offer.updatedAt = datetime.utcnow()
    offer.save()
    return jsonify(offer=_serialize_offer(offer)), 200


@offers_bp.get("/<offer_id>/proposals")
@jwt_required()
def list_offer_proposals(offer_id: str):
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404
    if current_user.role != "client":
        return jsonify(message="Only clients can access offer proposals"), 403

    offer = _get_offer_or_none(offer_id)
    if not offer or str(offer.client_id.id) != str(current_user.id):
        return jsonify(message="Offer not found"), 404

    proposals = Proposal.objects(offer_id=offer).order_by("-createdAt")
    return jsonify(
        offer=_serialize_offer(offer),
        proposals=[_serialize_proposal(proposal) for proposal in proposals],
    ), 200


@offers_bp.post("/<offer_id>/proposals")
@jwt_required()
def create_or_update_proposal(offer_id: str):
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404
    if current_user.role != "freelancer":
        return jsonify(message="Only freelancers can send proposals"), 403
    subscription_error = require_freelancer_subscription(current_user)
    if subscription_error:
        return subscription_error

    offer = _get_offer_or_none(offer_id)
    if not offer or offer.status != "open":
        return jsonify(message="Offer not found"), 404
    if str(offer.client_id.id) == str(current_user.id):
        return jsonify(message="You cannot propose on your own offer"), 400

    data = request.get_json() or {}
    message = (data.get("message") or "").strip()

    try:
        amount = float(data.get("amount") or 0)
    except (TypeError, ValueError):
        amount = -1

    if not message:
        return jsonify(message="message is required"), 400
    if amount < 0:
        return jsonify(message="amount must be a positive number"), 400

    proposal = Proposal.objects(offer_id=offer, freelancer_id=current_user).first()
    if proposal:
        proposal.amount = amount
        proposal.message = message
        proposal.status = "en_attente"
        proposal.updatedAt = datetime.utcnow()
        proposal.save()
        return jsonify(proposal=_serialize_proposal(proposal)), 200

    proposal = Proposal(
        offer_id=offer,
        freelancer_id=current_user,
        amount=amount,
        message=message,
        status="en_attente",
    ).save()

    create_notification(
        offer.client_id,
        "proposal_received",
        "Nouvelle proposition recue",
        f"{current_user.full_name} a envoye une proposition pour votre offre '{offer.title}'.",
        f"/client-offers/{offer.id}",
    )
    return jsonify(proposal=_serialize_proposal(proposal)), 201


@offers_bp.post("/<offer_id>/proposals/<proposal_id>/accept")
@jwt_required()
def accept_proposal(offer_id: str, proposal_id: str):
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404
    if current_user.role != "client":
        return jsonify(message="Only clients can accept proposals"), 403

    offer = _get_offer_or_none(offer_id)
    proposal = _get_proposal_or_none(proposal_id)
    if not offer or not proposal or str(proposal.offer_id.id) != str(offer.id):
        return jsonify(message="Proposal not found"), 404
    if str(offer.client_id.id) != str(current_user.id):
        return jsonify(message="Offer not found"), 404
    if offer.status == "closed" and proposal.status != "acceptee":
        return jsonify(message="This offer is already closed"), 400

    accepted_proposal = Proposal.objects(offer_id=offer, status="acceptee").first()
    if accepted_proposal and str(accepted_proposal.id) != str(proposal.id):
        return jsonify(message="A proposal has already been accepted for this offer"), 400

    now = datetime.utcnow()
    other_proposals = Proposal.objects(offer_id=offer, id__ne=proposal.id)
    for other_proposal in other_proposals:
        if other_proposal.status == "acceptee":
            continue
        if other_proposal.status != "refusee":
            create_notification(
                other_proposal.freelancer_id,
                "proposal_rejected",
                "Proposition refusee",
                f"Votre proposition pour l'offre '{offer.title}' n'a pas ete retenue.",
                "/home",
            )
        other_proposal.status = "refusee"
        other_proposal.updatedAt = now
        other_proposal.save()

    proposal.status = "acceptee"
    proposal.updatedAt = now
    proposal.save()

    offer.status = "closed"
    offer.updatedAt = now
    offer.save()

    conversation = Conversation.objects(offer_id=offer, proposal_id=proposal).first()
    if not conversation:
        conversation = Conversation(
            participants=[current_user, proposal.freelancer_id],
            offer_id=offer,
            proposal_id=proposal,
            lastMessage=LastMessage(
                sender_id=current_user,
                content="Votre proposition a ete acceptee. Nous pouvons demarrer.",
            ),
        ).save()

    create_notification(
        proposal.freelancer_id,
        "proposal_accepted",
        "Proposition acceptee",
        f"Votre proposition pour l'offre '{offer.title}' a ete acceptee par le client.",
        f"/messages/{conversation.id}",
    )

    return jsonify(
        offer=_serialize_offer(offer),
        proposal=_serialize_proposal(proposal),
        proposals=[_serialize_proposal(item) for item in Proposal.objects(offer_id=offer).order_by("-createdAt")],
        conversationId=str(conversation.id),
    ), 200


@offers_bp.post("/<offer_id>/proposals/<proposal_id>/reject")
@jwt_required()
def reject_proposal(offer_id: str, proposal_id: str):
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404
    if current_user.role != "client":
        return jsonify(message="Only clients can reject proposals"), 403

    offer = _get_offer_or_none(offer_id)
    proposal = _get_proposal_or_none(proposal_id)
    if not offer or not proposal or str(proposal.offer_id.id) != str(offer.id):
        return jsonify(message="Proposal not found"), 404
    if str(offer.client_id.id) != str(current_user.id):
        return jsonify(message="Offer not found"), 404
    if proposal.status == "acceptee":
        return jsonify(message="Accepted proposal cannot be rejected"), 400

    proposal.status = "refusee"
    proposal.updatedAt = datetime.utcnow()
    proposal.save()

    return jsonify(
        offer=_serialize_offer(offer),
        proposal=_serialize_proposal(proposal),
    ), 200
