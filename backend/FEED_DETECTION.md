# Feed Detection Module Documentation

## Overview

The `feed_detector.py` module provides OCR-based text extraction and TF-IDF based fuzzy matching to identify shrimp feed brands from images. It extracts text from feed bag/package images and matches them against a database of known feed brands using TF-IDF scoring for optimal accuracy.

## Features

- **EasyOCR Text Extraction**: Uses EasyOCR (deep learning-based) for robust text extraction from images
- **TF-IDF Matching**: Uses Term Frequency-Inverse Document Frequency scoring for accurate text matching
- **Cosine Similarity**: Calculates document similarity using cosine similarity of TF-IDF vectors
- **Feed Database**: Pre-configured database of popular shrimp feed brands
- **Confidence Scoring**: Returns calibrated confidence scores for matches
- **Extensible**: Easy to add new feed brands to the database
- **Cached OCR Reader**: EasyOCR reader is cached for efficient repeated calls

## Installation

### Python Dependencies

```bash
# Install Python packages (EasyOCR is the default and only required dependency)
uv add easyocr
```

Note: EasyOCR will automatically download required models on first run.

### Optional: Tesseract OCR (alternative backend)

If you prefer to use Tesseract OCR instead:

**Ubuntu/Debian:**
```bash
sudo apt-get update
sudo apt-get install tesseract-ocr
uv add pytesseract pillow
```

**macOS (Homebrew):**
```bash
brew install tesseract
uv add pytesseract pillow
```

## Usage

### Basic Usage

```python
from feed_detector import detect_feed_from_image

# Detect feed from an image (uses EasyOCR by default)
result = detect_feed_from_image("path/to/feed_image.jpg")

print(f"Feed Name: {result['feed_name']}")
print(f"Confidence: {result['confidence_score']}")
print(f"Description: {result['description']}")
print(f"Protein Range: {result['protein_range']}")
```

### Using the FeedDetector Class

```python
from feed_detector import FeedDetector

# Initialize detector (EasyOCR is the default)
detector = FeedDetector(ocr_engine="easyocr")

# Detect feed
result = detector.detect_feed("feed_image.jpg")

# Access results
feed_name = result["feed_name"]
confidence = result["confidence_score"]
extracted_text = result["extracted_text"]

print(f"Detected: {feed_name} with {confidence*100}% confidence")
```

### Adding Custom Feed Brands

```python
from feed_detector import FeedDetector

detector = FeedDetector()

# Add a new feed brand
detector.add_feed_to_database(
    feed_name="New Brand Shrimp Feed",
    keywords=["new brand", "newbrand", "nb feed"],
    variations=["New Brand Premium", "New Brand Ultra"],
    protein_range=(35, 42),
    description="New Brand High-Quality Shrimp Feed"
)

# Now it will match this brand
result = detector.detect_feed("new_brand_feed.jpg")
```

## Pre-configured Feed Database

The module comes with the following feed brands pre-configured:

| Feed Brand | Keywords | Protein Range |
|------------|----------|---------------|
| CP Shrimp Feed | cp, charoen pokphand, charoen, pokphand, cp feed, cpf | 35-45% |
| Higashimaru Shrimp Feed | higashimaru, higashi maru, higashi, maru | 38-42% |
| Cargill Shrimp Feed | cargill, nutreco, cargill aqua | 35-40% |
| Grobest Shrimp Feed | grobest, gro best, great ocean | 36-42% |
| BernAqua Shrimp Feed | bernaqua, bern aqua, bern | 38-44% |
| Uni-President Shrimp Feed | uni-president, uni president, unipres | 35-42% |
| Standard Commercial Shrimp Feed | shrimp, feed, aqua, aquaculture, pellet | 30-40% |

## How It Works

### 1. Text Extraction (EasyOCR)
The module uses EasyOCR to extract all text from the image:
```python
extracted_text = detector.extract_text_from_image("feed_bag.jpg")
# Result: "cp shrimp feed premium quality 40% protein"
```

### 2. TF-IDF Vectorization
Text is converted to TF-IDF vectors for comparison:
- **Term Frequency (TF)**: How often a term appears in the text
- **Inverse Document Frequency (IDF)**: How unique a term is across all feed types

### 3. Cosine Similarity Matching
The extracted text's TF-IDF vector is compared against each feed brand's vector:
```python
# Cosine similarity between query and each feed type
similarity = cosine_similarity(query_vector, feed_vector)
```

### 4. Keyword Boost
Exact keyword matches provide an additional confidence boost:
```python
# Each matched keyword adds to the final score
keyword_boost = matched_keywords / total_keywords * 0.5
```

### 5. Combined Scoring
Final confidence is calculated as:
```python
confidence = (tfidf_similarity * 0.6) + (keyword_boost * 0.4)
```

### 6. Feed Identification
Returns the best match above the confidence threshold:
```python
feed_name, confidence, details = detector.match_feed_type(extracted_text)
```

## API Reference

### `FeedDetector` Class

#### `__init__(ocr_engine: str = "easyocr")`
Initialize the feed detector.
- **ocr_engine**: OCR engine to use ('easyocr' or 'pytesseract')

#### `detect_feed(image_path: str) -> Dict`
Main method to detect feed type from image.

**Returns:**
```python
{
    "feed_name": str,           # Identified feed brand
    "confidence_score": float,  # 0.0 to 1.0
    "description": str,         # Feed description
    "protein_range": tuple,     # (min, max) protein %
    "extracted_text": str       # Raw OCR text (first 200 chars)
}
```

#### `extract_text_from_image(image_path: str) -> str`
Extract text from image using OCR.

#### `match_feed_type(extracted_text: str, confidence_threshold: float = 0.15) -> Tuple`
Match extracted text to known feed types using TF-IDF.

**Returns:** `(feed_name, confidence_score, feed_details)`

#### `add_feed_to_database(...)`
Add a new feed brand to the database.

### `TFIDFMatcher` Class

#### `__init__(documents: Dict[str, List[str]])`
Initialize TF-IDF matcher with corpus.

#### `match(query_text: str) -> List[Tuple[str, float]]`
Match query against all documents, returns sorted list of (name, score) tuples.

### Convenience Function

#### `detect_feed_from_image(image_path: str, ocr_engine: str = "easyocr") -> Dict`
Standalone function for quick feed detection.

## Integration with Main API

The feed detector is integrated into `main.py`:

```python
# In main.py
from feed_detector import detect_feed_from_image

def get_feed_name_from_image(image_path: str) -> tuple[str, float]:
    if FEED_DETECTION_ENABLED:
        result = detect_feed_from_image(image_path, ocr_engine="easyocr")
        return (result["feed_name"], result["confidence_score"])
    else:
        return ("Standard Commercial Shrimp Feed", 0.5)
```

## Configuration

### Confidence Threshold

Adjust the minimum confidence required for a match:

```python
# Default is 0.15 (15%)
feed_name, confidence, details = detector.match_feed_type(
    extracted_text, 
    confidence_threshold=0.3  # Require 30% confidence
)
```

### OCR Engine Selection

Choose between EasyOCR (default) and Tesseract:

```python
# EasyOCR (recommended, better for varied fonts and angles)
detector = FeedDetector(ocr_engine="easyocr")

# Tesseract (faster, requires system installation)
detector = FeedDetector(ocr_engine="pytesseract")
```

## Troubleshooting

### Issue: "easyocr is required" error
**Solution:** Install EasyOCR:
```bash
uv add easyocr
```

### Issue: First run is slow
**Cause:** EasyOCR downloads models on first run (~100MB)
**Solution:** This is normal. Subsequent runs will be faster as models are cached.

### Issue: Low confidence scores
**Possible causes:**
- Poor image quality
- Text is rotated or distorted
- Brand not in database

**Solutions:**
1. Improve image quality (higher resolution, better lighting)
2. Add the brand to the database manually
3. Lower the confidence threshold
4. EasyOCR handles rotated text better than Tesseract

### Issue: Wrong feed detected
**Solution:** The brand keywords might overlap. Make keywords more specific:
```python
detector.add_feed_to_database(
    feed_name="Specific Brand",
    keywords=["specific brand unique keyword"],  # Use unique identifiers
    ...
)
```

## Performance

- **OCR Speed**: ~1-3 seconds per image (EasyOCR, varies by image size)
- **TF-IDF Matching**: < 0.01 seconds
- **Memory Usage**: ~200-400 MB (EasyOCR models loaded)
- **First Run**: ~30 seconds (model download)

## Comparison: EasyOCR vs Tesseract

| Feature | EasyOCR | Tesseract |
|---------|---------|-----------|
| Installation | Python only | System package required |
| Accuracy | Higher for varied fonts | Good for clean text |
| Rotated text | Excellent | Poor |
| Speed | Slower | Faster |
| Languages | 80+ supported | 100+ supported |
| GPU support | Yes | No |

## Testing

```bash
# Test with a sample image
uv run python -c "
from feed_detector import detect_feed_from_image
result = detect_feed_from_image('test_feed.jpg')
print(result)
"
```

## Example Output

```python
{
    'feed_name': 'CP Shrimp Feed',
    'confidence_score': 0.82,
    'description': 'Charoen Pokphand High-Quality Shrimp Feed',
    'protein_range': (35, 45),
    'extracted_text': 'cp premium shrimp feed high protein content 40% protein for optimal growth ...'
}
```

## License

Same as main project.

---

**Module Version**: 2.0.0  
**Last Updated**: February 2026  
**Dependencies**: easyocr, Python 3.12+  
**Optional**: pytesseract, Pillow (for Tesseract backend)
