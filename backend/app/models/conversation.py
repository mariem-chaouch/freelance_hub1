from datetime import datetime

from mongoengine import (
    DateTimeField,
    EmbeddedDocument,
    EmbeddedDocumentField,
    ListField,
    ReferenceField,
    StringField,
)

from .base import TimestampedDocument
from .gig import Gig
from .offer import Offer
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
    lastMessage = EmbeddedDocumentField(LastMessage, null=True)
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {
        "collection": "conversations",
        "indexes": ["participants", "offer_id", "proposal_id", "gig_id", "updatedAt"],
    }
