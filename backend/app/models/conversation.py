from datetime import datetime

from mongoengine import (
    DateTimeField,
    EmbeddedDocument,
    EmbeddedDocumentField,
    FloatField,
    ListField,
    ReferenceField,
    StringField,
)

from .base import TimestampedDocument
from .gig import Gig
from .offer import Offer
from .product import Product
from .proposal import Proposal
from .user import User


class LastMessage(EmbeddedDocument):
    sender_id = ReferenceField(User)
    content = StringField()
    sentAt = DateTimeField(default=datetime.utcnow)


class Conversation(TimestampedDocument):
    participants = ListField(ReferenceField(User), required=True)
    offer_id = ReferenceField(Offer, null=True)
    proposal_id = ReferenceField(Proposal, null=True)
    gig_id = ReferenceField(Gig, null=True)
    product_id = ReferenceField(Product, null=True)
    lastMessage = EmbeddedDocumentField(LastMessage, null=True)
    moderationStatus = StringField(
        choices=["clear", "under_review", "blocked"],
        default="clear",
    )
    complianceFlags = ListField(StringField())
    adminReviewNote = StringField()
    dealStatus = StringField(
        choices=["none", "draft", "pending_admin_review", "approved", "rejected"],
        default="none",
    )
    dealTitle = StringField()
    dealAmount = FloatField(min_value=0, default=0)
    platformFeePercent = FloatField(min_value=0, default=12)
    platformFeeAmount = FloatField(min_value=0, default=0)
    sellerNetAmount = FloatField(min_value=0, default=0)
    lastModeratedAt = DateTimeField(default=datetime.utcnow)
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "conversations",
        "indexes": [
            "participants",
            "offer_id",
            "proposal_id",
            "gig_id",
            "product_id",
            "dealStatus",
            "moderationStatus",
            "updatedAt",
        ],
    }
