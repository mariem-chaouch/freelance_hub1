from collections import Counter

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from mongoengine.errors import ValidationError

from ..models import Category, Conversation, FreelancerProfile, Gig, Offer, Product, Purchase, Report, User


admin_bp = Blueprint("admin", __name__, url_prefix="/admin")


def _get_current_admin() -> User | None:
    current_user_id = get_jwt_identity()
    if not current_user_id:
        return None
    return User.objects(id=current_user_id, role="admin").first()


def _require_admin() -> User:
    admin = _get_current_admin()
    if not admin:
        raise PermissionError("Admin access required")
    return admin


def _serialize_category(category: Category) -> dict:
    gigs_count = Gig.objects(category_ids=category).count()
    products_count = Product.objects(category_ids=category).count()
    return {
        "id": str(category.id),
        "name": category.name,
        "description": category.description or "",
        "gigsCount": gigs_count,
        "productsCount": products_count,
        "usageCount": gigs_count + products_count,
    }


def _serialize_freelancer(user: User, profile: FreelancerProfile | None) -> dict:
    gigs_count = Gig.objects(freelancer_id=user).count()
    products_count = Product.objects(freelancer_id=user).count()
    return {
        "id": str(user.id),
        "fullName": user.full_name,
        "email": user.email,
        "accountStatus": user.status,
        "validationStatus": profile.validationStatus if profile else "draft",
        "skills": profile.skills if profile else [],
        "bio": profile.bio if profile else "",
        "gigsCount": gigs_count,
        "productsCount": products_count,
        "createdAt": user.createdAt.isoformat() if user.createdAt else None,
        "updatedAt": user.updatedAt.isoformat() if user.updatedAt else None,
    }


def _serialize_client(user: User) -> dict:
    offers_count = Offer.objects(client_id=user).count()
    purchases_count = Purchase.objects(client_id=user).count()
    conversations_count = Conversation.objects(participants=user).count()
    return {
        "id": str(user.id),
        "fullName": user.full_name,
        "email": user.email,
        "accountStatus": user.status,
        "offersCount": offers_count,
        "purchasesCount": purchases_count,
        "conversationsCount": conversations_count,
        "createdAt": user.createdAt.isoformat() if user.createdAt else None,
        "updatedAt": user.updatedAt.isoformat() if user.updatedAt else None,
    }


def _serialize_gig(gig: Gig) -> dict:
    freelancer = gig.freelancer_id
    categories = [category.name for category in gig.category_ids if category]
    return {
        "id": str(gig.id),
        "title": gig.title,
        "description": gig.description,
        "price": gig.price,
        "status": gig.status,
        "tags": gig.tags or [],
        "categories": categories,
        "freelancerId": str(freelancer.id) if freelancer else None,
        "freelancerName": freelancer.full_name if freelancer else "Freelancer inconnu",
        "createdAt": gig.createdAt.isoformat() if gig.createdAt else None,
        "updatedAt": gig.updatedAt.isoformat() if gig.updatedAt else None,
    }


def _serialize_product(product: Product) -> dict:
    freelancer = product.freelancer_id
    categories = [category.name for category in product.category_ids if category]
    return {
        "id": str(product.id),
        "title": product.title,
        "description": product.description,
        "price": product.price,
        "version": product.version,
        "license": product.license,
        "status": product.status,
        "tags": product.tags or [],
        "categories": categories,
        "freelancerId": str(freelancer.id) if freelancer else None,
        "freelancerName": freelancer.full_name if freelancer else "Freelancer inconnu",
        "createdAt": product.createdAt.isoformat() if product.createdAt else None,
        "updatedAt": product.updatedAt.isoformat() if product.updatedAt else None,
    }


def _serialize_report(report: Report) -> dict:
    return {
        "id": str(report.id),
        "targetType": report.target_type,
        "targetId": report.target_id,
        "targetLabel": report.target_label,
        "reason": report.reason,
        "status": report.status,
        "reviewNote": report.review_note or "",
        "reporterName": report.reporter_id.full_name if report.reporter_id else "Utilisateur",
        "reviewedBy": report.reviewed_by.full_name if report.reviewed_by else "",
        "createdAt": report.createdAt.isoformat() if report.createdAt else None,
        "updatedAt": report.updatedAt.isoformat() if report.updatedAt else None,
    }


def _serialize_deal(conversation: Conversation) -> dict:
    participants = [participant for participant in conversation.participants if participant]
    client = next((participant for participant in participants if participant.role == "client"), None)
    freelancer = next((participant for participant in participants if participant.role == "freelancer"), None)
    product = conversation.product_id

    return {
        "id": str(conversation.id),
        "status": conversation.dealStatus or "none",
        "title": conversation.dealTitle or (product.title if product else "Accord commercial"),
        "amount": float(conversation.dealAmount or 0),
        "platformFeePercent": float(conversation.platformFeePercent or 0),
        "platformFeeAmount": float(conversation.platformFeeAmount or 0),
        "sellerNetAmount": float(conversation.sellerNetAmount or 0),
        "moderationStatus": conversation.moderationStatus or "clear",
        "complianceFlags": conversation.complianceFlags or [],
        "adminReviewNote": conversation.adminReviewNote or "",
        "productId": str(product.id) if product else None,
        "productTitle": product.title if product else "",
        "clientId": str(client.id) if client else None,
        "clientName": client.full_name if client else "Client",
        "freelancerId": str(freelancer.id) if freelancer else None,
        "freelancerName": freelancer.full_name if freelancer else "Freelancer",
        "updatedAt": conversation.updatedAt.isoformat() if conversation.updatedAt else None,
        "createdAt": conversation.createdAt.isoformat() if conversation.createdAt else None,
    }


def _build_tags() -> list[dict]:
    tags_counter: Counter[str] = Counter()

    for gig in Gig.objects.only("tags"):
        for tag in gig.tags or []:
            normalized = tag.strip()
            if normalized:
                tags_counter[normalized] += 1

    for product in Product.objects.only("tags"):
        for tag in product.tags or []:
            normalized = tag.strip()
            if normalized:
                tags_counter[normalized] += 1

    return [
        {"name": name, "usageCount": count}
        for name, count in sorted(tags_counter.items(), key=lambda item: (-item[1], item[0].lower()))
    ]


@admin_bp.errorhandler(PermissionError)
def handle_permission_error(error: PermissionError):
    return jsonify(message=str(error)), 403


@admin_bp.get("/dashboard")
@jwt_required()
def get_dashboard():
    _require_admin()

    freelancers = User.objects(role="freelancer").order_by("-updatedAt")
    clients = User.objects(role="client").order_by("-updatedAt")
    profiles_by_user_id = {
        str(profile.user_id.id): profile for profile in FreelancerProfile.objects if profile.user_id
    }
    freelancer_items = [
        _serialize_freelancer(user, profiles_by_user_id.get(str(user.id)))
        for user in freelancers
    ]
    client_items = [_serialize_client(user) for user in clients]

    gig_items = [_serialize_gig(gig) for gig in Gig.objects.order_by("-updatedAt")]
    product_items = [_serialize_product(product) for product in Product.objects.order_by("-updatedAt")]
    category_items = [_serialize_category(category) for category in Category.objects.order_by("name")]
    report_items = [_serialize_report(report) for report in Report.objects.order_by("-updatedAt")]
    deal_items = [
        _serialize_deal(conversation)
        for conversation in Conversation.objects(dealStatus__in=["pending_admin_review", "approved", "rejected"]).order_by("-updatedAt")
    ]
    purchase_items = list(Purchase.objects.order_by("-purchaseDate"))

    stats = {
        "totalFreelancers": len(freelancer_items),
        "totalClients": User.objects(role="client").count(),
        "totalServices": len(gig_items),
        "totalProducts": len(product_items),
        "pendingFreelancers": sum(
            1 for item in freelancer_items if item["validationStatus"] in {"draft", "pending"}
        ),
        "pendingGigs": sum(1 for item in gig_items if item["status"] == "pending"),
        "pendingProducts": sum(1 for item in product_items if item["status"] == "pending"),
        "openReports": sum(1 for item in report_items if item["status"] in {"open", "reviewing"}),
        "categories": len(category_items),
        "tags": len(_build_tags()),
        "pendingDeals": sum(1 for item in deal_items if item["status"] == "pending_admin_review"),
        "approvedDeals": sum(1 for item in deal_items if item["status"] == "approved"),
        "platformRevenue": round(sum(float(item.platformFeeAmount or 0) for item in purchase_items), 2),
    }

    return jsonify(
        stats=stats,
        freelancers=freelancer_items,
        clients=client_items,
        gigs=gig_items,
        products=product_items,
        categories=category_items,
        tags=_build_tags(),
        reports=report_items,
        deals=deal_items,
    ), 200


@admin_bp.patch("/freelancers/<user_id>/validation")
@jwt_required()
def update_freelancer_validation(user_id: str):
    _require_admin()
    data = request.get_json() or {}
    validation_status = (data.get("validationStatus") or "").strip().lower()
    account_status = (data.get("accountStatus") or "").strip().lower()

    if validation_status not in {"draft", "pending", "approved", "rejected"}:
        return jsonify(message="Invalid validationStatus"), 400
    if account_status and account_status not in {"active", "pending", "blocked"}:
        return jsonify(message="Invalid accountStatus"), 400

    try:
        freelancer = User.objects(id=user_id, role="freelancer").first()
    except ValidationError:
        freelancer = None

    if not freelancer:
        return jsonify(message="Freelancer not found"), 404

    profile = FreelancerProfile.objects(user_id=freelancer).first()
    if not profile:
        profile = FreelancerProfile(user_id=freelancer)

    profile.validationStatus = validation_status
    profile.save()

    freelancer.status = account_status or ("active" if validation_status == "approved" else "pending")
    freelancer.save()

    return jsonify(freelancer=_serialize_freelancer(freelancer, profile)), 200


@admin_bp.patch("/gigs/<gig_id>/status")
@jwt_required()
def update_gig_status(gig_id: str):
    _require_admin()
    data = request.get_json() or {}
    status = (data.get("status") or "").strip().lower()

    if status not in {"pending", "approved", "rejected"}:
        return jsonify(message="Invalid status"), 400

    try:
        gig = Gig.objects(id=gig_id).first()
    except ValidationError:
        gig = None

    if not gig:
        return jsonify(message="Gig not found"), 404

    gig.status = status
    gig.save()
    return jsonify(gig=_serialize_gig(gig)), 200


@admin_bp.patch("/products/<product_id>/status")
@jwt_required()
def update_product_status(product_id: str):
    _require_admin()
    data = request.get_json() or {}
    status = (data.get("status") or "").strip().lower()

    if status not in {"pending", "approved", "rejected"}:
        return jsonify(message="Invalid status"), 400

    try:
        product = Product.objects(id=product_id).first()
    except ValidationError:
        product = None

    if not product:
        return jsonify(message="Product not found"), 404

    product.status = status
    product.save()
    return jsonify(product=_serialize_product(product)), 200


@admin_bp.post("/categories")
@jwt_required()
def create_category():
    _require_admin()
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    description = (data.get("description") or "").strip()

    if not name:
        return jsonify(message="Category name is required"), 400
    if Category.objects(name__iexact=name).first():
        return jsonify(message="Category already exists"), 409

    category = Category(name=name, description=description).save()
    return jsonify(category=_serialize_category(category)), 201


@admin_bp.patch("/categories/<category_id>")
@jwt_required()
def update_category(category_id: str):
    _require_admin()
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    description = (data.get("description") or "").strip()

    try:
        category = Category.objects(id=category_id).first()
    except ValidationError:
        category = None

    if not category:
        return jsonify(message="Category not found"), 404
    if not name:
        return jsonify(message="Category name is required"), 400

    duplicate = Category.objects(name__iexact=name).first()
    if duplicate and str(duplicate.id) != str(category.id):
        return jsonify(message="Category already exists"), 409

    category.name = name
    category.description = description
    category.save()
    return jsonify(category=_serialize_category(category)), 200


@admin_bp.delete("/categories/<category_id>")
@jwt_required()
def delete_category(category_id: str):
    _require_admin()

    try:
        category = Category.objects(id=category_id).first()
    except ValidationError:
        category = None

    if not category:
        return jsonify(message="Category not found"), 404

    if Gig.objects(category_ids=category).count() or Product.objects(category_ids=category).count():
        return jsonify(message="Category is still used by gigs or products"), 409

    category.delete()
    return jsonify(message="Category deleted"), 200


@admin_bp.patch("/tags/rename")
@jwt_required()
def rename_tag():
    _require_admin()
    data = request.get_json() or {}
    source = (data.get("source") or "").strip()
    target = (data.get("target") or "").strip()

    if not source or not target:
        return jsonify(message="source and target are required"), 400

    source_lower = source.lower()
    updated = 0

    for gig in Gig.objects(tags__iexact=source):
        gig.tags = [target if tag.strip().lower() == source_lower else tag for tag in gig.tags or []]
        gig.save()
        updated += 1

    for product in Product.objects(tags__iexact=source):
        product.tags = [target if tag.strip().lower() == source_lower else tag for tag in product.tags or []]
        product.save()
        updated += 1

    return jsonify(updated=updated, tags=_build_tags()), 200


@admin_bp.delete("/tags/<tag_name>")
@jwt_required()
def delete_tag(tag_name: str):
    _require_admin()
    tag_name = (tag_name or "").strip()
    if not tag_name:
        return jsonify(message="Tag name is required"), 400

    target = tag_name.lower()
    updated = 0

    for gig in Gig.objects(tags__iexact=tag_name):
        gig.tags = [tag for tag in (gig.tags or []) if tag.strip().lower() != target]
        gig.save()
        updated += 1

    for product in Product.objects(tags__iexact=tag_name):
        product.tags = [tag for tag in (product.tags or []) if tag.strip().lower() != target]
        product.save()
        updated += 1

    return jsonify(updated=updated, tags=_build_tags()), 200


@admin_bp.post("/reports")
@jwt_required()
def create_report():
    current_user_id = get_jwt_identity()
    current_user = User.objects(id=current_user_id).first() if current_user_id else None
    data = request.get_json() or {}
    target_type = (data.get("targetType") or "").strip().lower()
    target_id = (data.get("targetId") or "").strip()
    target_label = (data.get("targetLabel") or "").strip()
    reason = (data.get("reason") or "").strip()

    if target_type not in {"freelancer", "gig", "product"}:
        return jsonify(message="Invalid targetType"), 400
    if not target_id or not target_label or not reason:
        return jsonify(message="Missing required fields"), 400

    report = Report(
        reporter_id=current_user,
        target_type=target_type,
        target_id=target_id,
        target_label=target_label,
        reason=reason,
    ).save()
    return jsonify(report=_serialize_report(report)), 201


@admin_bp.patch("/reports/<report_id>/status")
@jwt_required()
def update_report_status(report_id: str):
    admin = _require_admin()
    data = request.get_json() or {}
    status = (data.get("status") or "").strip().lower()
    review_note = (data.get("reviewNote") or "").strip()

    if status not in {"open", "reviewing", "resolved", "dismissed"}:
        return jsonify(message="Invalid status"), 400

    try:
        report = Report.objects(id=report_id).first()
    except ValidationError:
        report = None

    if not report:
        return jsonify(message="Report not found"), 404

    report.status = status
    report.review_note = review_note
    report.reviewed_by = admin
    report.save()
    return jsonify(report=_serialize_report(report)), 200


@admin_bp.patch("/deals/<conversation_id>/status")
@jwt_required()
def update_deal_status(conversation_id: str):
    admin = _require_admin()
    data = request.get_json() or {}
    status = (data.get("status") or "").strip().lower()
    review_note = (data.get("reviewNote") or "").strip()

    if status not in {"pending_admin_review", "approved", "rejected"}:
        return jsonify(message="Invalid status"), 400

    try:
        conversation = Conversation.objects(id=conversation_id).first()
    except ValidationError:
        conversation = None

    if not conversation:
        return jsonify(message="Deal not found"), 404
    if conversation.dealStatus == "none":
        return jsonify(message="No deal is attached to this conversation"), 400

    conversation.dealStatus = status
    conversation.adminReviewNote = review_note or (
        "Accord valide et pret pour un achat trace par la plateforme."
        if status == "approved"
        else "Accord rejete par l administration."
    )
    if status == "approved" and conversation.moderationStatus != "blocked":
        conversation.moderationStatus = "clear"
    elif status == "rejected" and conversation.moderationStatus != "blocked":
        conversation.moderationStatus = "under_review"
    conversation.save()

    return jsonify(
        deal=_serialize_deal(conversation),
        reviewedBy=admin.full_name,
    ), 200
