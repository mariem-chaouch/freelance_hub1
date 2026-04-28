from datetime import datetime

from mongoengine import CASCADE, DateTimeField, ReferenceField, StringField

from .base import TimestampedDocument
from .gig import Gig
from .product import Product
from .user import User


class Feedback(TimestampedDocument):
    user_id = ReferenceField(User, required=True, reverse_delete_rule=CASCADE)
    target_user_id = ReferenceField(User, null=True)
    gig_id = ReferenceField(Gig, null=True)
    product_id = ReferenceField(Product, null=True)
    comment = StringField(required=True)
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "feedbacks",
        "indexes": ["user_id", "target_user_id", "gig_id", "product_id"],
    }
