from flask import Blueprint, jsonify

from ..db import ping_database


core_bp = Blueprint("core", __name__)


@core_bp.get("/")
def home():
    return jsonify(message="FreelanceHub auth API is running"), 200


@core_bp.get("/health")
def health():
    try:
        ping_database()
        return jsonify(status="ok"), 200
    except Exception:
        return jsonify(status="degraded", message="Database unreachable"), 503
