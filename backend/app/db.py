from mongoengine import connect, disconnect
from mongoengine.connection import get_connection


def init_db(app) -> None:
    try:
        disconnect(alias="default")
    except Exception:
        pass

    connect(
        db=app.config["MONGO_DB_NAME"],
        host=app.config["MONGO_URI"],
        alias="default",
        serverSelectionTimeoutMS=5000,
        uuidRepresentation="standard",
    )


def ping_database() -> None:
    get_connection(alias="default").admin.command("ping")
