# BigQuery Release Notes Hub 🚀

A premium, responsive tech dashboard built with Python Flask and plain vanilla HTML, CSS, and JavaScript. It aggregates the live Google Cloud BigQuery release notes feed, parses individual updates, and provides a utility to customize, trim, and share specific updates directly on X (Twitter).

---

## 🌟 Key Features

* **Real-Time Feed & Caching**: Fetches the official [BigQuery Release Notes Atom Feed](https://docs.cloud.google.com/feeds/bigquery-release-notes.xml) dynamically. Features in-memory caching with a 5-minute TTL to reduce feed loading overhead.
* **Instant Feed Sync**: A clean refresh button with a smooth spin animation bypasses cache parameters to pull direct updates (`/api/releases?refresh=true`).
* **Visual Categorization**: Auto-parses raw release notes HTML into separate, structured sub-items categorized by type:
  * 🟢 **Feature**: New features and capabilities.
  * 🟡 **Change**: Functional modifications and shifts.
  * 🔴 **Deprecated**: Deprecated endpoints or drivers.
  * 🟣 **Known Issue**: Temporary operational blockades.
  * 🔵 **General**: Standard updates and improvements.
* **Live Filtering & Fuzzy Search**: Responsive filters and dynamic sidebar counters filter updates by category or text queries instantly.
* **Interactive Selection & X/Twitter Composer**:
  * Highlight any single or multiple updates to queue them for sharing.
  * Launches an interactive tweet editing modal.
  * **Circular Character Indicator**: Responsive SVG ring mapping character usage against the 280-character limit.
  * **Hashtag Injector Chips**: Quickly insert popular hashtags (`#BigQuery`, `#GoogleCloud`, `#GCP`, `#DataAnalytics`).
  * **Smart Shorten**: Algorithms automatically clip the description to fit within Twitter's character budget while keeping titles, URLs, and hashtags intact.

---

## 📂 File Architecture

```text
bq_release_viewer/
│
├── app.py                # Python Flask app containing the feed parser & API endpoints
├── README.md             # Project documentation (this file)
│
├── templates/
│   └── index.html        # Main HTML layout, search controls, and composer modal
│
└── static/
    ├── css/
    │   └── style.css     # Premium dark-mode styling variables, grids, and animations
    └── js/
        └── app.js        # Controller tracking feed render, selections, and Tweet intent
```

---

## 🛠️ Installation & Getting Started

### Prerequisites

Ensure you have Python 3.8+ installed on your system.

### 1. Install Dependencies

Install the lightweight Flask dependency (XML parsing utilizes standard library modules):

```bash
pip install Flask
```

### 2. Run the Application

Navigate to the project directory and start the Flask web server:

```bash
python app.py
```

### 3. Open in Browser

Open your favorite web browser and visit the local dashboard:

```text
http://127.0.0.1:5000
```

---

## 🎨 Design Systems & Aesthetic

* **Typography**: Outfitted with *Outfit* (Google Fonts) for modern, geometric headers and *Inter* for legible body copy.
* **Visual Theme**: Deep space tech theme with dark slate cards (`#151d30`), glowing active borders (`#1a73e8`), and soft transition micro-animations.
* **Responsive Layout**: Designed with a multi-column CSS Grid layout that cascades down into a clean single-column display on tablet and mobile viewports.
