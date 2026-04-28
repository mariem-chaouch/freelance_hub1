from flask import Blueprint, jsonify
from flask_jwt_extended import get_jwt_identity, jwt_required

from ..models import Notification, User


notifications_bp = Blueprint("notifications", __name__, url_prefix="/notifications")


def _get_current_user() -> User | None:
    user_id = get_jwt_identity()
    if not user_id:
        return None
    return User.objects(id=user_id).first()


def _serialize_notification(item: Notification) -> dict:
    return {
        "id": str(item.id),
        "type": item.type,
        "title": item.title,
        "message": item.message,
        "link": item.link or "",
        "isRead": bool(item.isRead),
        "createdAt": item.createdAt.isoformat() if item.createdAt else None,
        "updatedAt": item.updatedAt.isoformat() if item.updatedAt else None,
    }


@notifications_bp.get("")
@jwt_required()
def list_notifications():
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404

    items = Notification.objects(user_id=current_user).order_by("-createdAt")[:20]
    unread_count = Notification.objects(user_id=current_user, isRead=False).count()

    return jsonify(
        notifications=[_serialize_notification(item) for item in items],
        unreadCount=unread_count,
    ), 200


@notifications_bp.post("/read-all")
@jwt_required()
def mark_all_notifications_as_read():
    current_user = _get_current_user()
    if not current_user:
        return jsonify(message="User not found"), 404

    Notification.objects(user_id=current_user, isRead=False).update(set__isRead=True)
    return jsonify(success=True), 200
