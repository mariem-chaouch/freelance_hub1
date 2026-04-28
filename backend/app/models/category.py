from mongoengine import StringField

from .base import TimestampedDocument


class Category(TimestampedDocument):
    name = StringField(required=True, unique=True)
    description = StringField()

    meta = {
        "collection": "categories",
        "indexes": ["name"],
    }
