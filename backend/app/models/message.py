from datetime import datetime

from mongoengine import (
    BooleanField,
    CASCADE,
    DateTimeField,
    IntField,
    ListField,
    ReferenceField,
    StringField,
)

from .base import TimestampedDocument
from .conversation import Conversation
from .user import User


class Message(TimestampedDocument):
    conversation_id = ReferenceField(
        Conversation,
        required=True,
        reverse_delete_rule=CASCADE,
    )
    sender_id = ReferenceField(User, required=True, reverse_delete_rule=CASCADE)
    content = StringField(required=True)
    type = StringField(choices=["text", "file", "image"], default="text")
    attachmentName = StringField()
    attachmentUrl = StringField()
    mimeType = StringField()
    fileSize = IntField()
    moderationStatus = StringField(
        choices=["clear", "flagged", "blocked"],
        default="clear",
    )
    riskLevel = StringField(
        choices=["low", "medium", "high"],
        default="low",
    )
    complianceFlags = ListField(StringField())
    moderationReason = StringField()
    isRead = BooleanField(default=False)
    sentAt = DateTimeField(default=datetime.utcnow)
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "messages",
        "indexes": [
            "conversation_id",
            "sender_id",
            "sentAt",
            "isRead",
            "moderationStatus",
            "riskLevel",
        ],
    }
