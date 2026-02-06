# Shrimp Farm CO₂ Calculator Backend

FastAPI backend service for processing shrimp farm data and calculating CO₂ emissions.

## Features

- **Feed Image Analysis**: Analyze uploaded feed images to determine feed type and calculate appropriate amounts
- **CO₂ Emissions Calculation**: Calculate lifecycle CO₂ emissions based on farm parameters
- **REST API**: Clean, documented API endpoints
- **File Upload**: Handle image uploads with validation
- **CORS Support**: Cross-origin requests enabled for frontend integration

## API Endpoints

### `GET /`
Root endpoint with API information

### `GET /health`
Health check endpoint

### `POST /analyze-feed`
Analyze feed image and calculate feeding requirements

**Parameters:**
- `image` (file): Feed image file
- `total_shrimps` (query): Total number of shrimps (default: 1,000,000)

**Returns:**
```json
{
  "feed_name": "Standard Commercial Shrimp Feed",
  "feed_amount_kg": 880.0,
  "feeding_frequency": "hourly",
  "confidence_score": 0.85
}
```

### `POST /calculate-co2`
Calculate CO₂ emissions for shrimp farm

**Parameters:**
- `image` (file): Feed image file
- `total_shrimps` (query): Total number of shrimps
- `farm_size_km2` (query): Farm size in square kilometers
- `stocking_density` (query): Stocking density (shrimp per km²)
- `culture_days` (query): Culture period in days

**Returns:**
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

## Development

### Prerequisites
- Python 3.8+
- UV package manager

### Setup

```bash
# Install dependencies
uv sync

# Run development server
uv run python main.py

# Or use uvicorn directly
uv run uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Project Structure

```
backend/
├── main.py              # FastAPI application
├── pyproject.toml       # Project configuration
├── uv.lock             # Dependency lock file
├── .python-version     # Python version specification
└── README.md           # This file
```

## Calculation Logic

### Feed Amount Calculation
Based on industry standards:
- Average shrimp weight: 22g
- Daily feed requirement: 4% of body weight
- Feed amount = (total_shrimps × avg_weight × 0.04) ÷ 1000

### CO₂ Emission Factors
- Feed production: 1.5 kg CO₂ per kg feed
- Transportation: 0.12 kg CO₂ per km (100km average)
- Energy consumption: 0.5 kg CO₂ per kWh

### Feeding Frequency
- < 100,000 shrimps: twice_per_day
- 100,000-500,000 shrimps: three_times_per_day  
- > 500,000 shrimps: hourly

## Future Enhancements

- **ML Integration**: Implement actual image recognition for feed type identification
- **Database Storage**: Store calculation results and farm data
- **Authentication**: User authentication and data isolation
- **Advanced Analytics**: Historical data analysis and optimization recommendations
- **Batch Processing**: Handle multiple image uploads and calculations