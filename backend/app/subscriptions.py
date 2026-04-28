from __future__ import annotations

from datetime import datetime, timedelta, timezone
import math

from flask import jsonify


FREELANCER_TRIAL_DAYS = 30
FREELANCER_SUBSCRIPTION_DAYS = 30
FREELANCER_MONTHLY_PRICE_TND = 29


def _utcnow() -> datetime:
    return datetime.utcnow()


def _normalize_utc(value: datetime | None) -> datetime | None:
    if not value:
        return None
    if value.tzinfo is None:
        return value
    return value.astimezone(timezone.utc).replace(tzinfo=None)


def _serialize_datetime(value: datetime | None) -> str | None:
    normalized = _normalize_utc(value)
    return normalized.isoformat() if normalized else None


def _default_trial_end(user) -> datetime:
    created_at = _normalize_utc(getattr(user, "createdAt", None)) or _utcnow()
    return created_at + timedelta(days=FREELANCER_TRIAL_DAYS)


def ensure_freelancer_subscription(user, persist: bool = True):
    if not user or getattr(user, "role", None) != "freelancer":
        return user

    now = _utcnow()
    status = (getattr(user, "subscriptionStatus", None) or "").strip().lower()
    trial_ends_at = _normalize_utc(getattr(user, "trialEndsAt", None))
    subscription_ends_at = _normalize_utc(getattr(user, "subscriptionEndsAt", None))
    needs_save = False

    if not trial_ends_at:
        trial_ends_at = _default_trial_end(user)
        user.trialEndsAt = trial_ends_at
        needs_save = True

    if not status:
        if subscription_ends_at and subscription_ends_at >= now:
            status = "active"
        elif trial_ends_at >= now:
            status = "trial"
        else:
            status = "expired"
        user.subscriptionStatus = status
        needs_save = True

    if status == "trial" and trial_ends_at < now:
        if subscription_ends_at and subscription_ends_at >= now:
            user.subscriptionStatus = "active"
        else:
            user.subscriptionStatus = "expired"
        needs_save = True
    elif status == "active" and (not subscription_ends_at or subscription_ends_at < now):
        if trial_ends_at >= now:
            user.subscriptionStatus = "trial"
        else:
            user.subscriptionStatus = "expired"
        needs_save = True
    elif status == "expired" and subscription_ends_at and subscription_ends_at >= now:
        user.subscriptionStatus = "active"
        needs_save = True

    if persist and needs_save:
        user.save()

    return user


def build_subscription_payload(user) -> dict | None:
    if not user or getattr(user, "role", None) != "freelancer":
        return None

    ensure_freelancer_subscription(user, persist=False)
    now = _utcnow()
    status = getattr(user, "subscriptionStatus", "expired")
    trial_ends_at = _normalize_utc(getattr(user, "trialEndsAt", None))
    subscription_started_at = _normalize_utc(getattr(user, "subscriptionStartedAt", None))
    subscription_ends_at = _normalize_utc(getattr(user, "subscriptionEndsAt", None))
    last_payment_at = _normalize_utc(getattr(user, "lastPaymentAt", None))

    access_ends_at = subscription_ends_at if status == "active" else trial_ends_at
    days_left = 0
    if access_ends_at and access_ends_at > now:
        days_left = max(0, math.ceil((access_ends_at - now).total_seconds() / 86400))

    return {
        "isRequired": True,
        "status": status,
        "planName": "Freelancer Pro",
        "monthlyPriceTnd": FREELANCER_MONTHLY_PRICE_TND,
        "trialDays": FREELANCER_TRIAL_DAYS,
        "renewalDays": FREELANCER_SUBSCRIPTION_DAYS,
        "isTrial": status == "trial",
        "needsPayment": status == "expired",
        "canAccessFeatures": status in {"trial", "active"},
        "daysLeft": days_left,
        "startedAt": _serialize_datetime(subscription_started_at),
        "lastPaymentAt": _serialize_datetime(last_payment_at),
        "trialEndsAt": _serialize_datetime(trial_ends_at),
        "currentPeriodEndsAt": _serialize_datetime(subscription_ends_at),
        "accessEndsAt": _serialize_datetime(access_ends_at),
    }


def renew_freelancer_subscription(user):
    ensure_freelancer_subscription(user, persist=False)
    now = _utcnow()
    current_period_end = _normalize_utc(getattr(user, "subscriptionEndsAt", None))
    extension_start = current_period_end if current_period_end and current_period_end > now else now

    user.subscriptionStatus = "active"
    user.subscriptionStartedAt = now
    user.subscriptionEndsAt = extension_start + timedelta(days=FREELANCER_SUBSCRIPTION_DAYS)
    user.lastPaymentAt = now
    user.save()
    return user


def require_freelancer_subscription(user):
    if not user or getattr(user, "role", None) != "freelancer":
        return None

    ensure_freelancer_subscription(user)
    subscription = build_subscription_payload(user)
    if subscription and subscription["canAccessFeatures"]:
        return None

    return (
        jsonify(
            message="Votre essai gratuit d'un mois est termine. Activez votre abonnement pour continuer a utiliser les outils freelancer.",
            subscription=subscription,
        ),
        402,
    )
