"""
Shrimp Farm CO₂ Calculator Backend API

FastAPI application for processing shrimp farm data and calculating CO₂ emissions.
This backend handles image processing, feed analysis, and emission calculations.
"""

from fastapi import FastAPI, File, UploadFile, HTTPException, Request, Query
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional
import json
import logging
import uuid
import time
from datetime import datetime
from pathlib import Path

# Configure JSON logging
class JSONFormatter(logging.Formatter):
    """Custom JSON formatter for structured logging."""
    
    def format(self, record):
        log_data = {
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "level": record.levelname,
            "message": record.getMessage(),
            "module": record.module,
            "function": record.funcName,
            "line": record.lineno,
        }
        
        # Add any extra fields from the record
        if hasattr(record, "request_id"):
            log_data["request_id"] = record.request_id
        if hasattr(record, "payload"):
            log_data["payload"] = record.payload
        if hasattr(record, "result"):
            log_data["result"] = record.result
        if hasattr(record, "duration_ms"):
            log_data["duration_ms"] = record.duration_ms
        if hasattr(record, "error"):
            log_data["error"] = record.error
            
        return json.dumps(log_data, default=str)

# Set up logger
logger = logging.getLogger("shrimp_farm_api")
logger.setLevel(logging.INFO)

# Console handler with JSON formatting
console_handler = logging.StreamHandler()
console_handler.setFormatter(JSONFormatter())
logger.addHandler(console_handler)

# Import feed detection module
try:
    from feed_detector import detect_feed_from_image as _detect_feed_from_image

    FEED_DETECTION_ENABLED = True
    detect_feed_from_image = _detect_feed_from_image
except ImportError as e:
    # If OCR dependencies are not installed, fall back to placeholder
    FEED_DETECTION_ENABLED = False
    detect_feed_from_image = None  # type: ignore
    logger.warning(
        f"Feed detection module dependencies not installed: {e}. Using placeholder."
    )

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


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Handle Pydantic validation errors."""
    request_id = generate_request_id()
    errors = []
    for error in exc.errors():
        loc = " -> ".join([str(x) for x in error["loc"]])
        errors.append(f"{loc}: {error['msg']}")
    
    error_message = "; ".join(errors)
    
    log_error(request_id, request.url.path, f"Validation Error: {error_message}")
    
    return JSONResponse(
        status_code=422,
        content={
            "detail": f"Invalid request payload: {error_message}",
            "request_id": request_id,
            "status": "error"
        },
    )


@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    """Handle unexpected errors."""
    request_id = generate_request_id()
    error_message = str(exc)
    
    log_error(request_id, request.url.path, f"Unexpected Error: {error_message}")
    
    return JSONResponse(
        status_code=500,
        content={
            "detail": "An internal server error occurred.",
            "request_id": request_id, 
            "status": "error"
        },
    )


def generate_request_id() -> str:
    """Generate a unique request ID."""
    return str(uuid.uuid4())[:8]


def log_request(request_id: str, endpoint: str, payload: dict):
    """Log incoming request with payload."""
    logger.info(
        "Incoming request",
        extra={
            "request_id": request_id,
            "payload": {"endpoint": endpoint, **payload}
        }
    )


def log_response(request_id: str, endpoint: str, result: dict, duration_ms: float):
    """Log outgoing response with result."""
    logger.info(
        "Request completed",
        extra={
            "request_id": request_id,
            "result": {"endpoint": endpoint, **result},
            "duration_ms": round(duration_ms, 2)
        }
    )


def log_error(request_id: str, endpoint: str, error: str):
    """Log error during request processing."""
    logger.error(
        "Request failed",
        extra={
            "request_id": request_id,
            "error": {"endpoint": endpoint, "message": error}
        }
    )


class FeedAnalysisResult(BaseModel):
    """Model for feed analysis results"""

    feed_name: str = Field(..., min_length=1, description="Name of the identified feed")
    feed_amount_kg: float = Field(..., gt=0, description="Calculated daily feed amount in kg")
    feeding_frequency: str = Field(..., min_length=1)
    confidence_score: Optional[float] = Field(None, ge=0, le=1)


class ShrimpFarmData(BaseModel):
    """Model for shrimp farm data"""

    total_shrimps: int = Field(..., gt=0)
    farm_size_km2: float = Field(..., gt=0)
    stocking_density: int = Field(..., gt=0)
    culture_days: int = Field(..., gt=0)


class CO2CalculationResponse(BaseModel):
    """Model for CO₂ calculation response"""

    total_shrimps: int
    feed_analysis: FeedAnalysisResult
    estimated_daily_feed_kg: float
    estimated_total_feed_kg: float
    co2_emissions_kg: Optional[float] = None


def analyze_feed_image(image_path: str, total_shrimps: int, request_id: str) -> FeedAnalysisResult:
    """
    Analyze feed image to determine feed type and calculate appropriate amount.

    Args:
        image_path: Path to the uploaded feed image
        total_shrimps: Total number of shrimps in the farm
        request_id: Unique request identifier for logging

    Returns:
        FeedAnalysisResult with feed details and calculated amounts
    """
    # Use OCR-based feed detection if available
    feed_name, confidence_score = get_feed_name_from_image(image_path, request_id)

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


def get_feed_name_from_image(image_path: str, request_id: str) -> tuple[str, float]:
    """
    Identify feed type from image using OCR.

    Args:
        image_path: Path to the feed image
        request_id: Unique request identifier for logging

    Returns:
        Tuple of (feed_name, confidence_score)
    """
    if FEED_DETECTION_ENABLED and detect_feed_from_image is not None:
        try:
            # Use OCR-based detection with EasyOCR (default)
            result = detect_feed_from_image(image_path, ocr_engine="easyocr")
            
            logger.info(
                "OCR detection completed",
                extra={
                    "request_id": request_id,
                    "result": {
                        "feed_name": result["feed_name"],
                        "confidence_score": result["confidence_score"],
                        "extracted_text_preview": result.get("extracted_text", "")[:100]
                    }
                }
            )
            
            return (result["feed_name"], result["confidence_score"])
        except Exception as e:
            log_error(request_id, "ocr_detection", str(e))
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


async def process_feed_analysis(
    image: UploadFile, total_shrimps: int, request_id: str
) -> FeedAnalysisResult:
    """
    Shared logic to analyze feed image.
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
        result = analyze_feed_image(str(file_path), total_shrimps, request_id)

        return result

    except Exception as e:
        log_error(request_id, "process_feed_analysis", str(e))
        raise HTTPException(status_code=500, detail=f"Error processing image: {str(e)}")

    finally:
        # Clean up temporary file
        if file_path.exists():
            file_path.unlink()


@app.post("/analyze-feed", response_model=FeedAnalysisResult)
async def analyze_feed(
    image: UploadFile = File(..., description="Image of the feed package"),
    total_shrimps: int = Query(1000000, gt=0, description="Total number of shrimps")
):
    """
    Analyze feed image and calculate feeding requirements.
    """
    start_time = time.time()
    request_id = generate_request_id()
    
    # Log incoming request
    log_request(request_id, "/analyze-feed", {
        "total_shrimps": total_shrimps,
        "image_filename": image.filename,
        "image_content_type": image.content_type,
    })
    
    try:
        result = await process_feed_analysis(image, total_shrimps, request_id)
        
        duration_ms = (time.time() - start_time) * 1000
        
        # Log response
        log_response(request_id, "/analyze-feed", {
            "feed_name": result.feed_name,
            "feed_amount_kg": result.feed_amount_kg,
            "feeding_frequency": result.feeding_frequency,
            "confidence_score": result.confidence_score,
        }, duration_ms)
        
        return result
    except HTTPException as e:
        log_error(request_id, "/analyze-feed", e.detail)
        raise
    except Exception as e:
        log_error(request_id, "/analyze-feed", str(e))
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/calculate-co2", response_model=CO2CalculationResponse)
async def calculate_co2(
    image: UploadFile = File(..., description="Image of the feed package"),
    total_shrimps: int = Query(1000000, gt=0),
    farm_size_km2: float = Query(0.025, gt=0),
    stocking_density: int = Query(40000000, gt=0),
    culture_days: int = Query(120, gt=0),
):
    """
    Calculate CO₂ emissions for shrimp farm.
    """
    start_time = time.time()
    request_id = generate_request_id()
    
    # Log incoming request
    log_request(request_id, "/calculate-co2", {
        "total_shrimps": total_shrimps,
        "farm_size_km2": farm_size_km2,
        "stocking_density": stocking_density,
        "culture_days": culture_days,
        "image_filename": image.filename,
        "image_content_type": image.content_type,
    })
    
    try:
        # Analyze feed using the shared function
        feed_analysis = await process_feed_analysis(image, total_shrimps, request_id)

        # Calculate CO₂ emissions
        co2_emissions = calculate_co2_emissions(total_shrimps, feed_analysis, culture_days)

        # Calculate feed estimates
        estimated_daily_feed_kg = feed_analysis.feed_amount_kg
        estimated_total_feed_kg = estimated_daily_feed_kg * culture_days

        response = CO2CalculationResponse(
            total_shrimps=total_shrimps,
            feed_analysis=feed_analysis,
            estimated_daily_feed_kg=estimated_daily_feed_kg,
            estimated_total_feed_kg=estimated_total_feed_kg,
            co2_emissions_kg=co2_emissions,
        )
        
        duration_ms = (time.time() - start_time) * 1000
        
        # Log response
        log_response(request_id, "/calculate-co2", {
            "total_shrimps": response.total_shrimps,
            "feed_name": response.feed_analysis.feed_name,
            "confidence_score": response.feed_analysis.confidence_score,
            "estimated_daily_feed_kg": response.estimated_daily_feed_kg,
            "estimated_total_feed_kg": response.estimated_total_feed_kg,
            "co2_emissions_kg": response.co2_emissions_kg,
        }, duration_ms)
        
        return response
        
    except HTTPException as e:
        log_error(request_id, "/calculate-co2", e.detail)
        raise
    except Exception as e:
        log_error(request_id, "/calculate-co2", str(e))
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
