from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from mongoengine.errors import NotUniqueError, ValidationError

from ..models import Conversation, Offer, Purchase, User


clients_bp = Blueprint("clients", __name__, url_prefix="/clients")


def _serialize_client_profile(user: User) -> dict:
    offers = Offer.objects(client_id=user).order_by("-createdAt")
    purchases = Purchase.objects(client_id=user).order_by("-purchaseDate")
    conversations_count = Conversation.objects(participants=user).count()

    return {
        "id": str(user.id),
        "nom": user.nom,
        "prenom": user.prenom,
        "full_name": user.full_name,
        "email": user.email,
        "avatarUrl": user.avatarUrl or "",
        "role": user.role,
        "status": user.status,
        "createdAt": user.createdAt.isoformat() if user.createdAt else None,
        "updatedAt": user.updatedAt.isoformat() if user.updatedAt else None,
        "stats": {
            "offers": offers.count(),
            "purchases": purchases.count(),
            "conversations": conversations_count,
        },
        "recentOffers": [_serialize_offer(item) for item in offers[:5]],
        "recentPurchases": [_serialize_purchase(item) for item in purchases[:5]],
    }


def _serialize_offer(offer: Offer) -> dict:
    return {
        "id": str(offer.id),
        "title": offer.title,
        "budget": offer.budget,
        "status": offer.status,
        "deadline": offer.deadline.isoformat() if offer.deadline else None,
        "createdAt": offer.createdAt.isoformat() if offer.createdAt else None,
    }


def _serialize_purchase(purchase: Purchase) -> dict:
    return {
        "id": str(purchase.id),
        "productTitle": purchase.product_id.title if purchase.product_id else None,
        "amount": purchase.amount,
        "purchaseDate": purchase.purchaseDate.isoformat() if purchase.purchaseDate else None,
    }


@clients_bp.get("/me")
@jwt_required()
def get_my_client_profile():
    user_id = get_jwt_identity()
    user = User.objects(id=user_id, role="client").first()

    if not user:
        return jsonify(message="Client not found"), 404

    return jsonify(client=_serialize_client_profile(user)), 200


@clients_bp.patch("/me")
@jwt_required()
def update_my_client_profile():
    user_id = get_jwt_identity()
    user = User.objects(id=user_id, role="client").first()

    if not user:
        return jsonify(message="Client not found"), 404

    data = request.get_json(silent=True) or {}
    nom = (data.get("nom") or "").strip()
    prenom = (data.get("prenom") or "").strip()
    email = (data.get("email") or "").strip().lower()

    if not nom or not prenom or not email:
        return jsonify(message="Le nom, le prenom et l email sont obligatoires."), 400

    user.nom = nom
    user.prenom = prenom
    user.email = email

    try:
        user.save()
    except NotUniqueError:
        return jsonify(message="Cette adresse email est deja utilisee."), 409
    except ValidationError:
        return jsonify(message="Les informations fournies sont invalides."), 400

    return jsonify(
        message="Profil mis a jour.",
        user={
            "id": str(user.id),
            "nom": user.nom,
            "prenom": user.prenom,
            "full_name": user.full_name,
            "email": user.email,
            "avatarUrl": user.avatarUrl or "",
            "role": user.role,
            "status": user.status,
            "createdAt": user.createdAt.isoformat() if user.createdAt else None,
            "updatedAt": user.updatedAt.isoformat() if user.updatedAt else None,
        },
        client=_serialize_client_profile(user),
    ), 200


@clients_bp.get("/me/offers/<offer_id>")
@jwt_required()
def get_my_offer_detail(offer_id: str):
    user_id = get_jwt_identity()
    user = User.objects(id=user_id, role="client").first()

    if not user:
        return jsonify(message="Client not found"), 404

    try:
        offer = Offer.objects(id=offer_id, client_id=user).first()
    except ValidationError:
        offer = None

    if not offer:
        return jsonify(message="Offer not found"), 404

    return jsonify(
        project={
            "id": str(offer.id),
            "title": offer.title,
            "description": offer.description,
            "budget": offer.budget,
            "status": offer.status,
            "deadline": offer.deadline.isoformat() if offer.deadline else None,
            "createdAt": offer.createdAt.isoformat() if offer.createdAt else None,
            "updatedAt": offer.updatedAt.isoformat() if offer.updatedAt else None,
            "clientName": user.full_name,
            "ownerId": str(user.id),
            "ownerRole": user.role,
        }
    ), 200
