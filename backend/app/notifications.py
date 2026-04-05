from .models import Notification, User


def create_notification(user: User | None, notification_type: str, title: str, message: str, link: str = ""):
    if not user:
        return None

    return Notification(
        user_id=user,
        type=notification_type,
        title=title,
        message=message,
        link=link,
        isRead=False,
    ).save()
