from flask import Flask, request, jsonify
from pymongo import MongoClient
from pymongo.server_api import ServerApi
from flask_bcrypt import Bcrypt
from flask_cors import CORS
import datetime

app = Flask(__name__)
CORS(app)  # autorise Ionic à communiquer avec Flask
bcrypt = Bcrypt(app)

# ===============================
# 🔗 Connexion MongoDB Atlas
# ===============================

MONGO_URI = "mongodb+srv://freelancehub:TON_MOT_DE_PASSE@cluster0.sp88ger.mongodb.net/freelancehub_db?retryWrites=true&w=majority"

client = MongoClient(MONGO_URI, server_api=ServerApi('1'))
db = client["freelancehub_db"]
users_collection = db["users"]

# ===============================
# 🏠 Route principale
# ===============================

@app.route("/")
def home():
    return "Backend FreelanceHub fonctionne 🚀"

# ===============================
# 🔍 Test MongoDB
# ===============================

@app.route("/test-db")
def test_db():
    try:
        client.admin.command('ping')
        return jsonify({"message": "Connexion MongoDB réussie ✅"})
    except Exception as e:
        return jsonify({"error": str(e)})

# ===============================
# 📝 REGISTER
# ===============================

@app.route("/register", methods=["POST"])
def register():
    data = request.json

    name = data.get("name")
    email = data.get("email")
    password = data.get("password")
    role = data.get("role")

    # Vérifier si utilisateur existe déjà
    if users_collection.find_one({"email": email}):
        return jsonify({"error": "Email déjà utilisé"}), 400

    # Hasher le mot de passe
    hashed_password = bcrypt.generate_password_hash(password).decode('utf-8')

    new_user = {
        "name": name,
        "email": email,
        "password": hashed_password,
        "role": role,
        "status": "active",
        "createdAt": datetime.datetime.utcnow()
    }

    users_collection.insert_one(new_user)

    return jsonify({"message": "Utilisateur créé avec succès ✅"}), 201

# ===============================
# 🔐 LOGIN
# ===============================

@app.route("/login", methods=["POST"])
def login():
    data = request.json

    email = data.get("email")
    password = data.get("password")

    user = users_collection.find_one({"email": email})

    if not user:
        return jsonify({"error": "Utilisateur non trouvé"}), 404

    if bcrypt.check_password_hash(user["password"], password):
        return jsonify({
            "message": "Connexion réussie ✅",
            "user": {
                "name": user["name"],
                "email": user["email"],
                "role": user["role"]
            }
        })
    else:
        return jsonify({"error": "Mot de passe incorrect"}), 401

# ===============================
# ▶️ Lancer serveur
# ===============================

if __name__ == "__main__":
    app.run(debug=True)