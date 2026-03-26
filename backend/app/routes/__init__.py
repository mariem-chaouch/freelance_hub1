from flask import Flask

from .auth import auth_bp, auth_public_bp
from .core import core_bp


def register_blueprints(app: Flask) -> None:
    app.register_blueprint(core_bp)
    app.register_blueprint(auth_public_bp)
    app.register_blueprint(auth_bp)
