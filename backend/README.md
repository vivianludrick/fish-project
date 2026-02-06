# Shrimp Farm CO₂ Calculator Backend

A FastAPI backend service for processing shrimp farm data and calculating CO₂ emissions. This application helps shrimp farm operators understand their environmental impact by analyzing feed requirements and calculating carbon emissions throughout the farming lifecycle.

## Table of Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Running the Application](#running-the-application)
- [API Documentation](#api-documentation)
- [Calculation Logic](#calculation-logic)
- [Project Structure](#project-structure)
- [Development](#development)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Future Enhancements](#future-enhancements)

## Features

- **Feed Image Analysis**: Upload and analyze feed images to determine feed type and calculate appropriate daily amounts
  - **OCR-Based Detection**: Uses Tesseract OCR to extract text from feed packaging
  - **Intelligent Matching**: Fuzzy string matching to identify feed brands from extracted text
  - **Pre-configured Database**: Includes popular shrimp feed brands (CP, Higashimaru, Cargill, Grobest, etc.)
- **CO₂ Emissions Calculation**: Calculate comprehensive lifecycle CO₂ emissions including feed production, transportation, and energy consumption
- **REST API**: Clean, well-documented API endpoints with automatic OpenAPI/Swagger documentation
- **File Upload Handling**: Secure image upload with validation and automatic cleanup
- **CORS Support**: Cross-origin requests enabled for seamless frontend integration
- **Input Validation**: Comprehensive request validation using Pydantic models
- **Error Handling**: Robust error handling with descriptive error messages

## Technology Stack

- **Framework**: [FastAPI](https://fastapi.tiangolo.com/) v0.128.3+ - Modern, fast web framework for building APIs
- **ASGI Server**: [Uvicorn](https://www.uvicorn.org/) v0.40.0+ - Lightning-fast ASGI server implementation
- **File Upload**: [python-multipart](https://github.com/andrew-d/python-multipart) v0.0.22+ - Multipart form data parsing
- **Data Validation**: [Pydantic](https://docs.pydantic.dev/) - Built-in with FastAPI for data validation
- **OCR Engine**: [Tesseract OCR](https://github.com/tesseract-ocr/tesseract) via pytesseract - Text extraction from images
- **Image Processing**: [Pillow](https://pillow.readthedocs.io/) - Python Imaging Library for image handling
- **Package Manager**: [UV](https://github.com/astral-sh/uv) - Ultra-fast Python package installer and resolver
- **Python Version**: 3.12+

## Prerequisites

- **Python 3.12 or higher**: This project requires Python 3.12+
- **UV Package Manager**: Fast Python package installer and resolver
- **Tesseract OCR** (Optional): For feed brand detection from images

### Installing UV

UV is an extremely fast Python package installer and resolver written in Rust. It's used as a replacement for pip and pip-tools.

```bash
# macOS/Linux
curl -LsSf https://astral.sh/uv/install.sh | sh

# Windows (PowerShell)
powershell -c "irm https://astral.sh/uv/install.ps1 | iex"

# Using pip (alternative)
pip install uv
```

For more installation options, visit: https://github.com/astral-sh/uv

### Installing Tesseract OCR (Optional, for Feed Detection)

Tesseract OCR is required for automatic feed brand detection from images. The application will work without it (using placeholder feed names), but installing it enables the full OCR-based detection feature.

**Ubuntu/Debian:**
```bash
sudo apt-get update
sudo apt-get install tesseract-ocr
```

**macOS (Homebrew):**
```bash
brew install tesseract
```

**Windows:**
Download and install from: https://github.com/UB-Mannheim/tesseract/wiki

**Verify installation:**
```bash
tesseract --version
```

## Installation

1. **Clone the repository**:
```bash
cd /path/to/fish-project/backend
```

2. **Install dependencies using UV**:
```bash
# UV will automatically create a virtual environment and install all dependencies
uv sync
```

This command reads `pyproject.toml` and installs all required packages in an isolated virtual environment.

**Note:** If you installed Tesseract OCR, the application will automatically use OCR-based feed detection. If not, it will fall back to placeholder feed names.

## Running the Application

### Development Server

**Option 1: Using Python directly** (recommended for development):
```bash
uv run python main.py
```

**Option 2: Using Uvicorn with hot reload**:
```bash
uv run uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at:
- **API Base**: http://localhost:8000
- **Interactive Docs (Swagger)**: http://localhost:8000/docs
- **Alternative Docs (ReDoc)**: http://localhost:8000/redoc

### Production Server

For production deployment, use Uvicorn without reload:
```bash
uv run uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4
```

## API Documentation

### Base URL
```
http://localhost:8000
```

### Endpoints Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Root endpoint with API information |
| GET | `/health` | Health check endpoint |
| POST | `/analyze-feed` | Analyze feed image and calculate requirements |
| POST | `/calculate-co2` | Calculate comprehensive CO₂ emissions |

---

### `GET /`
**Root endpoint** - Returns API information and available endpoints

**Response:**
```json
{
  "message": "Shrimp Farm CO₂ Calculator API",
  "version": "1.0.0",
  "endpoints": {
    "analyze_feed": "/analyze-feed",
    "calculate_co2": "/calculate-co2",
    "health": "/health"
  }
}
```

---

### `GET /health`
**Health check endpoint** - Used for monitoring and load balancer health checks

**Response:**
```json
{
  "status": "healthy"
}
```

---

### `POST /analyze-feed`
**Analyze feed image** and calculate feeding requirements based on shrimp population

**Content-Type:** `multipart/form-data`

**Parameters:**
| Name | Type | Location | Required | Default | Description |
|------|------|----------|----------|---------|-------------|
| `image` | File | Form | Yes | - | Feed image file (JPEG, PNG, etc.) |
| `total_shrimps` | Integer | Query | No | 1,000,000 | Total number of shrimps in the farm |

**Success Response (200):**
```json
{
  "feed_name": "Standard Commercial Shrimp Feed",
  "feed_amount_kg": 880.0,
  "feeding_frequency": "hourly",
  "confidence_score": 0.85
}
```

**Error Responses:**
- `400 Bad Request`: File is not an image
- `500 Internal Server Error`: Error processing image

**Example using cURL:**
```bash
curl -X POST "http://localhost:8000/analyze-feed?total_shrimps=1000000" \
  -H "accept: application/json" \
  -H "Content-Type: multipart/form-data" \
  -F "image=@/path/to/feed_image.jpg"
```

---

### `POST /calculate-co2`
**Calculate CO₂ emissions** for the entire shrimp farming lifecycle

**Content-Type:** `multipart/form-data`

**Parameters:**
| Name | Type | Location | Required | Default | Description |
|------|------|----------|----------|---------|-------------|
| `image` | File | Form | Yes | - | Feed image file |
| `total_shrimps` | Integer | Query | No | 1,000,000 | Total number of shrimps |
| `farm_size_km2` | Float | Query | No | 0.025 | Farm size in square kilometers |
| `stocking_density` | Integer | Query | No | 40,000,000 | Stocking density (shrimp per km²) |
| `culture_days` | Integer | Query | No | 120 | Culture period in days |

**Success Response (200):**
```json
{
  "total_shrimps": 1000000,
  "feed_analysis": {
    "feed_name": "Standard Commercial Shrimp Feed",
    "feed_amount_kg": 880.0,
    "feeding_frequency": "hourly",
    "confidence_score": 0.85
  },
  "estimated_daily_feed_kg": 880.0,
  "estimated_total_feed_kg": 105600.0,
  "co2_emissions_kg": 158400.0
}
```

**Error Responses:**
- `400 Bad Request`: Invalid parameters (negative values, non-image file)
- `500 Internal Server Error`: Error processing request

**Example using cURL:**
```bash
curl -X POST "http://localhost:8000/calculate-co2?total_shrimps=1000000&farm_size_km2=0.025&stocking_density=40000000&culture_days=120" \
  -H "accept: application/json" \
  -H "Content-Type: multipart/form-data" \
  -F "image=@/path/to/feed_image.jpg"
```

**Example using Python:**
```python
import requests

url = "http://localhost:8000/calculate-co2"
params = {
    "total_shrimps": 1000000,
    "farm_size_km2": 0.025,
    "stocking_density": 40000000,
    "culture_days": 120
}
files = {"image": open("feed_image.jpg", "rb")}

response = requests.post(url, params=params, files=files)
print(response.json())
```

## Calculation Logic

### Feed Amount Calculation

Based on aquaculture industry standards for shrimp farming:

**Formula:**
```
Daily Feed (kg) = (Total Shrimps × Average Weight × Daily Feed %) ÷ 1000
```

**Constants:**
- **Average shrimp weight**: 22 grams (harvest weight)
- **Daily feed requirement**: 4% of body weight
- **Conversion factor**: Divide by 1000 to convert grams to kilograms

**Example:**
```
1,000,000 shrimps × 22g × 0.04 ÷ 1000 = 880 kg/day
```

### Feeding Frequency Logic

Feeding frequency is determined by farm size and operational capacity:

| Shrimp Count | Feeding Frequency | Rationale |
|--------------|-------------------|-----------|
| < 100,000 | Twice per day | Small farms, manual feeding |
| 100,000 - 500,000 | Three times per day | Medium farms, semi-automated |
| > 500,000 | Hourly | Large farms, automated systems |

### CO₂ Emission Calculation

The system calculates emissions from three primary sources:

#### 1. Feed Production Emissions
```
Feed Emissions = Total Feed (kg) × 1.5 kg CO₂/kg feed
```
- **Factor**: 1.5 kg CO₂ per kg of feed produced
- **Includes**: Manufacturing, processing, packaging

#### 2. Transportation Emissions
```
Transport Emissions = Distance (km) × 0.12 kg CO₂/km
```
- **Factor**: 0.12 kg CO₂ per km
- **Default distance**: 100 km (average supply chain)

#### 3. Energy Consumption Emissions
```
Energy Emissions = Total kWh × 0.5 kg CO₂/kWh
```

**Energy calculation breakdown:**
1. Calculate total biomass: `(Total Shrimps × 22g) ÷ 1000`
2. Calculate required horsepower: `Biomass ÷ 450 kg per HP`
3. Convert to kilowatts: `HP × 0.75`
4. Calculate daily usage: `kW × 14 hours/day`
5. Calculate total usage: `Daily kWh × Culture Days × 1.15` (15% overhead)

**Industry Standards Used:**
- 1 HP aerator per 450 kg of shrimp biomass
- 14 hours of aeration per day
- 15% overhead for pumps and other equipment

### Total Emissions Formula
```
Total CO₂ = Feed Emissions + Transport Emissions + Energy Emissions
```

## Project Structure

```
backend/
├── main.py              # FastAPI application entry point
│                        # Contains all API endpoints, business logic, and data models
│
├── feed_detector.py     # Feed detection module with OCR functionality
│                        # Extracts text from images and matches to feed brands
│
├── pyproject.toml       # Project configuration and dependencies (UV format)
│                        # Defines project metadata and required packages
│
├── uv.lock             # Dependency lock file (automatically generated)
│                        # Ensures reproducible installations
│
├── .python-version     # Python version specification (3.12)
│                        # Used by UV and pyenv for version management
│
├── .venv/              # Virtual environment (created by UV)
│                        # Contains all installed packages
│
├── uploads/            # Temporary storage for uploaded images
│                        # Files are automatically cleaned up after processing
│
├── README.md           # This file
│
└── FEED_DETECTION.md   # Detailed documentation for feed detection module
```

### Data Models (Pydantic)

**FeedAnalysisResult**: Feed analysis response structure
- `feed_name`: String - Identified feed type (via OCR or placeholder)
- `feed_amount_kg`: Float - Daily feed requirement in kg
- `feeding_frequency`: String - Recommended feeding schedule
- `confidence_score`: Optional[Float] - OCR detection confidence (0-1)

**ShrimpFarmData**: Farm parameters input model
- `total_shrimps`: Integer - Total shrimp population
- `farm_size_km2`: Float - Farm area in square kilometers
- `stocking_density`: Integer - Shrimp per square kilometer
- `culture_days`: Integer - Farming period duration

**CO2CalculationResponse**: Complete emissions calculation
- `total_shrimps`: Integer - Input shrimp count
- `feed_analysis`: FeedAnalysisResult - Feed details
- `estimated_daily_feed_kg`: Float - Daily feed usage
- `estimated_total_feed_kg`: Float - Total feed for culture period
- `co2_emissions_kg`: Optional[Float] - Total CO₂ emissions

## Feed Detection System

The application includes an OCR-based feed detection system that can identify shrimp feed brands from images. For detailed documentation, see [FEED_DETECTION.md](FEED_DETECTION.md).

### Supported Feed Brands

The system can recognize the following brands:
- CP Shrimp Feed (Charoen Pokphand)
- Higashimaru Shrimp Feed
- Cargill Shrimp Feed
- Grobest Shrimp Feed
- BernAqua Shrimp Feed
- Uni-President Shrimp Feed
- Standard Commercial Shrimp Feed (fallback)

### How It Works

1. **Image Upload**: User uploads a photo of the feed bag/package
2. **Text Extraction**: Tesseract OCR extracts all text from the image
3. **Fuzzy Matching**: The system matches extracted text against a database of known feed brands using keyword matching and similarity scoring
4. **Confidence Score**: Returns a confidence score (0-1) indicating match quality
5. **Fallback**: If no match is found or OCR is unavailable, uses "Standard Commercial Shrimp Feed"

### Adding Custom Feed Brands

```python
from feed_detector import FeedDetector

detector = FeedDetector()
detector.add_feed_to_database(
    feed_name="Custom Brand Feed",
    keywords=["custom", "brand", "custom brand"],
    variations=["Custom Premium", "Custom Ultra"],
    protein_range=(35, 42),
    description="Custom Brand High-Quality Feed"
)
```

## Development

### Working with UV

UV is a next-generation Python package manager that's significantly faster than pip:

**Install/Update dependencies:**
```bash
uv sync                    # Install all dependencies from pyproject.toml
uv sync --upgrade          # Update all dependencies to latest versions
```

**Add new dependencies:**
```bash
uv add <package-name>      # Add a new package
uv add --dev <package>     # Add a development dependency
```

**Run commands in the virtual environment:**
```bash
uv run python main.py      # Run Python scripts
uv run pytest              # Run tests
uv run black .             # Run formatters
```

### Code Style and Formatting

This project follows PEP 8 style guidelines. Consider adding:

```bash
# Add development tools
uv add --dev black         # Code formatter
uv add --dev ruff          # Fast linter
uv add --dev mypy          # Type checker

# Format code
uv run black .

# Lint code
uv run ruff check .

# Type check
uv run mypy main.py
```

### Interactive API Documentation

FastAPI automatically generates interactive API documentation:

- **Swagger UI**: http://localhost:8000/docs
  - Test endpoints directly in the browser
  - View request/response schemas
  - Download OpenAPI specification

- **ReDoc**: http://localhost:8000/redoc
  - Alternative documentation interface
  - Better for reading and reference

## Testing

### Manual Testing with cURL

**Test health endpoint:**
```bash
curl http://localhost:8000/health
```

**Test feed analysis:**
```bash
curl -X POST "http://localhost:8000/analyze-feed?total_shrimps=500000" \
  -F "image=@test_feed.jpg"
```

**Test CO₂ calculation:**
```bash
curl -X POST "http://localhost:8000/calculate-co2?total_shrimps=1000000&culture_days=120" \
  -F "image=@test_feed.jpg"
```

### Testing with Python

```python
import requests

# Health check
response = requests.get("http://localhost:8000/health")
print(response.json())

# Feed analysis
with open("feed_image.jpg", "rb") as f:
    files = {"image": f}
    params = {"total_shrimps": 1000000}
    response = requests.post(
        "http://localhost:8000/analyze-feed",
        params=params,
        files=files
    )
    print(response.json())
```

### Adding Unit Tests

To add proper testing:

```bash
# Install pytest
uv add --dev pytest pytest-asyncio httpx

# Create tests directory
mkdir tests
```

## Troubleshooting

### Common Issues

**Issue: Port 8000 already in use**
```bash
# Solution 1: Use a different port
uv run uvicorn main:app --port 8001

# Solution 2: Kill process using port 8000
lsof -ti:8000 | xargs kill -9
```

**Issue: Module not found errors**
```bash
# Ensure dependencies are installed
uv sync

# Verify virtual environment
uv run python -c "import fastapi; print(fastapi.__version__)"
```

**Issue: CORS errors from frontend**
```bash
# Check that your frontend URL is in the allowed origins list
# Edit main.py lines 24-27 to add your frontend URL
```

**Issue: Image upload fails**
```bash
# Ensure uploads directory exists and has write permissions
mkdir -p uploads
chmod 755 uploads
```

**Issue: UV command not found**
```bash
# Reinstall UV
curl -LsSf https://astral.sh/uv/install.sh | sh

# Or add UV to PATH
export PATH="$HOME/.cargo/bin:$PATH"
```

### File Upload Limits

- **Max file size**: Controlled by FastAPI (default: unlimited)
- **Accepted formats**: All image types (image/*)
- **Storage**: Temporary files are automatically deleted after processing

To add file size limits:
```python
# In main.py
app.add_middleware(
    RequestSizeLimitMiddleware,
    max_request_size=10_000_000  # 10MB limit
)
```

## Future Enhancements

### Planned Features

- **ML Integration**: 
  - Implement actual computer vision for feed type identification
  - Train model on various commercial feed brands
  - Support multiple feed types with different nutritional profiles

- **Database Storage**: 
  - Persist calculation results using PostgreSQL or MongoDB
  - Store historical farm data for trend analysis
  - Enable farm comparison and benchmarking

- **Authentication & Authorization**: 
  - User authentication with JWT tokens
  - Multi-tenant data isolation
  - Role-based access control (farm owner, analyst, admin)

- **Advanced Analytics**: 
  - Historical data visualization
  - Optimization recommendations
  - Predictive modeling for emissions reduction
  - Export reports in PDF/Excel format

- **Batch Processing**: 
  - Handle multiple image uploads simultaneously
  - Bulk calculation endpoints
  - Async task processing with Celery

- **Real-time Monitoring**:
  - WebSocket support for live data streams
  - Integration with IoT sensors
  - Real-time emission tracking dashboard

- **Geospatial Features**:
  - Map integration for farm location
  - Regional emission comparisons
  - Transport distance optimization

### Contributing

Contributions are welcome! Areas where help is needed:
- ML model training for feed recognition
- Unit and integration tests
- Performance optimization
- Documentation improvements
- Frontend integration examples

---

## License

[Add your license information here]

## Contact

[Add contact information or links to issue tracker]

---

**Version**: 1.0.0  
**Last Updated**: February 2026  
**Maintained By**: [Your team/organization name]
