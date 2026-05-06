from datetime import datetime

from mongoengine import DateTimeField, EmailField, StringField

from .base import TimestampedDocument


class User(TimestampedDocument):
    nom = StringField(required=True)
    prenom = StringField(required=True)
    email = EmailField(required=True, unique=True)
    password = StringField(required=True)
    avatarUrl = StringField()
    role = StringField(required=True, choices=["freelancer", "client", "admin"])
    status = StringField(choices=["active", "pending", "blocked"], default="active")
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "users",
        "indexes": ["email", "role", "status"],
        "strict": False,
    }

    @property
    def full_name(self) -> str:
        return " ".join(part for part in [self.nom, self.prenom] if part).strip()
