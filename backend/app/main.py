import os
import hashlib
import hmac
import secrets
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import FastAPI, Depends, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field

app = FastAPI(title="FoodBridge API", version="1.0.0")
origins = [x.strip() for x in os.getenv("FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if x.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

# Demo-only in-memory stores. All records disappear when this process restarts.
users, sessions, donations, requests = {}, {}, {}, {}

def now():
    return datetime.now(timezone.utc).isoformat()

def public_user(user):
    return {k: v for k, v in user.items() if k not in ("password_hash", "salt")}

def password_hash(password: str, salt: Optional[str] = None):
    salt = salt or secrets.token_hex(16)
    digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1).hex()
    return salt, digest

def create_user(name, email, password, role, **extra):
    salt, digest = password_hash(password)
    user = {"id": str(uuid.uuid4()), "name": name, "email": email.lower(), "role": role,
            "password_hash": digest, "salt": salt, "verified": role == "donor", "createdAt": now(), **extra}
    users[user["id"]] = user
    return user

# Configure ADMIN_EMAIL and ADMIN_PASSWORD on the backend host to bootstrap an admin.
admin_email, admin_password = os.getenv("ADMIN_EMAIL"), os.getenv("ADMIN_PASSWORD")
if admin_email and admin_password and not any(u["email"] == admin_email.lower() for u in users.values()):
    create_user("FoodBridge Admin", admin_email, admin_password, "admin", verified=True)

class RegisterBody(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    phone: str = Field(min_length=7, max_length=20)
    role: str
    type: str = "Orphanage"
    district: str
    city: str
    address: str
    pincode: str
    beneficiaries: str = ""
    gps: str

class LoginBody(BaseModel):
    email: EmailStr
    password: str

class DonationBody(BaseModel):
    description: str
    quantity: int = Field(gt=0)
    category: str
    expiry: str

class RequestBody(BaseModel):
    people: int = Field(gt=0)
    meals: int = Field(gt=0)
    requiredBy: str
    notes: str = ""

def current_user(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Sign in is required.")
    user_id = sessions.get(authorization[7:])
    user = users.get(user_id) if user_id else None
    if not user:
        raise HTTPException(401, "Session expired. Please sign in again.")
    return user

def require_admin(user=Depends(current_user)):
    if user["role"] != "admin":
        raise HTTPException(403, "Administrator access required.")
    return user

@app.get("/health")
def health():
    return {"status": "ok", "service": "foodbridge-api", "storage": "in-memory"}

@app.post("/api/auth/register")
def register(body: RegisterBody):
    if body.role not in ("donor", "receiver"):
        raise HTTPException(400, "Role must be donor or receiver.")
    email = str(body.email).lower()
    if any(u["email"] == email for u in users.values()):
        raise HTTPException(409, "This email is already registered.")
    extra = body.model_dump(exclude={"name", "email", "password", "role"})
    user = create_user(body.name, email, body.password, body.role, **extra)
    token = secrets.token_urlsafe(32)
    sessions[token] = user["id"]
    return {"token": token, "user": public_user(user)}

@app.post("/api/auth/login")
def login(body: LoginBody):
    email = str(body.email).lower()
    user = next((u for u in users.values() if u["email"] == email), None)
    if not user:
        raise HTTPException(401, "Invalid email or password.")
    _, digest = password_hash(body.password, user["salt"])
    if not hmac.compare_digest(digest, user["password_hash"]):
        raise HTTPException(401, "Invalid email or password.")
    token = secrets.token_urlsafe(32)
    sessions[token] = user["id"]
    return {"token": token, "user": public_user(user)}

@app.post("/api/auth/logout")
def logout(user=Depends(current_user), authorization: Optional[str] = Header(default=None)):
    sessions.pop(authorization[7:], None)
    return {"ok": True}

@app.get("/api/auth/me")
def me(user=Depends(current_user)):
    return public_user(user)

@app.get("/api/receivers")
def receiver_directory():
    return [public_user(u) for u in users.values() if u["role"] == "receiver" and u["verified"]]

@app.get("/api/admin/receivers/pending")
def pending_receivers(admin=Depends(require_admin)):
    return [public_user(u) for u in users.values() if u["role"] == "receiver" and not u["verified"]]

@app.post("/api/admin/receivers/{user_id}/approve")
def approve_receiver(user_id: str, admin=Depends(require_admin)):
    user = users.get(user_id)
    if not user or user["role"] != "receiver":
        raise HTTPException(404, "Receiver not found.")
    user.update(verified=True, verifiedAt=now(), verifiedBy=admin["id"])
    return public_user(user)

@app.get("/api/donations")
def list_donations(user=Depends(current_user)):
    if user["role"] == "admin":
        return list(donations.values())
    if user["role"] == "donor":
        return [d for d in donations.values() if d["userId"] == user["id"]]
    return list(donations.values())

@app.post("/api/donations")
def create_donation(body: DonationBody, user=Depends(current_user)):
    if user["role"] != "donor":
        raise HTTPException(403, "Only donors can list food.")
    item = {**body.model_dump(), "id": "FB-" + uuid.uuid4().hex[:12], "userId": user["id"], "donor": user["name"], "status": "Available", "createdAt": now()}
    donations[item["id"]] = item
    return item

@app.patch("/api/admin/donations/{donation_id}")
def change_donation(donation_id: str, status: str, admin=Depends(require_admin)):
    if status not in {"Available", "Assigned", "Collected", "In transit", "Delivered"}:
        raise HTTPException(400, "Invalid donation status.")
    item = donations.get(donation_id)
    if not item:
        raise HTTPException(404, "Donation not found.")
    item.update(status=status, updatedAt=now())
    return item

@app.get("/api/requests")
def list_requests(user=Depends(current_user)):
    if user["role"] == "admin":
        return list(requests.values())
    return [r for r in requests.values() if r["userId"] == user["id"]]

@app.post("/api/requests")
def create_request(body: RequestBody, user=Depends(current_user)):
    if user["role"] != "receiver" or not user["verified"]:
        raise HTTPException(403, "A verified receiver account is required.")
    item = {**body.model_dump(), "id": "REQ-" + uuid.uuid4().hex[:12], "userId": user["id"], "organisation": user["name"], "status": "Open", "createdAt": now()}
    requests[item["id"]] = item
    return item

@app.get("/api/admin/summary")
def admin_summary(admin=Depends(require_admin)):
    ds = list(donations.values())
    return {"verifiedReceivers": sum(1 for u in users.values() if u["role"] == "receiver" and u["verified"]), "pendingReceivers": sum(1 for u in users.values() if u["role"] == "receiver" and not u["verified"]), "mealsDonated": sum(d["quantity"] for d in ds if d["status"] in {"Assigned", "Collected", "In transit", "Delivered"}), "mealsDelivered": sum(d["quantity"] for d in ds if d["status"] == "Delivered")}
