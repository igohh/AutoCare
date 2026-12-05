import os
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone

import jwt
import psycopg
from flask import Flask, jsonify, request
from flask_cors import CORS
from psycopg.rows import dict_row
from werkzeug.security import check_password_hash, generate_password_hash

app = Flask(__name__)
APP_ENV = os.environ.get("APP_ENV", "development")
DATABASE_URL = os.environ.get("DATABASE_URL")
if APP_ENV == "production" and not DATABASE_URL:
    raise RuntimeError("DATABASE_URL must be set in production.")

JWT_SECRET = os.environ.get("JWT_SECRET")
if APP_ENV == "production" and not JWT_SECRET:
    raise RuntimeError("JWT_SECRET must be set in production.")
JWT_SECRET = JWT_SECRET or "local-development-secret-change-me"

CORS_ORIGINS = [
    origin.strip()
    for origin in os.environ.get("CORS_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]
CORS(app, resources={r"/api/*": {"origins": CORS_ORIGINS}})
SQLITE_DATABASE = os.environ.get(
    "DATABASE_PATH",
    os.path.join(os.path.dirname(__file__), "vehicle_tracker.db"),
)


def get_db():
    if DATABASE_URL:
        return DatabaseConnection(psycopg.connect(DATABASE_URL, row_factory=dict_row), postgres=True)

    os.makedirs(os.path.dirname(os.path.abspath(SQLITE_DATABASE)), exist_ok=True)
    db = sqlite3.connect(SQLITE_DATABASE)
    db.row_factory = sqlite3.Row
    connection = DatabaseConnection(db, postgres=False)
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


class DatabaseConnection:
    def __init__(self, connection, postgres):
        self.connection = connection
        self.postgres = postgres

    def execute(self, query, parameters=()):
        if self.postgres:
            query = query.replace("?", "%s")
        return self.connection.execute(query, parameters)

    def executescript(self, script):
        for statement in script.split(";"):
            if statement.strip():
                self.execute(statement)

    def commit(self):
        self.connection.commit()

    def close(self):
        self.connection.close()


INTEGRITY_ERRORS = (sqlite3.IntegrityError, psycopg.IntegrityError)


def init_db():
    db = get_db()
    db.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS vehicles (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            registration_number TEXT NOT NULL,
            brand TEXT NOT NULL,
            model TEXT NOT NULL,
            fuel_type TEXT NOT NULL,
            purchase_date TEXT NOT NULL,
            current_odometer INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            UNIQUE(user_id, registration_number),
            FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS service_records (
            id TEXT PRIMARY KEY,
            vehicle_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            service_date TEXT NOT NULL,
            odometer_reading INTEGER NOT NULL,
            service_type TEXT NOT NULL,
            description TEXT,
            cost REAL NOT NULL,
            next_service_date TEXT,
            next_service_odometer INTEGER,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY(vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
            FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
    """)
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email)")
    db.commit()
    db.close()


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def rows_to_list(rows):
    return [dict(row) for row in rows]


def create_token(user_id, email):
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def current_user():
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        return None
    try:
        payload = jwt.decode(auth.split(" ", 1)[1], JWT_SECRET, algorithms=["HS256"])
        return payload
    except jwt.PyJWTError:
        return None


def require_user():
    user = current_user()
    if not user:
        return None, (jsonify({"error": "Unauthorized"}), 401)
    return user, None


@app.get("/")
@app.get("/api/health")
def health():
    return jsonify({"status": "ok"})


@app.post("/api/auth/signup")
def signup():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    if not email or "@" not in email:
        return jsonify({"error": "Enter a valid email address."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters."}), 400

    db = get_db()
    try:
        user_id = str(uuid.uuid4())
        db.execute("INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
                   (user_id, email, generate_password_hash(password), now_iso()))
        db.commit()
    except INTEGRITY_ERRORS:
        db.close()
        return jsonify({"error": "An account with this email already exists. Try signing in."}), 409
    db.close()
    token = create_token(user_id, email)
    return jsonify({"token": token, "user": {"id": user_id, "email": email}}), 201


@app.post("/api/auth/signin")
def signin():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    db = get_db()
    user = db.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    db.close()
    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Incorrect email or password."}), 401
    token = create_token(user["id"], user["email"])
    return jsonify({"token": token, "user": {"id": user["id"], "email": user["email"]}})


@app.get("/api/auth/session")
def session():
    user, error = require_user()
    if error:
        return error
    return jsonify({"user": {"id": user["sub"], "email": user["email"]}})


@app.get("/api/vehicles")
def vehicles():
    user, error = require_user()
    if error:
        return error
    db = get_db()
    rows = db.execute("SELECT * FROM vehicles WHERE user_id = ? ORDER BY created_at ASC", (user["sub"],)).fetchall()
    db.close()
    return jsonify(rows_to_list(rows))


@app.get("/api/vehicles/<vehicle_id>")
def vehicle(vehicle_id):
    user, error = require_user()
    if error:
        return error
    db = get_db()
    row = db.execute("SELECT * FROM vehicles WHERE id = ? AND user_id = ?", (vehicle_id, user["sub"])).fetchone()
    db.close()
    return (jsonify(dict(row)), 200) if row else (jsonify({"error": "Vehicle not found"}), 404)


@app.post("/api/vehicles")
def create_vehicle():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    now = now_iso()
    vehicle_id = str(uuid.uuid4())
    db = get_db()
    try:
        db.execute("""INSERT INTO vehicles
            (id,user_id,registration_number,brand,model,fuel_type,purchase_date,current_odometer,created_at,updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (vehicle_id, user["sub"], data["registration_number"], data["brand"], data["model"],
             data["fuel_type"], data["purchase_date"], int(data["current_odometer"]), now, now))
        db.commit()
        row = db.execute("SELECT * FROM vehicles WHERE id = ?", (vehicle_id,)).fetchone()
    except (*INTEGRITY_ERRORS, KeyError, ValueError) as exc:
        db.close()
        message = "You already have a vehicle with this registration number." if isinstance(exc, INTEGRITY_ERRORS) else "Invalid vehicle data."
        return jsonify({"error": message}), 400
    db.close()
    return jsonify(dict(row)), 201


@app.put("/api/vehicles/<vehicle_id>")
def update_vehicle(vehicle_id):
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    db = get_db()
    existing = db.execute("SELECT id FROM vehicles WHERE id = ? AND user_id = ?", (vehicle_id, user["sub"])).fetchone()
    if not existing:
        db.close()
        return jsonify({"error": "Vehicle not found"}), 404
    try:
        db.execute("""UPDATE vehicles SET registration_number=?, brand=?, model=?, fuel_type=?,
                      purchase_date=?, current_odometer=?, updated_at=? WHERE id=?""",
                   (data["registration_number"], data["brand"], data["model"], data["fuel_type"],
                    data["purchase_date"], int(data["current_odometer"]), now_iso(), vehicle_id))
        db.commit()
        row = db.execute("SELECT * FROM vehicles WHERE id=?", (vehicle_id,)).fetchone()
    except (*INTEGRITY_ERRORS, KeyError, ValueError) as exc:
        db.close()
        message = "You already have a vehicle with this registration number." if isinstance(exc, INTEGRITY_ERRORS) else "Invalid vehicle data."
        return jsonify({"error": message}), 400
    db.close()
    return jsonify(dict(row))


@app.delete("/api/vehicles/<vehicle_id>")
def delete_vehicle(vehicle_id):
    user, error = require_user()
    if error:
        return error
    db = get_db()
    result = db.execute("DELETE FROM vehicles WHERE id=? AND user_id=?", (vehicle_id, user["sub"]))
    db.commit()
    deleted = result.rowcount
    db.close()
    return ("", 204) if deleted else (jsonify({"error": "Vehicle not found"}), 404)


@app.get("/api/service-records")
def service_records():
    user, error = require_user()
    if error:
        return error
    vehicle_id = request.args.get("vehicle_id")
    db = get_db()
    if vehicle_id:
        rows = db.execute("""SELECT * FROM service_records
            WHERE user_id=? AND vehicle_id=? ORDER BY service_date DESC""", (user["sub"], vehicle_id)).fetchall()
    else:
        rows = db.execute("""SELECT sr.*, v.registration_number, v.brand, v.model, v.fuel_type,
            v.purchase_date, v.current_odometer, v.created_at AS vehicle_created_at,
            v.updated_at AS vehicle_updated_at
            FROM service_records sr JOIN vehicles v ON v.id=sr.vehicle_id
            WHERE sr.user_id=? ORDER BY sr.service_date DESC""", (user["sub"],)).fetchall()
        records = []
        for row in rows:
            record = dict(row)
            record["vehicle"] = {
                "id": record["vehicle_id"], "registration_number": record.pop("registration_number"),
                "brand": record.pop("brand"), "model": record.pop("model"), "fuel_type": record.pop("fuel_type"),
                "purchase_date": record.pop("purchase_date"), "current_odometer": record.pop("current_odometer"),
                "created_at": record.pop("vehicle_created_at"), "updated_at": record.pop("vehicle_updated_at")
            }
            records.append(record)
        db.close()
        return jsonify(records)
    db.close()
    return jsonify(rows_to_list(rows))


@app.post("/api/service-records")
def create_service_record():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    db = get_db()
    vehicle = db.execute("SELECT id FROM vehicles WHERE id=? AND user_id=?", (data.get("vehicle_id"), user["sub"])).fetchone()
    if not vehicle:
        db.close()
        return jsonify({"error": "Vehicle not found"}), 404
    record_id = str(uuid.uuid4())
    now = now_iso()
    try:
        db.execute("""INSERT INTO service_records
            (id,vehicle_id,user_id,service_date,odometer_reading,service_type,description,cost,
             next_service_date,next_service_odometer,created_at,updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (record_id, data["vehicle_id"], user["sub"], data["service_date"], int(data["odometer_reading"]),
             data["service_type"], data.get("description"), float(data["cost"]),
             data.get("next_service_date") or None, data.get("next_service_odometer") or None, now, now))
        db.commit()
        row = db.execute("SELECT * FROM service_records WHERE id=?", (record_id,)).fetchone()
    except (*INTEGRITY_ERRORS, KeyError, ValueError):
        db.close()
        return jsonify({"error": "Invalid service record data."}), 400
    db.close()
    return jsonify(dict(row)), 201


@app.put("/api/service-records/<record_id>")
def update_service_record(record_id):
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    db = get_db()
    existing = db.execute("SELECT id FROM service_records WHERE id=? AND user_id=?", (record_id, user["sub"])).fetchone()
    if not existing:
        db.close()
        return jsonify({"error": "Service record not found"}), 404
    try:
        db.execute("""UPDATE service_records SET vehicle_id=?, service_date=?, odometer_reading=?, service_type=?,
                      description=?, cost=?, next_service_date=?, next_service_odometer=?, updated_at=? WHERE id=?""",
                   (data["vehicle_id"], data["service_date"], int(data["odometer_reading"]), data["service_type"],
                    data.get("description"), float(data["cost"]), data.get("next_service_date") or None,
                    data.get("next_service_odometer") or None, now_iso(), record_id))
        db.commit()
        row = db.execute("SELECT * FROM service_records WHERE id=?", (record_id,)).fetchone()
    except (*INTEGRITY_ERRORS, KeyError, ValueError):
        db.close()
        return jsonify({"error": "Invalid service record data."}), 400
    db.close()
    return jsonify(dict(row))


@app.delete("/api/service-records/<record_id>")
def delete_service_record(record_id):
    user, error = require_user()
    if error:
        return error
    db = get_db()
    result = db.execute("DELETE FROM service_records WHERE id=? AND user_id=?", (record_id, user["sub"]))
    db.commit()
    deleted = result.rowcount
    db.close()
    return ("", 204) if deleted else (jsonify({"error": "Service record not found"}), 404)


init_db()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
