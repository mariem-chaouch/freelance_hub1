from pathlib import Path

from flask import Flask

from .config import Config
from .db import init_db
from .extensions import init_extensions
from .routes import register_blueprints


def create_app(config_object: type[Config] = Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_object)
    for key in ("MESSAGE_UPLOAD_FOLDER", "AVATAR_UPLOAD_FOLDER", "CV_UPLOAD_FOLDER"):
        Path(app.config[key]).mkdir(parents=True, exist_ok=True)
    init_extensions(app)
    init_db(app)
    register_blueprints(app)

    return app
