from datetime import datetime

from mongoengine import (
    CASCADE,
    DateTimeField,
    FloatField,
    ListField,
    ReferenceField,
    StringField,
)

from .base import TimestampedDocument
from .category import Category
from .user import User


class Gig(TimestampedDocument):
    freelancer_id = ReferenceField(User, required=True, reverse_delete_rule=CASCADE)
    title = StringField(required=True)
    description = StringField(required=True)
    price = FloatField(required=True, min_value=0)
    tags = ListField(StringField())
    category_ids = ListField(ReferenceField(Category))
    status = StringField(
        choices=["pending", "approved", "rejected"],
        default="pending",
    )
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "gigs",
        "indexes": ["freelancer_id", "status", "category_ids", "tags"],
    }
