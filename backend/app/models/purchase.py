from datetime import datetime

from mongoengine import CASCADE, DateTimeField, FloatField, ReferenceField, StringField

from .base import TimestampedDocument
from .product import Product
from .user import User


class Purchase(TimestampedDocument):
    client_id = ReferenceField(User, required=True, reverse_delete_rule=CASCADE)
    product_id = ReferenceField(Product, required=True, reverse_delete_rule=CASCADE)
    purchaseDate = DateTimeField(default=datetime.utcnow)
    amount = FloatField(required=True, min_value=0)
    downloadUrl = StringField()
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "purchases",
        "indexes": ["client_id", "product_id", "purchaseDate"],
    }
