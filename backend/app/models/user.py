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
    subscriptionStatus = StringField(
        choices=["not_applicable", "trial", "active", "expired"],
        default="not_applicable",
    )
    trialEndsAt = DateTimeField()
    subscriptionStartedAt = DateTimeField()
    subscriptionEndsAt = DateTimeField()
    lastPaymentAt = DateTimeField()
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "users",
        "indexes": ["email", "role", "status", "subscriptionStatus", "subscriptionEndsAt"],
        "strict": False,
    }

    @property
    def full_name(self) -> str:
        return " ".join(part for part in [self.nom, self.prenom] if part).strip()
