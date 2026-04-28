from flask import Flask

from .clients import clients_bp
from .auth import auth_bp, auth_public_bp
from .admin import admin_bp
from .core import core_bp
from .discovery import discovery_bp
from .freelancers import freelancers_bp
from .gigs import gigs_bp
from .messages import messages_bp
from .notifications import notifications_bp
from .offers import offers_bp
from .products import products_bp


def register_blueprints(app: Flask) -> None:
    app.register_blueprint(core_bp)
    app.register_blueprint(discovery_bp)
    app.register_blueprint(gigs_bp)
    app.register_blueprint(auth_public_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(clients_bp)
    app.register_blueprint(freelancers_bp)
    app.register_blueprint(messages_bp)
    app.register_blueprint(notifications_bp)
    app.register_blueprint(offers_bp)
    app.register_blueprint(products_bp)
