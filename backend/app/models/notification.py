from datetime import datetime

from mongoengine import BooleanField, DateTimeField, ReferenceField, StringField

from .base import TimestampedDocument
from .user import User


class Notification(TimestampedDocument):
    user_id = ReferenceField(User, required=True)
    type = StringField(required=True)
    title = StringField(required=True)
    message = StringField(required=True)
    link = StringField()
    isRead = BooleanField(default=False)
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "notifications",
        "indexes": ["user_id", "type", "isRead", "createdAt"],
    }
