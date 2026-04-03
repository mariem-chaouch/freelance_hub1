from datetime import datetime, timedelta

from flask import Blueprint, jsonify
from mongoengine.errors import ValidationError

from ..models import Feedback, Product, Purchase


products_bp = Blueprint("products", __name__, url_prefix="/products")


def _product_image(product_id: str) -> str:
    return f"https://picsum.photos/seed/product-{product_id}/640/480"


def _seller_avatar(seller_id: str) -> str:
    return f"https://i.pravatar.cc/150?u=freelancer-{seller_id}"


def _serialize_product(product: Product) -> dict:
    freelancer = product.freelancer_id
    seller_id = str(freelancer.id) if freelancer else ""
    category_names = [category.name for category in product.category_ids if category]
    reviews_count = Feedback.objects(product_id=product).count()
    purchases_count = Purchase.objects(product_id=product).count()

    return {
        "id": str(product.id),
        "title": product.title,
        "description": product.description,
        "version": product.version,
        "license": product.license,
        "price": product.price,
        "category": category_names[0] if category_names else "Autres",
        "categories": category_names,
        "tags": product.tags or [],
        "rating": 5 if reviews_count else 0,
        "reviewsCount": reviews_count,
        "purchasesCount": purchases_count,
        "sellerId": seller_id,
        "sellerName": freelancer.full_name if freelancer else "Freelancer inconnu",
        "sellerAvatar": _seller_avatar(seller_id or str(product.id)),
        "image": _product_image(str(product.id)),
        "isNew": bool(
            product.createdAt and product.createdAt >= datetime.utcnow() - timedelta(days=14)
        ),
        "isPopular": False,
        "status": product.status,
        "downloadUrl": product.fileUrl,
        "createdAt": product.createdAt.isoformat() if product.createdAt else None,
        "updatedAt": product.updatedAt.isoformat() if product.updatedAt else None,
    }


@products_bp.get("")
def list_products():
    serialized_products = [
        _serialize_product(product)
        for product in Product.objects.order_by("-createdAt")
    ]

    popular_ids = {
        product["id"]
        for product in sorted(
            serialized_products,
            key=lambda item: (
                item["reviewsCount"],
                item["purchasesCount"],
                item["createdAt"] or "",
            ),
            reverse=True,
        )[:3]
        if product["reviewsCount"] or product["purchasesCount"]
    }

    for product in serialized_products:
        product["isPopular"] = product["id"] in popular_ids

    return jsonify(products=serialized_products), 200


@products_bp.get("/<product_id>")
def get_product_detail(product_id: str):
    try:
        product = Product.objects(id=product_id).first()
    except ValidationError:
        product = None

    if not product:
        return jsonify(message="Product not found"), 404

    return jsonify(project=_serialize_product(product)), 200
