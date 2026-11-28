"""
NeoCosmos - NASA NEO Tracking Dashboard
Flask Backend - Proxies NASA APIs securely
"""

from flask import Flask, render_template, jsonify, request, abort
from flask_talisman import Talisman
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from dotenv import load_dotenv
import requests
import os
import re
from datetime import datetime, timedelta

load_dotenv()

app = Flask(__name__)

# ─────────────────────────────────────────────
# Security Config
# ─────────────────────────────────────────────

# Secret key for session security (generate a strong one in production)
app.config["SECRET_KEY"] = os.getenv("SECRET_KEY", os.urandom(32))

# Hide Flask version from response headers
app.config["SERVER_NAME"] = None

# ── Rate Limiting ──
# Prevents abuse / brute force / scraping
limiter = Limiter(
    get_remote_address,
    app=app,
    default_limits=["200 per day", "60 per hour"],
    storage_uri="memory://",
)

# ── Security Headers (Flask-Talisman) ──
# Adds: HSTS, X-Frame-Options, X-Content-Type-Options,
#       X-XSS-Protection, Referrer-Policy, CSP
csp = {
    "default-src": ["'self'"],
    "script-src":  ["'self'", "'unsafe-inline'"],   # needed for inline Jinja2 vars
    "style-src":   ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    "font-src":    ["'self'", "https://fonts.gstatic.com"],
    "img-src":     ["'self'", "data:", "https://apod.nasa.gov", "https://img.youtube.com"],
    "connect-src": ["'self'"],
    "frame-src":   ["'none'"],
    "object-src":  ["'none'"],
}

Talisman(
    app,
    content_security_policy=csp,
    force_https=False,
    strict_transport_security=False,
    frame_options="DENY",
    referrer_policy="strict-origin-when-cross-origin",
)

NASA_API_KEY  = os.getenv("NASA_API_KEY", "DEMO_KEY")
NASA_BASE_URL = "https://api.nasa.gov"
DATE_PATTERN  = re.compile(r"^\d{4}-\d{2}-\d{2}$")   # YYYY-MM-DD validator


# ─────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────
def validate_date(date_str):
    """Validate a YYYY-MM-DD string. Returns the string or raises 400."""
    if not DATE_PATTERN.match(date_str):
        abort(400, description="Invalid date format. Use YYYY-MM-DD.")
    try:
        datetime.strptime(date_str, "%Y-%m-%d")
    except ValueError:
        abort(400, description="Invalid date value.")
    return date_str


def validate_asteroid_id(asteroid_id):
    """Allow only numeric asteroid IDs."""
    if not re.match(r"^\d{1,10}$", asteroid_id):
        abort(400, description="Invalid asteroid ID.")
    return asteroid_id


def nasa_get(endpoint, params=None):
    """Call a NASA API endpoint, inject API key, and return parsed JSON."""
    if params is None:
        params = {}
    params["api_key"] = NASA_API_KEY
    try:
        response = requests.get(
            f"{NASA_BASE_URL}{endpoint}",
            params=params,
            timeout=10,
            headers={"User-Agent": "NeoCosmos/1.0"},
        )
        response.raise_for_status()
        return response.json()
    except requests.exceptions.Timeout:
        abort(504, description="NASA API timed out. Try again shortly.")
    except requests.exceptions.HTTPError as e:
        abort(502, description=f"NASA API error: {e.response.status_code}")
    except requests.exceptions.RequestException:
        abort(502, description="Could not reach NASA API.")


# ─────────────────────────────────────────────
# Page Routes
# ─────────────────────────────────────────────
@app.route("/")
@limiter.limit("60 per minute")
def index():
    return render_template("index.html")


@app.route("/asteroid/<asteroid_id>")
@limiter.limit("30 per minute")
def asteroid_detail(asteroid_id):
    validate_asteroid_id(asteroid_id)
    return render_template("asteroid_detail.html", asteroid_id=asteroid_id)


# ─────────────────────────────────────────────
# API Routes
# ─────────────────────────────────────────────
@app.route("/api/neo/feed")
@limiter.limit("20 per minute")
def neo_feed():
    today      = datetime.today()
    start_date = validate_date(request.args.get("start_date", today.strftime("%Y-%m-%d")))
    end_date   = validate_date(request.args.get("end_date",   (today + timedelta(days=7)).strftime("%Y-%m-%d")))

    # Prevent date range > 7 days (NASA API limit)
    delta = (datetime.strptime(end_date, "%Y-%m-%d") - datetime.strptime(start_date, "%Y-%m-%d")).days
    if delta < 0 or delta > 7:
        abort(400, description="Date range must be between 1 and 7 days.")

    data      = nasa_get("/neo/rest/v1/feed", {"start_date": start_date, "end_date": end_date})
    asteroids = []

    for date, objects in data.get("near_earth_objects", {}).items():
        for obj in objects:
            ca = obj["close_approach_data"][0] if obj["close_approach_data"] else {}
            asteroids.append({
                "id":                  obj["id"],
                "name":                obj["name"],
                "date":                date,
                "is_hazardous":        obj["is_potentially_hazardous_asteroid"],
                "diameter_min_km":     round(obj["estimated_diameter"]["kilometers"]["estimated_diameter_min"], 3),
                "diameter_max_km":     round(obj["estimated_diameter"]["kilometers"]["estimated_diameter_max"], 3),
                "miss_distance_km":    round(float(ca.get("miss_distance", {}).get("kilometers", 0))),
                "velocity_kmh":        round(float(ca.get("relative_velocity", {}).get("kilometers_per_hour", 0))),
                "close_approach_date": ca.get("close_approach_date", date),
                "nasa_jpl_url":        obj.get("nasa_jpl_url", ""),
            })

    asteroids.sort(key=lambda x: x["miss_distance_km"])
    return jsonify({
        "element_count": data.get("element_count", 0),
        "start_date":    start_date,
        "end_date":      end_date,
        "asteroids":     asteroids,
    })


@app.route("/api/neo/<asteroid_id>")
@limiter.limit("20 per minute")
def neo_detail(asteroid_id):
    validate_asteroid_id(asteroid_id)
    return jsonify(nasa_get(f"/neo/rest/v1/neo/{asteroid_id}"))


@app.route("/api/apod")
@limiter.limit("20 per minute")
def apod():
    params = {"thumbs": "True"}
    date   = request.args.get("date")
    if date:
        validate_date(date)
        params["date"] = date
    return jsonify(nasa_get("/planetary/apod", params))


@app.route("/api/stats")
@limiter.limit("10 per minute")
def neo_stats():
    return jsonify(nasa_get("/neo/rest/v1/stats"))


# ─────────────────────────────────────────────
# Error Handlers (never expose internals)
# ─────────────────────────────────────────────
@app.errorhandler(400)
def bad_request(e):
    return jsonify({"error": "Bad request", "message": str(e.description)}), 400

@app.errorhandler(404)
def not_found(e):
    return jsonify({"error": "Not found"}), 404

@app.errorhandler(429)
def rate_limited(e):
    return jsonify({"error": "Too many requests. Slow down!"}), 429

@app.errorhandler(500)
def server_error(e):
    return jsonify({"error": "Internal server error"}), 500

@app.errorhandler(502)
def bad_gateway(e):
    return jsonify({"error": "Bad gateway", "message": str(e.description)}), 502

@app.errorhandler(504)
def gateway_timeout(e):
    return jsonify({"error": "Gateway timeout", "message": str(e.description)}), 504


if __name__ == "__main__":
    debug = os.getenv("FLASK_DEBUG", "true").lower() == "true"
    app.run(debug=debug, port=5000)

