"""Embedding client implementing semantic batch vector generation for Phase 5 (FEAT-PROC-02)."""

from __future__ import annotations

import asyncio
import hashlib
import logging
import threading
from typing import Any, Sequence

import numpy as np

from app.config import settings

logger = logging.getLogger(__name__)

_MODEL_LOCK = threading.Lock()
_MODEL_CACHE: dict[tuple[str, str], Any] = {}


def _resolve_device(requested_device: str) -> str:
    """Resolve 'auto' to 'cuda' when available, otherwise 'cpu'."""
    if requested_device and requested_device != "auto":
        return requested_device
    try:
        import torch

        if torch.cuda.is_available():
            return "cuda"
    except Exception:
        pass
    return "cpu"


def _get_sentence_transformer(model_name: str, device: str) -> Any | None:
    """Load and cache a SentenceTransformer instance once per (model_name, device)."""
    cache_key = (model_name, device)
    with _MODEL_LOCK:
        if cache_key in _MODEL_CACHE:
            return _MODEL_CACHE[cache_key]
        try:
            from sentence_transformers import SentenceTransformer

            model = SentenceTransformer(model_name, device=device)
            _MODEL_CACHE[cache_key] = model
            logger.info("Loaded embedding model %s on device=%s", model_name, device)
            return model
        except Exception as error:
            logger.warning(
                "Could not load SentenceTransformer %s on %s (%s); using hash fallback",
                model_name,
                device,
                error,
            )
            return None


class EmbeddingClient:
    """Client for generating normalized semantic vector embeddings in batches."""

    def __init__(
        self,
        dimension: int = 384,
        model_name: str | None = None,
        device: str | None = None,
    ) -> None:
        self.dimension = dimension
        self.model_name = model_name or settings.embedding_model_name
        self.device = _resolve_device(device or settings.embedding_device)

    def _hash_fallback_vector(self, text: str) -> list[float]:
        """Deterministic fallback vector when transformer weights are unavailable."""
        vec = np.zeros(self.dimension, dtype=np.float32)
        words = text.lower().split()
        if not words:
            vec[0] = 1.0
            return vec.tolist()

        for word in words:
            h = hashlib.sha256(word.encode("utf-8")).digest()
            idx1 = int.from_bytes(h[:4], "big") % self.dimension
            idx2 = int.from_bytes(h[4:8], "big") % self.dimension
            val1 = ((int.from_bytes(h[8:10], "big") / 65535.0) * 2.0) - 1.0
            val2 = ((int.from_bytes(h[10:12], "big") / 65535.0) * 2.0) - 1.0
            vec[idx1] += val1
            vec[idx2] += val2

        norm = np.linalg.norm(vec)
        if norm > 1e-6:
            return (vec / norm).tolist()
        vec[0] = 1.0
        return vec.tolist()

    def _encode_sync(self, texts: Sequence[str]) -> list[list[float]]:
        model = _get_sentence_transformer(self.model_name, self.device)
        if model is None:
            return [self._hash_fallback_vector(t) for t in texts]

        cleaned = [t if (t and t.strip()) else " " for t in texts]
        embeddings = model.encode(
            cleaned,
            batch_size=32,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        return [vec.tolist() for vec in embeddings]

    async def embed_batch(self, texts: Sequence[str]) -> list[list[float]]:
        """Generate normalized embedding vectors for a batch of text strings."""
        if not texts:
            return []

        return await asyncio.to_thread(self._encode_sync, texts)
