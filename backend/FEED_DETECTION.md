# Feed Detection Module Documentation

## Overview

The `feed_detector.py` module provides OCR-based text extraction and fuzzy matching to identify shrimp feed brands from images. It extracts text from feed bag/package images and matches them against a database of known feed brands.

## Features

- **OCR Text Extraction**: Uses Tesseract OCR (via pytesseract) to extract text from images
- **Fuzzy Matching**: Intelligent keyword and similarity-based matching
- **Feed Database**: Pre-configured database of popular shrimp feed brands
- **Confidence Scoring**: Returns confidence scores for matches
- **Extensible**: Easy to add new feed brands to the database

## Installation

### Prerequisites

You need Tesseract OCR installed on your system:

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

### Python Dependencies

```bash
# Install Python packages (already done)
uv add pytesseract pillow
```

## Usage

### Basic Usage

```python
from feed_detector import detect_feed_from_image

# Detect feed from an image
result = detect_feed_from_image("path/to/feed_image.jpg")

print(f"Feed Name: {result['feed_name']}")
print(f"Confidence: {result['confidence_score']}")
print(f"Description: {result['description']}")
print(f"Protein Range: {result['protein_range']}")
```

### Using the FeedDetector Class

```python
from feed_detector import FeedDetector

# Initialize detector
detector = FeedDetector(ocr_engine="pytesseract")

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
| CP Shrimp Feed | cp, charoen pokphand, charoen, pokphand, cp feed | 35-45% |
| Higashimaru Shrimp Feed | higashimaru, higashi maru, higashi, maru | 38-42% |
| Cargill Shrimp Feed | cargill, nutreco, cargill aqua | 35-40% |
| Grobest Shrimp Feed | grobest, gro best, great ocean | 36-42% |
| BernAqua Shrimp Feed | bernaqua, bern aqua, bern | 38-44% |
| Uni-President Shrimp Feed | uni-president, uni president, unipres | 35-42% |
| Standard Commercial Shrimp Feed | shrimp, feed, aqua, aquaculture, pellet | 30-40% |

## How It Works

### 1. Text Extraction
The module uses Tesseract OCR to extract all text from the image:
```python
extracted_text = detector.extract_text_from_image("feed_bag.jpg")
# Result: "cp shrimp feed premium quality 40% protein"
```

### 2. Keyword Matching
It searches for brand-specific keywords in the extracted text:
```python
# Looks for keywords like "cp", "charoen pokphand", etc.
keyword_count = detector.find_keywords_in_text(extracted_text, keywords)
```

### 3. Similarity Calculation
Uses fuzzy string matching to calculate similarity:
```python
similarity = detector.calculate_similarity("CP Feed", "CP Shrimp Feed")
# Result: 0.75 (75% similar)
```

### 4. Combined Scoring
Combines multiple factors to produce a confidence score:
- **Keyword matches** (50% weight): Each keyword found adds to confidence
- **Brand name similarity** (20% weight): How similar is text to brand name
- **Variation similarity** (30% weight): Matches against product variations

### 5. Feed Identification
Returns the best match above the confidence threshold:
```python
feed_name, confidence, details = detector.match_feed_type(extracted_text)
```

## API Reference

### `FeedDetector` Class

#### `__init__(ocr_engine: str = "pytesseract")`
Initialize the feed detector.
- **ocr_engine**: OCR engine to use (currently only "pytesseract" is fully supported)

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

#### `match_feed_type(extracted_text: str, confidence_threshold: float = 0.3) -> Tuple`
Match extracted text to known feed types.

**Returns:** `(feed_name, confidence_score, feed_details)`

#### `add_feed_to_database(...)`
Add a new feed brand to the database.

### Convenience Function

#### `detect_feed_from_image(image_path: str, ocr_engine: str = "pytesseract") -> Dict`
Standalone function for quick feed detection.

## Integration with Main API

The feed detector is integrated into `main.py`:

```python
# In main.py
from feed_detector import detect_feed_from_image

def get_feed_name_from_image(image_path: str) -> tuple[str, float]:
    if FEED_DETECTION_ENABLED:
        result = detect_feed_from_image(image_path)
        return (result["feed_name"], result["confidence_score"])
    else:
        return ("Standard Commercial Shrimp Feed", 0.5)
```

## Configuration

### Confidence Threshold

Adjust the minimum confidence required for a match:

```python
# Default is 0.3 (30%)
feed_name, confidence, details = detector.match_feed_type(
    extracted_text, 
    confidence_threshold=0.5  # Require 50% confidence
)
```

### OCR Language

Currently configured for English. To add more languages:

```python
# For pytesseract
text = pytesseract.image_to_string(image, lang="eng+tha")  # English + Thai
```

## Troubleshooting

### Issue: "pytesseract not found"
**Solution:** Install Tesseract OCR system package:
```bash
# Ubuntu/Debian
sudo apt-get install tesseract-ocr

# macOS
brew install tesseract

# Verify installation
tesseract --version
```

### Issue: Low confidence scores
**Possible causes:**
- Poor image quality
- Text is rotated or distorted
- Language not supported
- Brand not in database

**Solutions:**
1. Improve image quality (higher resolution, better lighting)
2. Add the brand to the database manually
3. Lower the confidence threshold
4. Preprocess the image (resize, rotate, enhance contrast)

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

- **OCR Speed**: ~1-3 seconds per image (depends on image size and complexity)
- **Matching Speed**: < 0.1 seconds
- **Memory Usage**: ~100-200 MB (OCR engine loaded)

## Future Enhancements

Planned improvements:
- [ ] Support for EasyOCR (better accuracy for Asian text)
- [ ] Image preprocessing (rotation correction, contrast enhancement)
- [ ] Multi-language support (Thai, Vietnamese, Chinese)
- [ ] Deep learning-based feed detection (CNN model)
- [ ] Batch processing for multiple images
- [ ] Caching for frequently detected feeds
- [ ] API endpoint for feed database management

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

**Module Version**: 1.0.0  
**Last Updated**: February 2026  
**Dependencies**: pytesseract, Pillow, Python 3.12+
