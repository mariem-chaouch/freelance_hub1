from mongoengine.errors import ValidationError
from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from ..models import Conversation, LastMessage, Message, User


messages_bp = Blueprint("messages", __name__, url_prefix="/messages")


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
        "sentAt": last_message.sentAt.isoformat() if last_message.sentAt else None,
    }


def _serialize_conversation(conversation: Conversation, current_user: User) -> dict:
    participants = [_serialize_user(user) for user in conversation.participants]
    other_participants = [
        participant for participant in conversation.participants if str(participant.id) != str(current_user.id)
    ]
    counterpart = other_participants[0] if other_participants else current_user
    unread_count = Message.objects(
        conversation_id=conversation,
        isRead=False,
        sender_id__ne=current_user,
    ).count()

    return {
        "id": str(conversation.id),
        "participants": participants,
        "counterpart": _serialize_user(counterpart),
        "lastMessage": _serialize_last_message(conversation.lastMessage),
        "offerId": str(conversation.offer_id.id) if conversation.offer_id else None,
        "proposalId": str(conversation.proposal_id.id) if conversation.proposal_id else None,
        "gigId": str(conversation.gig_id.id) if conversation.gig_id else None,
        "unreadCount": unread_count,
        "createdAt": conversation.createdAt.isoformat() if conversation.createdAt else None,
        "updatedAt": conversation.updatedAt.isoformat() if conversation.updatedAt else None,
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
        "sentAt": message.sentAt.isoformat() if message.sentAt else None,
        "createdAt": message.createdAt.isoformat() if message.createdAt else None,
        "updatedAt": message.updatedAt.isoformat() if message.updatedAt else None,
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


@messages_bp.get("/conversations")
@jwt_required()
def list_conversations():
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404

    conversations = Conversation.objects(participants=current_user).order_by("-updatedAt")
    return jsonify(conversations=[_serialize_conversation(item, current_user) for item in conversations]), 200


@messages_bp.post("/conversations")
@jwt_required()
def create_conversation():
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404

    data = request.get_json() or {}
    participant_id = (data.get("participantId") or "").strip()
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
        return jsonify(conversation=_serialize_conversation(existing, current_user)), 200

    conversation = Conversation(participants=[current_user, other_user]).save()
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

    data = request.get_json() or {}
    content = (data.get("content") or "").strip()
    message_type = (data.get("type") or "text").strip().lower()

    if not content:
        return jsonify(message="content is required"), 400
    if message_type not in {"text", "file", "image"}:
        return jsonify(message="Invalid message type"), 400

    message = Message(
        conversation_id=conversation,
        sender_id=current_user,
        content=content,
        type=message_type,
    ).save()

    conversation.lastMessage = LastMessage(
        sender_id=current_user,
        content=message.content,
        sentAt=message.sentAt,
    )
    conversation.save()

    return jsonify(message=_serialize_message(message, current_user)), 201
