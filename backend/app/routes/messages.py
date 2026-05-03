import os
import re
import uuid
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

from mongoengine.errors import ValidationError
from flask import Blueprint, current_app, jsonify, request, send_from_directory, url_for
from flask_jwt_extended import get_jwt_identity, jwt_required
from werkzeug.utils import secure_filename

from ..models import Conversation, LastMessage, Message, Product, User


messages_bp = Blueprint("messages", __name__, url_prefix="/messages")
DEFAULT_PLATFORM_FEE_PERCENT = 12.0
OFF_PLATFORM_PATTERNS = [
    (r"(?:https?://|www\.)", "external_link"),
    (r"\b(?:whatsapp|telegram|signal|discord|snapchat|instagram|facebook)\b", "off_platform_app"),
    (r"\b[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}\b", "email_address"),
    (r"(?:\+?\d[\d\s().-]{7,}\d)", "phone_number"),
]
ILLEGAL_PATTERNS = [
    (r"\b(?:fraud|scam|arnaque|escroquerie|hack|piratage|drugs?|drogue|weapon|arme|money laundering|blanchiment)\b", "illegal_activity"),
]


def _serialize_datetime(value) -> str | None:
    if not value:
        return None

    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")

    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def _build_attachment_url(filename: str | None) -> str | None:
    if not filename:
        return None
    return url_for("messages.get_uploaded_message_file", filename=filename, _external=True)


def _serialize_user(user: User) -> dict:
    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "nom": user.nom,
        "prenom": user.prenom,
        "role": user.role,
    }


def _serialize_last_message(last_message: LastMessage | None) -> dict | None:
    if not last_message:
        return None

    return {
        "senderId": str(last_message.sender_id.id) if last_message.sender_id else None,
        "content": last_message.content,
        "sentAt": _serialize_datetime(last_message.sentAt),
    }


def _serialize_conversation(
    conversation: Conversation,
    current_user: User,
    unread_count: int = 0,
) -> dict:
    participants = [_serialize_user(user) for user in conversation.participants]
    other_participants = [
        participant for participant in conversation.participants if str(participant.id) != str(current_user.id)
    ]
    counterpart = other_participants[0] if other_participants else current_user

    return {
        "id": str(conversation.id),
        "participants": participants,
        "counterpart": _serialize_user(counterpart),
        "lastMessage": _serialize_last_message(conversation.lastMessage),
        "offerId": str(conversation.offer_id.id) if conversation.offer_id else None,
        "proposalId": str(conversation.proposal_id.id) if conversation.proposal_id else None,
        "gigId": str(conversation.gig_id.id) if conversation.gig_id else None,
        "productId": str(conversation.product_id.id) if conversation.product_id else None,
        "moderationStatus": conversation.moderationStatus or "clear",
        "complianceFlags": conversation.complianceFlags or [],
        "adminReviewNote": conversation.adminReviewNote or "",
        "commercialDeal": {
            "status": conversation.dealStatus or "none",
            "title": conversation.dealTitle or "",
            "amount": float(conversation.dealAmount or 0),
            "platformFeePercent": float(conversation.platformFeePercent or DEFAULT_PLATFORM_FEE_PERCENT),
            "platformFeeAmount": float(conversation.platformFeeAmount or 0),
            "sellerNetAmount": float(conversation.sellerNetAmount or 0),
            "productId": str(conversation.product_id.id) if conversation.product_id else None,
        },
        "unreadCount": unread_count,
        "createdAt": _serialize_datetime(conversation.createdAt),
        "updatedAt": _serialize_datetime(conversation.updatedAt),
    }


def _serialize_message(message: Message, current_user: User | None = None) -> dict:
    is_mine = str(message.sender_id.id) == str(current_user.id) if current_user else None
    status = "read" if message.isRead else "sent"
    if is_mine is False:
        status = "received"

    return {
        "id": str(message.id),
        "conversationId": str(message.conversation_id.id),
        "senderId": str(message.sender_id.id),
        "sender": _serialize_user(message.sender_id),
        "content": message.content,
        "type": message.type,
        "isRead": message.isRead,
        "isMine": is_mine,
        "status": status,
        "sentAt": _serialize_datetime(message.sentAt),
        "createdAt": _serialize_datetime(message.createdAt),
        "updatedAt": _serialize_datetime(message.updatedAt),
        "attachmentName": message.attachmentName,
        "attachmentUrl": message.attachmentUrl,
        "mimeType": message.mimeType,
        "fileSize": message.fileSize,
        "moderationStatus": message.moderationStatus or "clear",
        "riskLevel": message.riskLevel or "low",
        "complianceFlags": message.complianceFlags or [],
        "moderationReason": message.moderationReason or "",
    }


def _get_current_user() -> User | None:
    user_id = get_jwt_identity()
    if not user_id:
        return None
    return User.objects(id=user_id).first()


def _get_conversation_for_user(conversation_id: str, user: User) -> Conversation | None:
    conversation = Conversation.objects(id=conversation_id).first()
    if not conversation:
        return None

    participant_ids = {str(participant.id) for participant in conversation.participants}
    if str(user.id) not in participant_ids:
        return None

    return conversation


def _mark_conversation_messages_as_read(conversation: Conversation, current_user: User) -> None:
    Message.objects(
        conversation_id=conversation,
        isRead=False,
        sender_id__ne=current_user,
    ).update(set__isRead=True)


def _save_uploaded_file(uploaded_file) -> tuple[str, str]:
    original_name = secure_filename(uploaded_file.filename or "attachment")
    extension = Path(original_name).suffix
    generated_name = f"{uuid.uuid4().hex}{extension}"
    upload_dir = Path(current_app.config["MESSAGE_UPLOAD_FOLDER"])
    upload_dir.mkdir(parents=True, exist_ok=True)
    target_path = upload_dir / generated_name
    uploaded_file.save(target_path)
    return original_name, generated_name


def _normalize_flags(flags: list[str]) -> list[str]:
    return sorted({flag for flag in flags if flag})


def _compute_fee_breakdown(amount: float, percent: float = DEFAULT_PLATFORM_FEE_PERCENT) -> tuple[float, float, float]:
    gross_amount = round(max(float(amount or 0), 0), 2)
    fee_percent = round(max(float(percent or 0), 0), 2)
    platform_fee_amount = round(gross_amount * fee_percent / 100, 2)
    seller_net_amount = round(gross_amount - platform_fee_amount, 2)
    return gross_amount, fee_percent, seller_net_amount


def _moderate_message_content(content: str, file_name: str | None = None) -> dict:
    haystack = " ".join(filter(None, [content or "", file_name or ""])).lower()
    flags: list[str] = []

    for pattern, flag in OFF_PLATFORM_PATTERNS:
        if re.search(pattern, haystack, flags=re.IGNORECASE):
            flags.append(flag)

    for pattern, flag in ILLEGAL_PATTERNS:
        if re.search(pattern, haystack, flags=re.IGNORECASE):
            flags.append(flag)

    unique_flags = _normalize_flags(flags)
    if "illegal_activity" in unique_flags:
        return {
            "blocked": True,
            "moderation_status": "blocked",
            "risk_level": "high",
            "flags": unique_flags,
            "reason": "Message bloque pour contenu potentiellement illegal.",
        }

    if unique_flags:
        return {
            "blocked": False,
            "moderation_status": "flagged",
            "risk_level": "medium",
            "flags": unique_flags,
            "reason": "Message signale pour controle de conformite.",
        }

    return {
        "blocked": False,
        "moderation_status": "clear",
        "risk_level": "low",
        "flags": [],
        "reason": "",
    }


def _apply_conversation_moderation(conversation: Conversation, moderation_result: dict) -> None:
    existing_flags = set(conversation.complianceFlags or [])
    existing_flags.update(moderation_result.get("flags") or [])
    conversation.complianceFlags = sorted(existing_flags)
    conversation.lastModeratedAt = datetime.utcnow()

    if moderation_result.get("blocked"):
        conversation.moderationStatus = "blocked"
        conversation.adminReviewNote = moderation_result.get("reason") or conversation.adminReviewNote
    elif moderation_result.get("flags"):
        if conversation.moderationStatus != "blocked":
            conversation.moderationStatus = "under_review"
        if not conversation.adminReviewNote:
            conversation.adminReviewNote = "Conversation signee pour verification de conformite."

    conversation.save()


@messages_bp.get("/uploads/<path:filename>")
def get_uploaded_message_file(filename: str):
    return send_from_directory(current_app.config["MESSAGE_UPLOAD_FOLDER"], filename, as_attachment=False)


@messages_bp.get("/conversations")
@jwt_required()
def list_conversations():
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404

    conversations = list(Conversation.objects(participants=current_user))
    unread_by_conversation_id = Counter(
        str(message.conversation_id.id)
        for message in Message.objects(
            conversation_id__in=conversations,
            isRead=False,
            sender_id__ne=current_user,
        ).only("conversation_id")
        if message.conversation_id
    )
    conversations.sort(
        key=lambda item: (
            item.lastMessage.sentAt
            if item.lastMessage and item.lastMessage.sentAt
            else item.updatedAt or item.createdAt
        ),
        reverse=True,
    )
    return jsonify(
        conversations=[
            _serialize_conversation(
                item,
                current_user,
                unread_by_conversation_id.get(str(item.id), 0),
            )
            for item in conversations
        ]
    ), 200


@messages_bp.post("/conversations")
@jwt_required()
def create_conversation():
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404

    data = request.get_json() or {}
    participant_id = (data.get("participantId") or "").strip()
    product_id = (data.get("productId") or "").strip()
    if not participant_id:
        return jsonify(message="participantId is required"), 400

    try:
        other_user = User.objects(id=participant_id).first()
    except ValidationError:
        other_user = None

    if not other_user:
        return jsonify(message="Participant not found"), 404
    if str(other_user.id) == str(current_user.id):
        return jsonify(message="Cannot create a conversation with yourself"), 400

    existing = None
    for conversation in Conversation.objects(participants__all=[current_user, other_user]):
        participant_ids = {str(participant.id) for participant in conversation.participants}
        if participant_ids == {str(current_user.id), str(other_user.id)}:
            existing = conversation
            break

    if existing:
        if product_id and not existing.product_id:
            try:
                product = Product.objects(id=product_id).first()
            except ValidationError:
                product = None
            if product and str(product.freelancer_id.id) == str(other_user.id):
                existing.product_id = product
                existing.save()
        return jsonify(conversation=_serialize_conversation(existing, current_user)), 200

    linked_product = None
    if product_id:
        try:
            linked_product = Product.objects(id=product_id, freelancer_id=other_user).first()
        except ValidationError:
            linked_product = None

    conversation = Conversation(
        participants=[current_user, other_user],
        product_id=linked_product,
    ).save()
    return jsonify(conversation=_serialize_conversation(conversation, current_user)), 201


@messages_bp.get("/conversations/<conversation_id>")
@jwt_required()
def get_conversation(conversation_id: str):
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404

    try:
        conversation = _get_conversation_for_user(conversation_id, current_user)
    except ValidationError:
        conversation = None

    if not conversation:
        return jsonify(message="Conversation not found"), 404

    return jsonify(conversation=_serialize_conversation(conversation, current_user)), 200


@messages_bp.get("/conversations/<conversation_id>/items")
@jwt_required()
def list_messages(conversation_id: str):
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404

    try:
        conversation = _get_conversation_for_user(conversation_id, current_user)
    except ValidationError:
        conversation = None

    if not conversation:
        return jsonify(message="Conversation not found"), 404

    try:
        page = max(int(request.args.get("page", 1)), 1)
    except ValueError:
        page = 1

    try:
        page_size = min(max(int(request.args.get("page_size", 20)), 1), 100)
    except ValueError:
        page_size = 20

    _mark_conversation_messages_as_read(conversation, current_user)
    queryset = Message.objects(conversation_id=conversation).order_by("-sentAt")
    total = queryset.count()
    offset = (page - 1) * page_size
    paged_messages = list(queryset.skip(offset).limit(page_size))
    paged_messages.reverse()

    return jsonify(
        messages=[_serialize_message(item, current_user) for item in paged_messages],
        pagination={
            "page": page,
            "pageSize": page_size,
            "total": total,
            "hasMore": offset + page_size < total,
        },
    ), 200


@messages_bp.post("/conversations/<conversation_id>/items")
@jwt_required()
def send_message(conversation_id: str):
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404

    try:
        conversation = _get_conversation_for_user(conversation_id, current_user)
    except ValidationError:
        conversation = None

    if not conversation:
        return jsonify(message="Conversation not found"), 404

    is_multipart = request.content_type and request.content_type.startswith("multipart/form-data")
    data = request.form if is_multipart else (request.get_json() or {})
    content = (data.get("content") or "").strip()
    message_type = (data.get("type") or "text").strip().lower()
    uploaded_file = request.files.get("file") if is_multipart else None

    if not content and not uploaded_file:
        return jsonify(message="content or file is required"), 400
    if message_type not in {"text", "file", "image"}:
        return jsonify(message="Invalid message type"), 400
    if uploaded_file and not uploaded_file.filename:
        return jsonify(message="Invalid file"), 400

    attachment_name = None
    attachment_url = None
    mime_type = None
    file_size = None

    if uploaded_file:
        attachment_name, stored_filename = _save_uploaded_file(uploaded_file)
        attachment_url = _build_attachment_url(stored_filename)
        mime_type = uploaded_file.mimetype or "application/octet-stream"
        file_size = uploaded_file.content_length
        if file_size is None:
            temp_stream = uploaded_file.stream
            current_position = temp_stream.tell()
            temp_stream.seek(0, os.SEEK_END)
            file_size = temp_stream.tell()
            temp_stream.seek(current_position)
        if message_type == "text":
            message_type = "image" if mime_type.startswith("image/") else "file"
        if not content:
            content = attachment_name

    moderation_result = _moderate_message_content(content, attachment_name)
    if moderation_result["blocked"]:
        _apply_conversation_moderation(conversation, moderation_result)
        return jsonify(message=moderation_result["reason"]), 400

    message = Message(
        conversation_id=conversation,
        sender_id=current_user,
        content=content,
        type=message_type,
        attachmentName=attachment_name,
        attachmentUrl=attachment_url,
        mimeType=mime_type,
        fileSize=file_size,
        moderationStatus=moderation_result["moderation_status"],
        riskLevel=moderation_result["risk_level"],
        complianceFlags=moderation_result["flags"],
        moderationReason=moderation_result["reason"],
    ).save()

    conversation.lastMessage = LastMessage(
        sender_id=current_user,
        content=message.content,
        sentAt=message.sentAt,
    )
    conversation.updatedAt = message.sentAt
    conversation.save()
    _apply_conversation_moderation(conversation, moderation_result)

    return jsonify(message=_serialize_message(message, current_user)), 201


@messages_bp.post("/conversations/<conversation_id>/deal")
@jwt_required()
def create_or_update_conversation_deal(conversation_id: str):
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404

    try:
        conversation = _get_conversation_for_user(conversation_id, current_user)
    except ValidationError:
        conversation = None

    if not conversation:
        return jsonify(message="Conversation not found"), 404
    if current_user.role not in {"client", "freelancer"}:
        return jsonify(message="Only clients and freelancers can create a deal"), 403

    data = request.get_json() or {}
    product_id = (data.get("productId") or "").strip()
    title = (data.get("title") or "").strip()

    try:
        amount = float(data.get("amount") or 0)
    except (TypeError, ValueError):
        amount = -1

    if amount <= 0:
        return jsonify(message="amount must be greater than 0"), 400

    try:
        product = Product.objects(id=product_id, status="approved").first()
    except ValidationError:
        product = None

    if not product:
        return jsonify(message="Approved product not found"), 404

    participant_ids = {str(participant.id) for participant in conversation.participants}
    seller_id = str(product.freelancer_id.id) if product.freelancer_id else ""
    if seller_id not in participant_ids:
        return jsonify(message="The selected product does not belong to this conversation"), 400

    gross_amount, fee_percent, seller_net_amount = _compute_fee_breakdown(amount)
    platform_fee_amount = round(gross_amount - seller_net_amount, 2)

    conversation.product_id = product
    conversation.dealTitle = title or product.title
    conversation.dealAmount = gross_amount
    conversation.platformFeePercent = fee_percent
    conversation.platformFeeAmount = platform_fee_amount
    conversation.sellerNetAmount = seller_net_amount
    conversation.dealStatus = "pending_admin_review"
    conversation.moderationStatus = "under_review" if conversation.moderationStatus != "blocked" else "blocked"
    conversation.updatedAt = datetime.utcnow()
    if not conversation.adminReviewNote:
        conversation.adminReviewNote = "Accord commercial en attente de validation admin."
    conversation.save()

    return jsonify(conversation=_serialize_conversation(conversation, current_user)), 200
