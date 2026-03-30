from datetime import datetime

from mongoengine import CASCADE, DateTimeField, ListField, ReferenceField, StringField

from .base import TimestampedDocument
from .user import User


class FreelancerProfile(TimestampedDocument):
    user_id = ReferenceField(User, required=True, unique=True, reverse_delete_rule=CASCADE)
    bio = StringField()
    skills = ListField(StringField())
    cvUrl = StringField()
    portfolioLinks = ListField(StringField())
    validationStatus = StringField(
        choices=["draft", "pending", "approved", "rejected"],
        default="draft",
    )
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "freelancer_profiles",
        "indexes": ["user_id", "validationStatus"],
    }
