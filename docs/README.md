# Divisor Permutation Invariant Numbers - Interactive Site

This directory contains the static website files for the Divisor Permutation Invariant Numbers visualization.

## Structure

```
docs/
├── index.html              # Main HTML file
├── css/
│   └── styles.css          # Stylesheet
├── js/
│   └── app.js              # Main JavaScript application
├── data/
│   └── divisor_permutation_invariant.json  # Pre-computed invariant numbers
└── pyodide_module.py       # Python module for Pyodide (runs in browser)
```

## GitHub Pages Setup

To deploy this site on GitHub Pages:

1. Go to your repository settings
2. Navigate to "Pages" in the sidebar
3. Under "Source", select "Deploy from a branch"
4. Choose the branch (usually `main`) and folder `/docs`
5. Click "Save"

The site will be available at `https://<username>.github.io/<repository-name>/`

## Local Development

To test locally, serve the `docs` folder with any HTTP server:

```bash
# Python
cd docs
python3 -m http.server 8000

# Node.js
npx http-server docs -p 8000
```

Then open `http://localhost:8000` in your browser.

## Features

- Interactive grid visualization (up to 500x500)
- Zoom and pan controls
- Number investigation tool using Pyodide (Python in the browser)
- Real-time statistics
- Distribution charts
