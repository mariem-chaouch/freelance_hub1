from datetime import datetime

from mongoengine import DateTimeField, Document


class TimestampedDocument(Document):
    createdAt = DateTimeField(default=datetime.utcnow)
    updatedAt = DateTimeField(default=datetime.utcnow)

    meta = {"abstract": True}

    def save(self, *args, **kwargs):
        now = datetime.utcnow()
        if getattr(self, "createdAt", None) is None:
            self.createdAt = now
        self.updatedAt = now
        return super().save(*args, **kwargs)
