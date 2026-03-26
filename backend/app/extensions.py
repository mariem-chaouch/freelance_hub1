from flask_bcrypt import Bcrypt
from flask_cors import CORS
from flask_jwt_extended import JWTManager


bcrypt = Bcrypt()
jwt = JWTManager()


def init_extensions(app) -> None:
    bcrypt.init_app(app)
    jwt.init_app(app)
    CORS(
        app,
        resources=app.config["CORS_RESOURCES"],
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    )
