"""Qdrant vector database client for Genesis."""

import hashlib
import logging
import struct

from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    FieldCondition,
    Filter,
    MatchValue,
    PointStruct,
    VectorParams,
)

from ..config import get_settings

logger = logging.getLogger(__name__)


class QdrantManager:
    """Manages Qdrant collections and provides search/upsert operations.

    Uses a deterministic hash-based placeholder embedding until a real
    embedding model (e.g. Voyage, OpenAI, or a local model) is integrated.
    """

    def __init__(self) -> None:
        settings = get_settings()
        self.client = QdrantClient(url=settings.qdrant_url)
        self.DIMS = 1024

    # ------------------------------------------------------------------
    # Collection management
    # ------------------------------------------------------------------

    def ensure_collections(self) -> None:
        """Create collections if they don't exist."""
        for name in ["research_items", "reservoir_items"]:
            if not self.client.collection_exists(name):
                logger.info("Creating Qdrant collection: %s", name)
                self.client.create_collection(
                    collection_name=name,
                    vectors_config=VectorParams(
                        size=self.DIMS, distance=Distance.COSINE
                    ),
                )

    # ------------------------------------------------------------------
    # Embedding (placeholder)
    # ------------------------------------------------------------------

    def _hash_embed(self, text: str) -> list[float]:
        """Placeholder embedding using deterministic hash.

        Replace with a real embedding model (Voyage, OpenAI, or local)
        before production use.
        """
        h = hashlib.sha512(text.encode()).digest()
        # Extend hash to fill 1024 dims
        extended = h * (self.DIMS * 4 // len(h) + 1)
        floats = list(struct.unpack(f"{self.DIMS}f", extended[: self.DIMS * 4]))
        # Normalize to unit vector
        norm = sum(x * x for x in floats) ** 0.5
        return [x / norm if norm > 0 else 0.0 for x in floats]

    def embed_text(self, text: str) -> list[float]:
        """Generate embedding for text. Currently uses hash placeholder."""
        return self._hash_embed(text)

    # ------------------------------------------------------------------
    # Upsert operations
    # ------------------------------------------------------------------

    def upsert_research_item(self, id: str, text: str, metadata: dict) -> None:
        """Index a research item into the research_items collection."""
        vector = self.embed_text(text)
        self.client.upsert(
            collection_name="research_items",
            points=[
                PointStruct(id=id, vector=vector, payload={**metadata, "text": text})
            ],
        )

    def upsert_reservoir_item(self, id: str, text: str, metadata: dict) -> None:
        """Index a reservoir item into the reservoir_items collection."""
        vector = self.embed_text(text)
        self.client.upsert(
            collection_name="reservoir_items",
            points=[
                PointStruct(id=id, vector=vector, payload={**metadata, "text": text})
            ],
        )

    # ------------------------------------------------------------------
    # Search operations
    # ------------------------------------------------------------------

    def search_research(
        self,
        query: str,
        filters: dict | None = None,
        limit: int = 20,
    ) -> list[dict]:
        """Semantic search over research items.

        Parameters
        ----------
        query:
            Natural-language search query.
        filters:
            Optional key-value pairs for exact-match filtering on payload fields.
        limit:
            Maximum number of results to return.

        Returns
        -------
        List of dicts with ``id``, ``score``, and all payload fields.
        """
        query_vector = self.embed_text(query)
        qdrant_filter = self._build_filter(filters) if filters else None
        results = self.client.query_points(
            collection_name="research_items",
            query=query_vector,
            query_filter=qdrant_filter,
            limit=limit,
        )
        return [{"id": r.id, "score": r.score, **r.payload} for r in results.points]

    def search_reservoir(
        self,
        query: str,
        filters: dict | None = None,
        limit: int = 20,
    ) -> list[dict]:
        """Semantic search over reservoir items.

        Parameters
        ----------
        query:
            Natural-language search query.
        filters:
            Optional key-value pairs for exact-match filtering on payload fields.
        limit:
            Maximum number of results to return.

        Returns
        -------
        List of dicts with ``id``, ``score``, and all payload fields.
        """
        query_vector = self.embed_text(query)
        qdrant_filter = self._build_filter(filters) if filters else None
        results = self.client.query_points(
            collection_name="reservoir_items",
            query=query_vector,
            query_filter=qdrant_filter,
            limit=limit,
        )
        return [{"id": r.id, "score": r.score, **r.payload} for r in results.points]

    # ------------------------------------------------------------------
    # Delete
    # ------------------------------------------------------------------

    def delete_item(self, collection: str, id: str) -> None:
        """Delete a single point from a collection by ID."""
        self.client.delete(collection_name=collection, points_selector=[id])

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _build_filter(self, filters: dict) -> Filter | None:
        """Convert a simple key-value dict into a Qdrant Filter."""
        conditions = []
        for key, value in filters.items():
            if value is not None:
                conditions.append(
                    FieldCondition(key=key, match=MatchValue(value=value))
                )
        return Filter(must=conditions) if conditions else None


# ---------------------------------------------------------------------------
# Module-level singleton
# ---------------------------------------------------------------------------

_manager: QdrantManager | None = None


def get_qdrant() -> QdrantManager:
    """Return a lazily-initialised QdrantManager singleton."""
    global _manager
    if _manager is None:
        _manager = QdrantManager()
    return _manager
