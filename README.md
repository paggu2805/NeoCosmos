# ☄️ AstroAlert — Real-Time NEO Tracking Dashboard

> A Flask-powered web dashboard that tracks Near-Earth Objects (asteroids) using **NASA's NeoWs API**, with daily space imagery from the **NASA APOD API**.

![Python](https://img.shields.io/badge/Python-3.10+-blue) ![Flask](https://img.shields.io/badge/Flask-3.0-green) ![NASA API](https://img.shields.io/badge/NASA-Open%20APIs-red)

---

## 🚀 Features
- 🪨 **Live NEO Feed** — Asteroids approaching Earth this week, sorted by miss distance
- ☠️ **Hazard Indicators** — Colour-coded cards for potentially hazardous asteroids
- 📅 **Date Picker** — Browse any week's asteroid data
- 🔎 **Asteroid Detail Page** — Diameter, velocity, orbit class, full close-approach history
- 🌌 **APOD Hero** — Daily NASA space photo as the dashboard background
- 📊 **Global Stats** — Total NEO count, hazardous count from NASA

---

## 🛠️ Tech Stack
| Layer | Technology |
|---|---|
| Backend | Python + Flask |
| Frontend | HTML5 + CSS3 + Vanilla JS |
| APIs | NASA NeoWs + NASA APOD |
| Config | python-dotenv |

---

## ⚡ Quick Start

### 1. Clone & enter the project
```bash
git clone https://github.com/YOUR_USERNAME/AstroAlert.git
cd AstroAlert
```

### 2. Create a virtual environment
```bash
python -m venv venv
venv\Scripts\activate      # Windows
source venv/bin/activate   # Mac/Linux
```

### 3. Install dependencies
```bash
pip install -r requirements.txt
```

### 4. Set up your NASA API key
```bash
# Copy the example env file
copy .env.example .env     # Windows
cp .env.example .env       # Mac/Linux

# Then edit .env and paste your API key:
# Get a free key at: https://api.nasa.gov/
NASA_API_KEY=your_key_here
```

### 5. Run the app
```bash
python app.py
```

Open your browser at **http://localhost:5000** 🚀

---

## 📁 Project Structure
```
AstroAlert/
├── app.py                  # Flask app + API proxy routes
├── requirements.txt        # Python dependencies
├── .env                    # Your API key (not committed)
├── .env.example            # Template for .env
├── .gitignore
├── templates/
│   ├── base.html           # Shared layout (navbar, footer)
│   ├── index.html          # Dashboard home page
│   └── asteroid_detail.html# Single asteroid detail page
└── static/
    ├── css/style.css       # Dark space theme styles
    └── js/main.js          # API calls + dynamic rendering
```

---

## 🔌 NASA APIs Used
| API | Endpoint | Purpose |
|---|---|---|
| **NeoWs** | `/neo/rest/v1/feed` | Asteroid feed for a date range |
| **NeoWs** | `/neo/rest/v1/neo/{id}` | Single asteroid detail |
| **NeoWs** | `/neo/rest/v1/stats` | Global NEO stats |
| **APOD** | `/planetary/apod` | Astronomy Picture of the Day |

---

## 🗺️ Roadmap (Next Steps)
- [ ] Add Chart.js visualizations (miss distance timeline)
- [ ] Email/SMS alerts for hazardous asteroids (Twilio)
- [ ] Deploy to Render / Railway / AWS EC2
- [ ] Add Docker + docker-compose

---

## 📄 License
MIT — Free to use and build upon.
