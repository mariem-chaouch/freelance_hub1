from datetime import datetime

from mongoengine import CASCADE, DateTimeField, FloatField, ReferenceField, StringField

from .base import TimestampedDocument
from .conversation import Conversation
from .product import Product
from .user import User


class Purchase(TimestampedDocument):
    client_id = ReferenceField(User, required=True, reverse_delete_rule=CASCADE)
    seller_id = ReferenceField(User, required=True, reverse_delete_rule=CASCADE)
    product_id = ReferenceField(Product, required=True, reverse_delete_rule=CASCADE)
    conversation_id = ReferenceField(Conversation, null=True)
    purchaseDate = DateTimeField(default=datetime.utcnow)
    amount = FloatField(required=True, min_value=0)
    grossAmount = FloatField(required=True, min_value=0, default=0)
    platformFeePercent = FloatField(required=True, min_value=0, default=12)
    platformFeeAmount = FloatField(required=True, min_value=0, default=0)
    sellerNetAmount = FloatField(required=True, min_value=0, default=0)
    status = StringField(
        choices=["pending", "completed", "flagged", "refunded"],
        default="completed",
    )
    downloadUrl = StringField()
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "purchases",
        "indexes": [
            "client_id",
            "seller_id",
            "product_id",
            "conversation_id",
            "status",
            "purchaseDate",
        ],
    }
