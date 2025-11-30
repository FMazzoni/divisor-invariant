# Divisor Permutation Invariant Numbers

An interactive visualization and analysis tool for **divisor-permutation-invariant numbers** - numbers where all permutations of their digits have the same number of divisors.

## What are Divisor Permutation Invariant Numbers?

A number is divisor-permutation-invariant if all permutations of its digits have the same number of divisors. For example:

- **12** and **21** both have 6 divisors → 12 is invariant
- **13** and **31** both have 2 divisors → 13 is invariant

This project provides both:

- A Python library for generating and analyzing these numbers
- An interactive web visualization with real-time exploration

## Project Structure

```text
digit-divisors/
├── src/divisor_invariant/       # Python library
│   ├── main.py                  # Core algorithms
│   └── generate_bitmap.py      # Data generation utilities
├── docs/                        # Interactive web application
│   ├── index.html               # Main HTML file
│   ├── js/                      # JavaScript modules
│   ├── css/                     # Stylesheets
│   ├── data/                    # Pre-computed data files
│   └── pyodide_module.py        # Browser-compatible Python module
├── data/                        # Generated data files
├── notebooks/                    # Jupyter notebooks for exploration
└── .github/workflows/           # CI/CD workflows
```

## Features

### Web Application (`docs/`)

- **Interactive Grid Visualization**: Explore up to 1,000,000 numbers in a zoomable, pannable grid
- **Number Investigator**: Analyze any number using Python (via Pyodide) in the browser
- **Real-time Statistics**: View counts, density, and distribution charts
- **Dark Mode**: Toggle between light and dark themes
- **Efficient Data Loading**: Uses binary bitmap format with IndexedDB caching

### Python Library (`src/divisor_invariant/`)

- Efficient divisor counting using prime factorization
- Permutation invariant checking
- Data generation tools for creating bitmap files
- Type hints and comprehensive documentation

## Installation

This project uses [uv](https://github.com/astral-sh/uv) for dependency management.

```bash
# Install dependencies (creates virtual environment automatically)
uv sync

# Install with development dependencies
uv sync --group dev

# No need to activate virtual environment - use 'uv run' instead!
```

## Usage

### Python Library

```python
from divisor_invariant import is_divisor_permutation_invariant, number_of_divisors

# Check if a number is invariant
is_invariant = is_divisor_permutation_invariant(12)  # True

# Count divisors
divisors = number_of_divisors(12)  # 6
```

### Generate Data Files

```bash
# Generate JSON data file (up to 1,000,000)
uv run generate-data

# Generate binary bitmap file (more efficient)
uv run generate-bitmap
```

### Run Web Application Locally

```bash
# Using Python
cd docs
python3 -m http.server 8000

# Using Node.js
npx http-server docs -p 8000

# Then open http://localhost:8000 in your browser
```

## Development

### Project Setup

```bash
# Clone the repository
git clone <repository-url>
cd digit-divisors

# Install all dependencies (including dev)
uv sync --group dev
```

### Running Tests

```bash
# Run tests (if you add them)
uv run pytest
```

### Code Quality

The project uses:

- **Type hints** throughout (Python 3.13+)
- **pyright** for type checking
- **Best practices** for functional and modular code

## Deployment

The web application is automatically deployed to GitHub Pages via GitHub Actions when changes are pushed to the `main` branch.

The workflow:

1. Checks out the repository
2. Uploads the `docs/` directory as a GitHub Pages artifact
3. Deploys to GitHub Pages

## Data Format

The project uses two data formats:

1. **JSON** (`divisor_permutation_invariant.json`): Sparse array of invariant numbers
2. **Binary Bitmap** (`divisor_permutation_invariant.bin`): 1 bit per number (1 = invariant, 0 = not invariant)

The bitmap format is much more efficient for large ranges and is the preferred format for the web application.

## License

[Add your license here]

## Author

Fernando Mazzoni

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
