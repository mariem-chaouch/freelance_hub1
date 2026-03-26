from datetime import datetime

from mongoengine import CASCADE, DateTimeField, FloatField, ReferenceField, StringField

from .base import TimestampedDocument
from .offer import Offer
from .user import User


class Proposal(TimestampedDocument):
    offer_id = ReferenceField(Offer, required=True, reverse_delete_rule=CASCADE)
    freelancer_id = ReferenceField(User, required=True, reverse_delete_rule=CASCADE)
    amount = FloatField(required=True, min_value=0)
    message = StringField(required=True)
    status = StringField(
        choices=["en_attente", "acceptee", "refusee"],
        default="en_attente",
    )
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "proposals",
        "indexes": ["offer_id", "freelancer_id", "status"],
    }
