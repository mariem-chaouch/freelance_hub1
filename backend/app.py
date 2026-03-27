import os
from datetime import datetime, timedelta

from flask import Flask, jsonify, request
from flask_bcrypt import Bcrypt
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, get_jwt_identity, jwt_required
from pymongo import MongoClient
from pymongo.server_api import ServerApi

app = Flask(__name__)
bcrypt = Bcrypt(app)

# CORS for Angular/Ionic dev servers (localhost:8100, 8101, 4200, etc.)
CORS(
    app,
    resources={r"/*": {"origins": [r"http://localhost:\d+", r"http://127\.0\.0\.1:\d+"]}},
    allow_headers=["Content-Type", "Authorization"],
    methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
)
#JWT Configuration
app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "CHANGE_ME_TO_STRONG_SECRET")
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(hours=2)#After 2 hours → user must login again.
jwt = JWTManager(app)

#Connexion MongoDB
MONGO_URI = os.getenv(
    "MONGO_URI",
    "mongodb+srv://freelancehub:1234@cluster0.sp88ger.mongodb.net/freelancehub_db?retryWrites=true&w=majority",
)
client = MongoClient(MONGO_URI, server_api=ServerApi("1"), serverSelectionTimeoutMS=5000)
db = client["freelancehub_db"]
users_collection = db["users"]

#Routes et Endpoints

@app.get("/")#test route
def home():
    return jsonify(message="FreelanceHub auth API is running"), 200


@app.get("/health")#test base de données
def health():
    try:
        client.admin.command("ping")
        return jsonify(status="ok"), 200
    except Exception:
        return jsonify(status="degraded", message="Database unreachable"), 503


@app.post("/auth/signup")#signup route
def signup():
    #Get JSON from frontend
    data = request.get_json() or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = (data.get("role") or "client").strip().lower()

#Validate fields
    if not full_name or not email or not password:
        return jsonify(message="Missing required fields"), 400
    if role not in {"client", "freelancer"}:
        return jsonify(message="Invalid role"), 400
#Check if email exists
    try:
        if users_collection.find_one({"email": email}):
            return jsonify(message="Email already exists"), 409

        hashed_password = bcrypt.generate_password_hash(password).decode("utf-8")
##Insert user into MongoDB      
        users_collection.insert_one(
            {
                "full_name": full_name,
                "email": email,
                "password": hashed_password,
                "role": role,
                "status": "active",
                "created_at": datetime.utcnow(),
            }
        )
    except Exception:
        return jsonify(message="Authentication service unavailable"), 503
#Create JWT token
    access_token = create_access_token(identity={"email": email, "role": role, "full_name": full_name})
    return jsonify(access_token=access_token), 201

#Login route
@app.post("/auth/login")
def login():
    #Get email & password from frontend
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify(message="Missing required fields"), 400
#Check if user exists
    try:
        user = users_collection.find_one({"email": email})
    except Exception:
        return jsonify(message="Authentication service unavailable"), 503

    if not user:
        return jsonify(message="Invalid credentials"), 401

#Compare hashed password
    hashed_password = user.get("password") or ""
    if not hashed_password or not bcrypt.check_password_hash(hashed_password, password):
        return jsonify(message="Invalid credentials"), 401

    full_name = user.get("full_name") or user.get("name") or ""
    role = user.get("role") or "client"
    #Create JWT token
    access_token = create_access_token(identity={"email": email, "role": role, "full_name": full_name})
    return jsonify(access_token=access_token), 200


@app.get("/auth/me")
@app.get("/me")
@jwt_required()
def me():
    return jsonify(user=get_jwt_identity()), 200


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=int(os.getenv("PORT", "8000")))
# Add these new endpoints to app.py

# Get user profile (works for both freelancer and client)
@app.get("/auth/profile")
@jwt_required()
def get_profile():
    current_user = get_jwt_identity()
    email = current_user.get("email")
    
    try:
        user = users_collection.find_one({"email": email})
        if not user:
            return jsonify(message="User not found"), 404
        
        # Remove sensitive data
        user.pop("password", None)
        user["_id"] = str(user["_id"])
        
        # Add profile completion status
        user["profile_complete"] = check_profile_completeness(user)
        
        return jsonify(user=user), 200
    except Exception as e:
        return jsonify(message="Error fetching profile"), 503

# Update profile (for both freelancer and client)
@app.put("/auth/profile")
@jwt_required()
def update_profile():
    current_user = get_jwt_identity()
    email = current_user.get("email")
    data = request.get_json() or {}
    
    try:
        # Fields that can be updated
        update_fields = {}
        allowed_fields = [
            "full_name", "bio", "location", "hourly_rate", "availability",
            "skills", "languages", "portfolio", "experience", "education",
            "certifications", "social_links", "profile_image", "phone"
        ]
        
        # For clients, additional fields
        if current_user.get("role") == "client":
            allowed_fields.extend(["company_name", "company_website", "industry"])
        
        for field in allowed_fields:
            if field in data:
                update_fields[field] = data[field]
        
        if update_fields:
            update_fields["updated_at"] = datetime.utcnow()
            users_collection.update_one(
                {"email": email},
                {"$set": update_fields}
            )
        
        return jsonify(message="Profile updated successfully"), 200
    except Exception as e:
        return jsonify(message="Error updating profile"), 503

# Get freelancer by ID (for viewing other profiles)
@app.get("/freelancer/<freelancer_id>")
def get_freelancer_profile(freelancer_id):
    try:
        # Convert string ID to ObjectId if needed
        from bson import ObjectId
        try:
            user = users_collection.find_one({"_id": ObjectId(freelancer_id)})
        except:
            user = users_collection.find_one({"email": freelancer_id})
        
        if not user:
            return jsonify(message="Freelancer not found"), 404
        
        if user.get("role") != "freelancer":
            return jsonify(message="User is not a freelancer"), 400
        
        user.pop("password", None)
        user["_id"] = str(user["_id"])
        
        return jsonify(freelancer=user), 200
    except Exception as e:
        return jsonify(message="Error fetching freelancer"), 503

def check_profile_completeness(user):
    """Check how complete the profile is"""
    required_fields = ["full_name", "bio", "skills", "hourly_rate"]
    if user.get("role") == "freelancer":
        required_fields.extend(["portfolio", "experience"])
    
    completed = sum(1 for field in required_fields if user.get(field))
    return int((completed / len(required_fields)) * 100)