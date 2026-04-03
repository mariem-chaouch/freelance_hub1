from datetime import datetime

from mongoengine import CASCADE, DateTimeField, ReferenceField, StringField

from .base import TimestampedDocument
from .user import User


class Report(TimestampedDocument):
    reporter_id = ReferenceField(User, null=True, reverse_delete_rule=CASCADE)
    reviewed_by = ReferenceField(User, null=True, reverse_delete_rule=CASCADE)
    target_type = StringField(required=True, choices=["freelancer", "gig", "product"])
    target_id = StringField(required=True)
    target_label = StringField(required=True)
    reason = StringField(required=True)
    status = StringField(choices=["open", "reviewing", "resolved", "dismissed"], default="open")
    review_note = StringField()
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "reports",
        "indexes": ["target_type", "target_id", "status", "reporter_id", "reviewed_by"],
    }
