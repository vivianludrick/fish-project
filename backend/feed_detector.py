"""
Feed Detection Module

This module uses OCR (Optical Character Recognition) to extract text from feed images
and matches the extracted text against a database of known feed brands and types.
Uses TF-IDF scoring for optimal matching and confidence calculation.
"""

from typing import Dict, List, Tuple, Optional
import re
import math
from collections import Counter


class TFIDFMatcher:
    """
    TF-IDF based text matching for feed detection.
    Provides more accurate matching than simple string similarity.
    """

    def __init__(self, documents: Dict[str, List[str]]):
        """
        Initialize TF-IDF matcher with a corpus of documents.

        Args:
            documents: Dict mapping document names to lists of keywords/terms
        """
        self.documents = documents
        self.doc_count = len(documents)
        self.idf_cache: Dict[str, float] = {}
        self._build_idf_cache()

    def _tokenize(self, text: str) -> List[str]:
        """Tokenize text into words."""
        # Convert to lowercase and split on non-alphanumeric characters
        text = text.lower()
        tokens = re.findall(r'\b[a-z0-9]+\b', text)
        return tokens

    def _build_idf_cache(self):
        """Pre-compute IDF values for all terms in the corpus."""
        # Collect all unique terms
        all_terms: set = set()
        doc_term_sets: Dict[str, set] = {}

        for doc_name, keywords in self.documents.items():
            terms = set()
            for keyword in keywords:
                terms.update(self._tokenize(keyword))
            doc_term_sets[doc_name] = terms
            all_terms.update(terms)

        # Calculate IDF for each term
        for term in all_terms:
            doc_freq = sum(1 for terms in doc_term_sets.values() if term in terms)
            # Add 1 to avoid division by zero and smooth IDF
            self.idf_cache[term] = math.log((self.doc_count + 1) / (doc_freq + 1)) + 1

    def _compute_tf(self, tokens: List[str]) -> Dict[str, float]:
        """Compute term frequency for a list of tokens."""
        term_counts = Counter(tokens)
        total_terms = len(tokens)
        if total_terms == 0:
            return {}
        return {term: count / total_terms for term, count in term_counts.items()}

    def _compute_tfidf_vector(self, text: str) -> Dict[str, float]:
        """Compute TF-IDF vector for a text."""
        tokens = self._tokenize(text)
        tf = self._compute_tf(tokens)
        tfidf = {}
        for term, tf_value in tf.items():
            idf_value = self.idf_cache.get(term, 1.0)
            tfidf[term] = tf_value * idf_value
        return tfidf

    def _cosine_similarity(self, vec1: Dict[str, float], vec2: Dict[str, float]) -> float:
        """Compute cosine similarity between two TF-IDF vectors."""
        if not vec1 or not vec2:
            return 0.0

        # Get common terms
        common_terms = set(vec1.keys()) & set(vec2.keys())
        if not common_terms:
            return 0.0

        # Compute dot product
        dot_product = sum(vec1[term] * vec2[term] for term in common_terms)

        # Compute magnitudes
        mag1 = math.sqrt(sum(v ** 2 for v in vec1.values()))
        mag2 = math.sqrt(sum(v ** 2 for v in vec2.values()))

        if mag1 == 0 or mag2 == 0:
            return 0.0

        return dot_product / (mag1 * mag2)

    def match(self, query_text: str) -> List[Tuple[str, float]]:
        """
        Match query text against all documents using TF-IDF similarity.

        Args:
            query_text: Text to match against the corpus

        Returns:
            List of (document_name, similarity_score) tuples, sorted by score descending
        """
        query_vector = self._compute_tfidf_vector(query_text)

        results = []
        for doc_name, keywords in self.documents.items():
            # Create document text from keywords
            doc_text = " ".join(keywords)
            doc_vector = self._compute_tfidf_vector(doc_text)
            similarity = self._cosine_similarity(query_vector, doc_vector)
            results.append((doc_name, similarity))

        # Sort by similarity descending
        results.sort(key=lambda x: x[1], reverse=True)
        return results


class FeedDetector:
    """
    Detect and identify shrimp feed types from images using OCR and TF-IDF text matching.
    """

    # Database of known shrimp feed brands and their variations
    FEED_DATABASE = {
        "CP Shrimp Feed": {
            "keywords": ["cp", "charoen pokphand", "charoen", "pokphand", "cp feed", "cp shrimp", "cpf"],
            "variations": ["CP Premium", "CP Gold", "CP Special", "CP Starter", "CP Grower"],
            "protein_range": (35, 45),
            "description": "Charoen Pokphand High-Quality Shrimp Feed",
        },
        "Higashimaru Shrimp Feed": {
            "keywords": ["higashimaru", "higashi maru", "higashi", "maru", "higashimaru feed"],
            "variations": ["Higashimaru Premium", "Higashimaru Plus", "Higashimaru Grower"],
            "protein_range": (38, 42),
            "description": "Japanese Premium Shrimp Feed by Higashimaru",
        },
        "Cargill Shrimp Feed": {
            "keywords": ["cargill", "nutreco", "cargill aqua", "cargill feed", "cargill shrimp"],
            "variations": ["Cargill Premium", "Cargill Ultra", "Cargill Starter"],
            "protein_range": (35, 40),
            "description": "Cargill High-Performance Aquaculture Feed",
        },
        "Grobest Shrimp Feed": {
            "keywords": ["grobest", "gro best", "great ocean", "grobest feed", "grobest shrimp"],
            "variations": ["Grobest Premium", "Grobest Ultra", "Grobest Pro"],
            "protein_range": (36, 42),
            "description": "Grobest Premium Shrimp Feed",
        },
        "BernAqua Shrimp Feed": {
            "keywords": ["bernaqua", "bern aqua", "bern", "bernaqua feed", "bern aquaculture"],
            "variations": ["BernAqua Premium", "BernAqua Pro", "BernAqua Starter"],
            "protein_range": (38, 44),
            "description": "BernAqua Professional Shrimp Feed",
        },
        "Uni-President Shrimp Feed": {
            "keywords": ["uni-president", "uni president", "unipres", "unipresident", "upf"],
            "variations": ["Uni-President Premium", "Uni-President Gold", "Uni-President Starter"],
            "protein_range": (35, 42),
            "description": "Uni-President Quality Shrimp Feed",
        },
        "Standard Commercial Shrimp Feed": {
            "keywords": ["shrimp", "feed", "aqua", "aquaculture", "pellet", "shrimp feed", "commercial"],
            "variations": ["Standard Grade", "Commercial Grade", "Basic Feed"],
            "protein_range": (30, 40),
            "description": "Standard Commercial Shrimp Feed",
        },
    }

    # Class-level cache for EasyOCR reader (expensive to initialize)
    _easyocr_reader = None

    def __init__(self, ocr_engine: str = "easyocr"):
        """
        Initialize the FeedDetector with specified OCR engine.

        Args:
            ocr_engine: OCR engine to use ('easyocr' or 'pytesseract')
        """
        self.ocr_engine = ocr_engine
        self._validate_ocr_dependencies()
        self._init_tfidf_matcher()

    def _init_tfidf_matcher(self):
        """Initialize TF-IDF matcher with feed database."""
        # Build document corpus from keywords and variations
        documents = {}
        for feed_name, feed_info in self.FEED_DATABASE.items():
            # Combine keywords and variations for better matching
            all_terms = feed_info["keywords"] + feed_info["variations"]
            # Add the feed name itself
            all_terms.append(feed_name.lower())
            documents[feed_name] = all_terms

        self.tfidf_matcher = TFIDFMatcher(documents)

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
        Uses a cached reader instance for efficiency.

        Args:
            image_path: Path to the image file

        Returns:
            Extracted text in lowercase
        """
        try:
            import easyocr

            # Use cached reader or create new one
            if FeedDetector._easyocr_reader is None:
                print("Initializing EasyOCR reader (this may take a moment on first run)...")
                FeedDetector._easyocr_reader = easyocr.Reader(["en"], gpu=False, verbose=False)

            # Extract text
            results = FeedDetector._easyocr_reader.readtext(image_path)

            # Combine all detected text
            text = " ".join([result[1] for result in results])

            return text.lower().strip()
        except Exception as e:
            print(f"Error extracting text with easyocr: {e}")
            return ""

    def _calculate_keyword_boost(self, text: str, keywords: List[str]) -> float:
        """
        Calculate a boost score based on exact keyword matches.

        Args:
            text: Text to search in
            keywords: List of keywords to search for

        Returns:
            Boost score (0.0 to 0.5)
        """
        text_lower = text.lower()
        matched_keywords = 0

        for keyword in keywords:
            keyword_lower = keyword.lower()
            # Use word boundaries for more accurate matching
            pattern = r"\b" + re.escape(keyword_lower) + r"\b"
            if re.search(pattern, text_lower):
                matched_keywords += 1

        if not keywords:
            return 0.0

        # Normalize to 0-0.5 range (boost, not main score)
        return min(0.5, matched_keywords / len(keywords) * 0.5)

    def match_feed_type(
        self, extracted_text: str, confidence_threshold: float = 0.15
    ) -> Tuple[str, float, Dict]:
        """
        Match extracted text to known feed types using TF-IDF scoring.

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
                0.0,
                self.FEED_DATABASE["Standard Commercial Shrimp Feed"],
            )

        # Get TF-IDF similarity scores
        tfidf_results = self.tfidf_matcher.match(extracted_text)

        best_match = None
        best_score = 0.0
        best_details = None

        for feed_name, tfidf_score in tfidf_results:
            # Skip generic feed in first pass (prefer specific brands)
            if feed_name == "Standard Commercial Shrimp Feed":
                continue

            feed_info = self.FEED_DATABASE[feed_name]

            # Calculate keyword boost
            keyword_boost = self._calculate_keyword_boost(
                extracted_text, feed_info["keywords"]
            )

            # Combined score: TF-IDF (0.6 weight) + keyword boost (0.4 weight)
            # This gives TF-IDF the primary role while still rewarding exact keyword matches
            combined_score = (tfidf_score * 0.6) + (keyword_boost * 0.4)

            # Normalize to 0-1 range
            combined_score = min(1.0, combined_score)

            if combined_score > best_score:
                best_score = combined_score
                best_match = feed_name
                best_details = feed_info

        # If best match is below threshold, return standard feed
        if best_score < confidence_threshold or best_match is None:
            return (
                "Standard Commercial Shrimp Feed",
                round(best_score, 4),
                self.FEED_DATABASE["Standard Commercial Shrimp Feed"],
            )

        return (best_match, round(best_score, 4), best_details if best_details else {})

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

        # Match to feed type using TF-IDF
        feed_name, confidence, details = self.match_feed_type(extracted_text)

        return {
            "feed_name": feed_name,
            "confidence_score": round(confidence, 2),
            "description": details["description"],
            "protein_range": details["protein_range"],
            "extracted_text": extracted_text[:200] if extracted_text else "",  # First 200 chars for debugging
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
        # Rebuild TF-IDF matcher with new feed
        self._init_tfidf_matcher()


# Convenience function for easy import
def detect_feed_from_image(image_path: str, ocr_engine: str = "easyocr") -> Dict:
    """
    Convenience function to detect feed type from an image.

    Args:
        image_path: Path to the feed image file
        ocr_engine: OCR engine to use ('easyocr' or 'pytesseract')

    Returns:
        Dictionary with feed detection results

    Example:
        >>> result = detect_feed_from_image("feed_bag.jpg")
        >>> print(f"Detected: {result['feed_name']} (confidence: {result['confidence_score']})")
    """
    detector = FeedDetector(ocr_engine=ocr_engine)
    return detector.detect_feed(image_path)
