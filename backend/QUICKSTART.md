# Quick Start Guide - Feed Detection

## Install System Dependencies

```bash
# Ubuntu/Debian
sudo apt-get install tesseract-ocr

# macOS
brew install tesseract

# Verify
tesseract --version
```

## Install Python Dependencies

```bash
# Already done - just sync if needed
uv sync
```

## Test Feed Detection

```bash
# Run the test script
uv run python test_feed_detection.py
```

## Use in Your Code

```python
from feed_detector import detect_feed_from_image

# Detect feed from image
result = detect_feed_from_image("path/to/feed_image.jpg")

print(f"Feed: {result['feed_name']}")
print(f"Confidence: {result['confidence_score']}")
print(f"Protein: {result['protein_range']}")
```

## Run the API Server

```bash
# Start server
uv run python main.py

# Test endpoint
curl -X POST "http://localhost:8000/analyze-feed?total_shrimps=1000000" \
  -F "image=@feed_image.jpg"
```

## Add Custom Feed Brand

```python
from feed_detector import FeedDetector

detector = FeedDetector()
detector.add_feed_to_database(
    feed_name="My Custom Feed",
    keywords=["custom", "my brand"],
    variations=["Custom Premium"],
    protein_range=(35, 40),
    description="My Custom Feed Description"
)
```

## Supported Brands Out of the Box

- CP Shrimp Feed
- Higashimaru Shrimp Feed
- Cargill Shrimp Feed
- Grobest Shrimp Feed
- BernAqua Shrimp Feed
- Uni-President Shrimp Feed
- Standard Commercial (fallback)

## Troubleshooting

**"Tesseract not found"**
→ Install system package (see above)

**"Low confidence scores"**
→ Improve image quality
→ Add brand to database
→ Lower threshold in match_feed_type()

**"Wrong feed detected"**
→ Make keywords more specific
→ Check for keyword conflicts

---

For detailed documentation, see:
- README.md - Complete project documentation
- FEED_DETECTION.md - Feed detection deep dive
- SUMMARY.md - Project overview
