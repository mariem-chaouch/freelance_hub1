from pathlib import Path

from flask import Flask

from .config import Config
from .db import init_db
from .extensions import init_extensions
from .routes import register_blueprints


def create_app(config_object: type[Config] = Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_object)
    Path(app.config["MESSAGE_UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)
    Path(app.config["AVATAR_UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)
    Path(app.config["CV_UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)

    init_extensions(app)
    init_db(app)
    register_blueprints(app)

    return app
