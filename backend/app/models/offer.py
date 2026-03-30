from datetime import datetime

from mongoengine import CASCADE, DateTimeField, FloatField, ReferenceField, StringField

from .base import TimestampedDocument
from .user import User


class Offer(TimestampedDocument):
    client_id = ReferenceField(User, required=True, reverse_delete_rule=CASCADE)
    title = StringField(required=True)
    description = StringField(required=True)
    budget = FloatField(required=True, min_value=0)
    deadline = DateTimeField(required=True)
    status = StringField(default="open")
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "offers",
        "indexes": ["client_id", "status", "deadline"],
    }
