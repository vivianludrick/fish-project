"""
Shrimp Farm CO₂ Calculator Backend API

FastAPI application for processing shrimp farm data and calculating CO₂ emissions.
This backend handles image processing, feed analysis, and emission calculations.
"""

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import os
from pathlib import Path

# Import feed detection module
try:
    from feed_detector import detect_feed_from_image as _detect_feed_from_image

    FEED_DETECTION_ENABLED = True
    detect_feed_from_image = _detect_feed_from_image
except ImportError:
    # If OCR dependencies are not installed, fall back to placeholder
    FEED_DETECTION_ENABLED = False
    detect_feed_from_image = None  # type: ignore
    print(
        "Warning: Feed detection module dependencies not installed. Using placeholder."
    )
    print("To enable OCR-based feed detection, install: uv add pytesseract pillow")

app = FastAPI(
    title="Shrimp Farm CO₂ Calculator API",
    description="Backend API for processing shrimp farm data and calculating CO₂ emissions",
    version="1.0.0",
)

# Enable CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
    ],  # Vite default ports
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class FeedAnalysisResult(BaseModel):
    """Model for feed analysis results"""

    feed_name: str
    feed_amount_kg: float
    feeding_frequency: str
    confidence_score: Optional[float] = None


class ShrimpFarmData(BaseModel):
    """Model for shrimp farm data"""

    total_shrimps: int
    farm_size_km2: float
    stocking_density: int
    culture_days: int


class CO2CalculationResponse(BaseModel):
    """Model for CO₂ calculation response"""

    total_shrimps: int
    feed_analysis: FeedAnalysisResult
    estimated_daily_feed_kg: float
    estimated_total_feed_kg: float
    co2_emissions_kg: Optional[float] = None


def analyze_feed_image(image_path: str, total_shrimps: int) -> FeedAnalysisResult:
    """
    Analyze feed image to determine feed type and calculate appropriate amount.

    Args:
        image_path: Path to the uploaded feed image
        total_shrimps: Total number of shrimps in the farm

    Returns:
        FeedAnalysisResult with feed details and calculated amounts
    """
    # Use OCR-based feed detection if available
    feed_name, confidence_score = get_feed_name_from_image(image_path)

    # Calculate feed amount based on shrimp count and standard feeding rates
    # Based on industry standards: 3-5% of body weight per day
    avg_shrimp_weight_g = 22  # From frontend constants
    daily_feed_percentage = 0.04  # 4% of body weight per day

    total_biomass_kg = (total_shrimps * avg_shrimp_weight_g) / 1000
    daily_feed_kg = total_biomass_kg * daily_feed_percentage

    # Determine feeding frequency based on farm size and shrimp count
    if total_shrimps < 100000:
        feeding_frequency = "twice_per_day"
    elif total_shrimps < 500000:
        feeding_frequency = "three_times_per_day"
    else:
        feeding_frequency = "hourly"

    return FeedAnalysisResult(
        feed_name=feed_name,
        feed_amount_kg=round(daily_feed_kg, 2),
        feeding_frequency=feeding_frequency,
        confidence_score=confidence_score,
    )


def get_feed_name_from_image(image_path: str) -> tuple[str, float]:
    """
    Identify feed type from image using OCR.

    Args:
        image_path: Path to the feed image

    Returns:
        Tuple of (feed_name, confidence_score)
    """
    if FEED_DETECTION_ENABLED:
        try:
            # Use OCR-based detection
            result = detect_feed_from_image(image_path, ocr_engine="pytesseract")
            return (result["feed_name"], result["confidence_score"])
        except Exception as e:
            print(f"Error during feed detection: {e}")
            # Fall back to placeholder
            return ("Standard Commercial Shrimp Feed", 0.5)
    else:
        # Return placeholder if OCR not available
        return ("Standard Commercial Shrimp Feed", 0.5)


def calculate_co2_emissions(
    total_shrimps: int, feed_analysis: FeedAnalysisResult, culture_days: int
) -> float:
    """
    Calculate CO₂ emissions based on feed usage and farm parameters.

    Args:
        total_shrimps: Total number of shrimps
        feed_analysis: Feed analysis results
        culture_days: Duration of culture period

    Returns:
        Total CO₂ emissions in kg
    """
    # CO₂ emission factors (kg CO2 per unit)
    CO2_FACTORS = {
        "feed_production": 1.5,  # kg CO2 per kg of feed
        "transport": 0.12,  # kg CO2 per km (average)
        "energy": 0.5,  # kg CO2 per kWh
    }

    # Calculate total feed for the entire culture period
    total_feed_kg = feed_analysis.feed_amount_kg * culture_days

    # Calculate emissions from feed production
    feed_emissions = total_feed_kg * CO2_FACTORS["feed_production"]

    # Add transportation emissions (assume 100km average transport distance)
    transport_emissions = 100 * CO2_FACTORS["transport"]

    # Calculate energy emissions (based on farm size and aeration needs)
    # Using industry standard: 1 HP per 450 kg biomass
    avg_shrimp_weight_g = 22
    total_biomass_kg = (total_shrimps * avg_shrimp_weight_g) / 1000
    required_hp = total_biomass_kg / 450
    power_kw = required_hp * 0.75  # Convert HP to kW
    daily_kwh = power_kw * 14  # 14 hours of aeration per day
    total_kwh = daily_kwh * culture_days * 1.15  # 15% overhead

    energy_emissions = total_kwh * CO2_FACTORS["energy"]

    total_emissions = feed_emissions + transport_emissions + energy_emissions

    return round(total_emissions, 2)


@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "message": "Shrimp Farm CO₂ Calculator API",
        "version": "1.0.0",
        "endpoints": {
            "analyze_feed": "/analyze-feed",
            "calculate_co2": "/calculate-co2",
            "health": "/health",
        },
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy"}


@app.post("/analyze-feed", response_model=FeedAnalysisResult)
async def analyze_feed(image: UploadFile = File(...), total_shrimps: int = 1000000):
    """
    Analyze feed image and calculate feeding requirements.

    Args:
        image: UploadFile containing the feed image
        total_shrimps: Total number of shrimps in the farm

    Returns:
        FeedAnalysisResult with feed analysis
    """
    if (not image.content_type) or (not image.content_type.startswith("image/")):
        raise HTTPException(status_code=400, detail="File must be an image")

    # Save uploaded file temporarily
    upload_dir = Path("uploads")
    upload_dir.mkdir(exist_ok=True)

    file_path = upload_dir / f"{image.filename}"

    try:
        with open(file_path, "wb") as buffer:
            content = await image.read()
            buffer.write(content)

        # Analyze the feed image
        result = analyze_feed_image(str(file_path), total_shrimps)

        return result

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing image: {str(e)}")

    finally:
        # Clean up temporary file
        if file_path.exists():
            file_path.unlink()


@app.post("/calculate-co2", response_model=CO2CalculationResponse)
async def calculate_co2(
    image: UploadFile = File(...),
    total_shrimps: int = 1000000,
    farm_size_km2: float = 0.025,
    stocking_density: int = 40000000,
    culture_days: int = 120,
):
    """
    Calculate CO₂ emissions for shrimp farm.

    Args:
        image: UploadFile containing the feed image
        total_shrimps: Total number of shrimps
        farm_size_km2: Farm size in square kilometers
        stocking_density: Stocking density (shrimp per km²)
        culture_days: Culture period in days

    Returns:
        CO2CalculationResponse with emissions data
    """
    # Validate inputs
    if total_shrimps <= 0:
        raise HTTPException(
            status_code=400, detail="Total shrimps must be greater than 0"
        )

    if farm_size_km2 <= 0:
        raise HTTPException(status_code=400, detail="Farm size must be greater than 0")

    if culture_days <= 0:
        raise HTTPException(
            status_code=400, detail="Culture days must be greater than 0"
        )

    # Analyze feed
    feed_analysis = await analyze_feed(image, total_shrimps)

    # Calculate CO₂ emissions
    co2_emissions = calculate_co2_emissions(total_shrimps, feed_analysis, culture_days)

    # Calculate feed estimates
    estimated_daily_feed_kg = feed_analysis.feed_amount_kg
    estimated_total_feed_kg = estimated_daily_feed_kg * culture_days

    return CO2CalculationResponse(
        total_shrimps=total_shrimps,
        feed_analysis=feed_analysis,
        estimated_daily_feed_kg=estimated_daily_feed_kg,
        estimated_total_feed_kg=estimated_total_feed_kg,
        co2_emissions_kg=co2_emissions,
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
