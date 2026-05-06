from collections import Counter
from datetime import datetime, timedelta
from io import BytesIO
from pathlib import Path
import zipfile

from flask import Blueprint, jsonify, request, send_file, url_for
from flask_jwt_extended import get_jwt_identity, jwt_required, verify_jwt_in_request
from mongoengine.errors import ValidationError

from ..models import Conversation, Feedback, Product, Purchase, User

DEFAULT_PLATFORM_FEE_PERCENT = 12.0


products_bp = Blueprint("products", __name__, url_prefix="/products")


def _product_image(product_id: str) -> str:
    return f"https://picsum.photos/seed/product-{product_id}/640/480"


def _seller_avatar(seller_id: str) -> str:
    return f"https://i.pravatar.cc/150?u=freelancer-{seller_id}"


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


def _purchase_for_user(product: Product, user: User | None) -> Purchase | None:
    if not user or user.role != "client":
        return None
    return Purchase.objects(client_id=user, product_id=product).first()


def _purchase_filename(product: Product) -> str:
    raw_name = Path(product.fileUrl or "").name.strip() or f"{str(product.id)}.zip"
    return raw_name if raw_name.lower().endswith(".zip") else f"{raw_name}.zip"


def _serialize_purchase(purchase: Purchase | None) -> dict | None:
    if not purchase:
        return None

    return {
        "id": str(purchase.id),
        "productId": str(purchase.product_id.id) if purchase.product_id else None,
        "productTitle": purchase.product_id.title if purchase.product_id else "Produit",
        "amount": purchase.amount,
        "grossAmount": purchase.grossAmount or purchase.amount,
        "platformFeePercent": purchase.platformFeePercent or DEFAULT_PLATFORM_FEE_PERCENT,
        "platformFeeAmount": purchase.platformFeeAmount or 0,
        "sellerNetAmount": purchase.sellerNetAmount or purchase.amount,
        "status": purchase.status or "completed",
        "conversationId": str(purchase.conversation_id.id) if purchase.conversation_id else None,
        "downloadUrl": purchase.downloadUrl or "",
        "purchaseDate": purchase.purchaseDate.isoformat() if purchase.purchaseDate else None,
        "fileName": _purchase_filename(purchase.product_id) if purchase.product_id else "download.zip",
    }


def _find_approved_conversation_deal(client: User, product: Product) -> Conversation | None:
    return Conversation.objects(
        participants=client,
        product_id=product,
        dealStatus="approved",
    ).order_by("-updatedAt").first()


def _serialize_product(
    product: Product,
    current_user: User | None = None,
    user_purchase: Purchase | None = None,
    reviews_count: int = 0,
    purchases_count: int = 0,
) -> dict:
    freelancer = product.freelancer_id
    seller_id = str(freelancer.id) if freelancer else ""
    category_names = [category.name for category in product.category_ids if category]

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
        "isPurchased": bool(user_purchase),
        "purchaseId": str(user_purchase.id) if user_purchase else None,
        "userDownloadUrl": user_purchase.downloadUrl if user_purchase else "",
        "createdAt": product.createdAt.isoformat() if product.createdAt else None,
        "updatedAt": product.updatedAt.isoformat() if product.updatedAt else None,
    }


def _build_download_archive(product: Product, purchase: Purchase) -> BytesIO:
    archive = BytesIO()
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as zip_buffer:
        zip_buffer.writestr(
            "README.txt",
            "\n".join(
                [
                    f"Produit: {product.title}",
                    f"Version: {product.version}",
                    f"Licence: {product.license}",
                    f"Prix simule: {purchase.amount} TND",
                    f"Achat le: {purchase.purchaseDate.isoformat() if purchase.purchaseDate else ''}",
                    "",
                    product.description,
                ]
            ),
        )
        zip_buffer.writestr(
            "content/product-info.json",
            (
                "{\n"
                f'  "title": "{product.title}",\n'
                f'  "version": "{product.version}",\n'
                f'  "license": "{product.license}",\n'
                f'  "productId": "{product.id}"\n'
                "}\n"
            ),
        )
    archive.seek(0)
    return archive


@products_bp.get("")
def list_products():
    current_user = _get_optional_user()
    products = list(Product.objects.order_by("-createdAt"))
    reviews_by_product = Counter(
        str(feedback.product_id.id)
        for feedback in Feedback.objects(product_id__in=products).only("product_id")
        if feedback.product_id
    )
    purchases_by_product = Counter(
        str(purchase.product_id.id)
        for purchase in Purchase.objects(product_id__in=products).only("product_id")
        if purchase.product_id
    )
    user_purchases_by_product_id = {}
    if current_user and current_user.role == "client":
        user_purchases_by_product_id = {
            str(purchase.product_id.id): purchase
            for purchase in Purchase.objects(client_id=current_user, product_id__in=products)
            if purchase.product_id
        }

    serialized_products = [
        _serialize_product(
            product,
            current_user=current_user,
            user_purchase=user_purchases_by_product_id.get(str(product.id)),
            reviews_count=reviews_by_product.get(str(product.id), 0),
            purchases_count=purchases_by_product.get(str(product.id), 0),
        )
        for product in products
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


@products_bp.get("/purchases")
@jwt_required()
def list_my_purchases():
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404
    if current_user.role != "client":
        return jsonify(message="Only clients can access purchases"), 403

    purchases = Purchase.objects(client_id=current_user).order_by("-purchaseDate")
    return jsonify(purchases=[_serialize_purchase(item) for item in purchases]), 200


@products_bp.post("/<product_id>/purchase")
@jwt_required()
def purchase_product(product_id: str):
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404
    if current_user.role != "client":
        return jsonify(message="Only clients can purchase products"), 403

    try:
        product = Product.objects(id=product_id).first()
    except ValidationError:
        product = None

    if not product:
        return jsonify(message="Product not found"), 404
    if product.status != "approved":
        return jsonify(message="This product is not available for purchase"), 400

    approved_deal = _find_approved_conversation_deal(current_user, product)
    gross_amount = round(float(approved_deal.dealAmount), 2) if approved_deal else round(float(product.price), 2)
    platform_fee_percent = (
        round(float(approved_deal.platformFeePercent or DEFAULT_PLATFORM_FEE_PERCENT), 2)
        if approved_deal else DEFAULT_PLATFORM_FEE_PERCENT
    )
    platform_fee_amount = round(gross_amount * platform_fee_percent / 100, 2)
    seller_net_amount = round(gross_amount - platform_fee_amount, 2)

    purchase = Purchase.objects(client_id=current_user, product_id=product).first()
    if not purchase:
        purchase = Purchase(
            client_id=current_user,
            seller_id=product.freelancer_id,
            product_id=product,
            conversation_id=approved_deal,
            amount=gross_amount,
            grossAmount=gross_amount,
            platformFeePercent=platform_fee_percent,
            platformFeeAmount=platform_fee_amount,
            sellerNetAmount=seller_net_amount,
            status="completed",
        ).save()

    purchase.downloadUrl = url_for("products.download_purchase", purchase_id=str(purchase.id), _external=True)
    purchase.seller_id = product.freelancer_id
    purchase.conversation_id = approved_deal
    purchase.amount = gross_amount
    purchase.grossAmount = gross_amount
    purchase.platformFeePercent = platform_fee_percent
    purchase.platformFeeAmount = platform_fee_amount
    purchase.sellerNetAmount = seller_net_amount
    purchase.status = "completed"
    purchase.save()

    return jsonify(
        purchase=_serialize_purchase(purchase),
        product=_serialize_product(product),
    ), 201


@products_bp.get("/purchases/<purchase_id>/download")
@jwt_required()
def download_purchase(purchase_id: str):
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404

    try:
        purchase = Purchase.objects(id=purchase_id).first()
    except ValidationError:
        purchase = None

    if not purchase:
        return jsonify(message="Purchase not found"), 404

    if str(purchase.client_id.id) != str(current_user.id) and current_user.role != "admin":
        return jsonify(message="Purchase not found"), 404

    product = purchase.product_id
    if not product:
        return jsonify(message="Product not found"), 404

    archive = _build_download_archive(product, purchase)
    return send_file(
        archive,
        mimetype="application/zip",
        as_attachment=True,
        download_name=_purchase_filename(product),
        max_age=0,
    )


@products_bp.get("/<product_id>")
def get_product_detail(product_id: str):
    try:
        product = Product.objects(id=product_id).first()
    except ValidationError:
        product = None

    if not product:
        return jsonify(message="Product not found"), 404

    return jsonify(project=_serialize_product(product)), 200
