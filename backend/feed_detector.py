"""
Feed Detection Module

This module uses OCR (Optical Character Recognition) to extract text from feed images
and matches the extracted text against a database of known feed brands and types.
"""

from typing import Dict, List, Tuple, Optional
from difflib import SequenceMatcher
import re


class FeedDetector:
    """
    Detect and identify shrimp feed types from images using OCR and fuzzy text matching.
    """

    # Database of known shrimp feed brands and their variations
    FEED_DATABASE = {
        "CP Shrimp Feed": {
            "keywords": ["cp", "charoen pokphand", "charoen", "pokphand", "cp feed"],
            "variations": ["CP Premium", "CP Gold", "CP Special"],
            "protein_range": (35, 45),
            "description": "Charoen Pokphand High-Quality Shrimp Feed",
        },
        "Higashimaru Shrimp Feed": {
            "keywords": ["higashimaru", "higashi maru", "higashi", "maru"],
            "variations": ["Higashimaru Premium", "Higashimaru Plus"],
            "protein_range": (38, 42),
            "description": "Japanese Premium Shrimp Feed by Higashimaru",
        },
        "Cargill Shrimp Feed": {
            "keywords": ["cargill", "nutreco", "cargill aqua"],
            "variations": ["Cargill Premium", "Cargill Ultra"],
            "protein_range": (35, 40),
            "description": "Cargill High-Performance Aquaculture Feed",
        },
        "Grobest Shrimp Feed": {
            "keywords": ["grobest", "gro best", "great ocean"],
            "variations": ["Grobest Premium", "Grobest Ultra"],
            "protein_range": (36, 42),
            "description": "Grobest Premium Shrimp Feed",
        },
        "BernAqua Shrimp Feed": {
            "keywords": ["bernaqua", "bern aqua", "bern"],
            "variations": ["BernAqua Premium", "BernAqua Pro"],
            "protein_range": (38, 44),
            "description": "BernAqua Professional Shrimp Feed",
        },
        "Uni-President Shrimp Feed": {
            "keywords": ["uni-president", "uni president", "unipres"],
            "variations": ["Uni-President Premium", "Uni-President Gold"],
            "protein_range": (35, 42),
            "description": "Uni-President Quality Shrimp Feed",
        },
        "Standard Commercial Shrimp Feed": {
            "keywords": ["shrimp", "feed", "aqua", "aquaculture", "pellet"],
            "variations": ["Standard Grade", "Commercial Grade"],
            "protein_range": (30, 40),
            "description": "Standard Commercial Shrimp Feed",
        },
    }

    def __init__(self, ocr_engine: str = "pytesseract"):
        """
        Initialize the FeedDetector with specified OCR engine.

        Args:
            ocr_engine: OCR engine to use ('pytesseract' or 'easyocr')
        """
        self.ocr_engine = ocr_engine
        self._validate_ocr_dependencies()

    def _validate_ocr_dependencies(self):
        """Check if required OCR dependencies are installed."""
        if self.ocr_engine == "pytesseract":
            try:
                import pytesseract
                from PIL import Image
            except ImportError:
                raise ImportError(
                    "pytesseract and Pillow are required. Install with: uv add pytesseract pillow"
                )
        elif self.ocr_engine == "easyocr":
            try:
                import easyocr
            except ImportError:
                raise ImportError("easyocr is required. Install with: uv add easyocr")

    def extract_text_from_image(self, image_path: str) -> str:
        """
        Extract text from an image using OCR.

        Args:
            image_path: Path to the feed image file

        Returns:
            Extracted text from the image (lowercase)
        """
        if self.ocr_engine == "pytesseract":
            return self._extract_text_pytesseract(image_path)
        elif self.ocr_engine == "easyocr":
            return self._extract_text_easyocr(image_path)
        else:
            raise ValueError(f"Unsupported OCR engine: {self.ocr_engine}")

    def _extract_text_pytesseract(self, image_path: str) -> str:
        """
        Extract text using Pytesseract (Tesseract OCR wrapper).

        Args:
            image_path: Path to the image file

        Returns:
            Extracted text in lowercase
        """
        try:
            import pytesseract
            from PIL import Image

            # Open and process image
            image = Image.open(image_path)

            # Extract text using Tesseract
            text = pytesseract.image_to_string(image, lang="eng")

            return text.lower().strip()
        except Exception as e:
            print(f"Error extracting text with pytesseract: {e}")
            return ""

    def _extract_text_easyocr(self, image_path: str) -> str:
        """
        Extract text using EasyOCR (deep learning-based OCR).

        Args:
            image_path: Path to the image file

        Returns:
            Extracted text in lowercase
        """
        try:
            import easyocr

            # Initialize reader (English)
            reader = easyocr.Reader(["en"], gpu=False)

            # Extract text
            results = reader.readtext(image_path)

            # Combine all detected text
            text = " ".join([result[1] for result in results])

            return text.lower().strip()
        except Exception as e:
            print(f"Error extracting text with easyocr: {e}")
            return ""

    def calculate_similarity(self, text1: str, text2: str) -> float:
        """
        Calculate similarity ratio between two strings.

        Args:
            text1: First text string
            text2: Second text string

        Returns:
            Similarity ratio (0.0 to 1.0)
        """
        return SequenceMatcher(None, text1.lower(), text2.lower()).ratio()

    def find_keywords_in_text(self, text: str, keywords: List[str]) -> int:
        """
        Count how many keywords are found in the text.

        Args:
            text: Text to search in
            keywords: List of keywords to search for

        Returns:
            Number of keywords found
        """
        text_lower = text.lower()
        count = 0

        for keyword in keywords:
            keyword_lower = keyword.lower()
            # Use word boundaries to avoid partial matches
            pattern = r"\b" + re.escape(keyword_lower) + r"\b"
            if re.search(pattern, text_lower):
                count += 1

        return count

    def match_feed_type(
        self, extracted_text: str, confidence_threshold: float = 0.3
    ) -> Tuple[str, float, Dict]:
        """
        Match extracted text to known feed types in the database.

        Args:
            extracted_text: Text extracted from the feed image
            confidence_threshold: Minimum confidence score to accept a match (0.0 to 1.0)

        Returns:
            Tuple of (feed_name, confidence_score, feed_details)
        """
        if not extracted_text:
            # Return default if no text extracted
            return (
                "Standard Commercial Shrimp Feed",
                0.5,
                self.FEED_DATABASE["Standard Commercial Shrimp Feed"],
            )

        best_match = None
        best_score = 0.0
        best_details = None

        for feed_name, feed_info in self.FEED_DATABASE.items():
            # Calculate score based on keyword matches
            keyword_count = self.find_keywords_in_text(
                extracted_text, feed_info["keywords"]
            )

            # Calculate similarity with feed name
            name_similarity = self.calculate_similarity(extracted_text, feed_name)

            # Calculate similarity with variations
            variation_similarity = max(
                [
                    self.calculate_similarity(extracted_text, variation)
                    for variation in feed_info["variations"]
                ],
                default=0.0,
            )

            # Combine scores with weights
            # Keywords are most important (50%), then variations (30%), then name (20%)
            combined_score = (
                (keyword_count * 0.15)  # Each keyword adds 15%
                + (name_similarity * 0.2)
                + (variation_similarity * 0.3)
            )

            # Normalize to 0-1 range (max possible is ~1.0)
            combined_score = min(combined_score, 1.0)

            if combined_score > best_score:
                best_score = combined_score
                best_match = feed_name
                best_details = feed_info

        # If best match is below threshold, return standard feed
        if best_score < confidence_threshold or best_match is None:
            return (
                "Standard Commercial Shrimp Feed",
                best_score,
                self.FEED_DATABASE["Standard Commercial Shrimp Feed"],
            )

        return (best_match, best_score, best_details if best_details else {})

    def detect_feed(self, image_path: str) -> Dict:
        """
        Main function to detect feed type from an image.

        Args:
            image_path: Path to the feed image file

        Returns:
            Dictionary containing:
            - feed_name: Identified feed brand/type
            - confidence_score: Match confidence (0.0 to 1.0)
            - description: Feed description
            - protein_range: Typical protein content range
            - extracted_text: Raw text extracted from image (for debugging)
        """
        # Extract text from image
        extracted_text = self.extract_text_from_image(image_path)

        # Match to feed type
        feed_name, confidence, details = self.match_feed_type(extracted_text)

        return {
            "feed_name": feed_name,
            "confidence_score": round(confidence, 2),
            "description": details["description"],
            "protein_range": details["protein_range"],
            "extracted_text": extracted_text[:200],  # First 200 chars for debugging
        }

    def add_feed_to_database(
        self,
        feed_name: str,
        keywords: List[str],
        variations: List[str],
        protein_range: Tuple[int, int],
        description: str,
    ):
        """
        Add a new feed type to the database.

        Args:
            feed_name: Name of the feed brand
            keywords: List of keywords to match
            variations: List of product variations
            protein_range: Tuple of (min_protein, max_protein)
            description: Description of the feed
        """
        self.FEED_DATABASE[feed_name] = {
            "keywords": keywords,
            "variations": variations,
            "protein_range": protein_range,
            "description": description,
        }


# Convenience function for easy import
def detect_feed_from_image(image_path: str, ocr_engine: str = "pytesseract") -> Dict:
    """
    Convenience function to detect feed type from an image.

    Args:
        image_path: Path to the feed image file
        ocr_engine: OCR engine to use ('pytesseract' or 'easyocr')

    Returns:
        Dictionary with feed detection results

    Example:
        >>> result = detect_feed_from_image("feed_bag.jpg")
        >>> print(f"Detected: {result['feed_name']} (confidence: {result['confidence_score']})")
    """
    detector = FeedDetector(ocr_engine=ocr_engine)
    return detector.detect_feed(image_path)
