"""Batch NER and embedding processing service implementing FEAT-PROC-02 (Phase 5)."""

from __future__ import annotations

import asyncio
from collections import Counter
import logging
import re
import threading
from typing import Any

from app.clients.embedding_client import EmbeddingClient
from app.models.domain import ArticleStatus, Entity
from app.repositories.article_repository import ArticleRepository
from app.repositories.chroma_repository import ChromaRepository
from app.repositories.entity_repository import EntityRepository

logger = logging.getLogger(__name__)

# Known military/geopolitical entity mappings for fast, reliable NER classification
KNOWN_ORGS = {
    "nato", "kremlin", "pentagon", "un", "united nations", "us navy", "us army",
    "us air force", "u.s. air force", "u.s air force", "pla", "idf", "hamas", "hezbollah", "eu", "european union",
    "ministry of defense", "department of defense", "armed forces", "wagner group",
    "boeing", "raytheon", "rtx", "lockheed", "lockheed martin", "northrop",
    "northrop grumman", "general dynamics", "bae systems", "space force",
    "marines", "us marine corps", "u.s. marine corps", "usmc", "u.s. navy", "u.s. army"
}

KNOWN_LOCATIONS = {
    "ukraine", "russia", "kyiv", "kiev", "moscow", "gaza", "israel", "red sea",
    "black sea", "taiwan", "china", "united states", "us", "usa", "u.s.", "u.s.a.",
    "beijing", "tehran", "iran", "syria", "lebanon", "poland", "baltic sea",
    "crimea", "donbas", "kharkiv", "odesa", "washington", "italy", "rome",
    "estonia", "norway", "arctic", "atlantic", "pacific", "indo-pacific",
    "uk", "united kingdom", "britain", "london", "france", "paris", "germany",
    "berlin", "japan", "tokyo", "south korea", "seoul", "middle east", "africa"
}

KNOWN_PERSONS = {
    "zelensky", "zelenskyy", "putin", "biden", "joe biden", "blinken", "netanyahu",
    "shoigu", "austin", "lloyd austin", "macron", "scholz", "jinping", "xi jinping",
    "trump", "donald trump"
}

_SPACY_LOCK = threading.Lock()
_SPACY_NLP: Any | None = None
_SPACY_LOADED = False

_SPACY_LABEL_MAP = {
    "ORG": "ORG",
    "NORP": "ORG",
    "GPE": "LOCATION",
    "LOC": "LOCATION",
    "FAC": "LOCATION",
    "PERSON": "PERSON",
}


def _get_spacy_nlp() -> Any | None:
    """Load and cache spaCy en_core_web_sm (NER-only) once per process."""
    global _SPACY_NLP, _SPACY_LOADED
    with _SPACY_LOCK:
        if _SPACY_LOADED:
            return _SPACY_NLP
        _SPACY_LOADED = True
        try:
            import spacy

            _SPACY_NLP = spacy.load("en_core_web_sm", disable=["tagger", "parser", "attribute_ruler", "lemmatizer"])
            logger.info("Loaded spaCy en_core_web_sm for batched NER")
        except Exception as error:
            logger.warning("spaCy en_core_web_sm unavailable (%s); using regex NER fallback", error)
            _SPACY_NLP = None
        return _SPACY_NLP


class NerEmbeddingService:
    """Extract entities and generate vector embeddings for filtered articles in batches."""

    def __init__(
        self,
        article_repository: ArticleRepository | None = None,
        entity_repository: EntityRepository | None = None,
        chroma_repository: ChromaRepository | None = None,
        embedding_client: EmbeddingClient | None = None,
    ) -> None:
        self._article_repository = article_repository or ArticleRepository()
        self._entity_repository = entity_repository or EntityRepository()
        self._chroma_repository = chroma_repository or ChromaRepository()
        self._embedding_client = embedding_client or EmbeddingClient()

    def _classify_domain_override(self, ent_text: str, default_type: str | None = None) -> str:
        ent_lower = ent_text.lower()
        if any(org in ent_lower for org in KNOWN_ORGS):
            return "ORG"
        if any(loc in ent_lower for loc in KNOWN_LOCATIONS):
            return "LOCATION"
        if any(person in ent_lower for person in KNOWN_PERSONS):
            return "PERSON"
        if default_type:
            return default_type
        if ent_text.isupper() and len(ent_text) >= 2:
            return "ORG"
        if len(ent_text.split()) >= 2:
            return "MISC"
        return "LOCATION"

    def _entities_from_spacy_doc(self, doc: Any, raw_text: str = "") -> list[tuple[str, str, int]]:
        counts: Counter[tuple[str, str]] = Counter()
        seen_lower: set[str] = set()
        for ent in doc.ents:
            mapped = _SPACY_LABEL_MAP.get(ent.label_)
            if not mapped:
                continue
            clean_text = " ".join(ent.text.split()).strip(".,;:()[]{}\"'")
            if len(clean_text) <= 1:
                continue
            final_type = self._classify_domain_override(clean_text, default_type=mapped)
            counts[(clean_text, final_type)] += 1
            seen_lower.add(clean_text.lower())

        # Supplement spaCy with known military/geopolitical gazetteer terms it may miss
        if raw_text:
            gazetteer = [
                (KNOWN_ORGS, "ORG"),
                (KNOWN_LOCATIONS, "LOCATION"),
                (KNOWN_PERSONS, "PERSON"),
            ]
            for terms, ent_type in gazetteer:
                for term in terms:
                    if len(term) <= 2 or term in seen_lower:
                        continue
                    matches = re.findall(rf"\b{re.escape(term)}\b", raw_text, flags=re.IGNORECASE)
                    if matches:
                        canonical = matches[0]
                        if not any(canonical.lower() in s or s in canonical.lower() for s in seen_lower):
                            counts[(canonical, ent_type)] += len(matches)
                            seen_lower.add(canonical.lower())

        return [(text, ent_type, count) for (text, ent_type), count in counts.most_common(15)]

    def _extract_entities_regex(self, text: str) -> list[tuple[str, str, int]]:
        words = re.findall(r"\b[A-Z][a-zA-Z0-9\.\-']*(?:\s+[A-Z][a-zA-Z0-9\.\-']*)*\b", text)
        filtered_words = [
            w for w in words
            if len(w) > 1 and w.lower() not in {"the", "a", "an", "and", "or", "in", "on", "at", "for"}
        ]
        counts = Counter(filtered_words)
        return [
            (ent_text, self._classify_domain_override(ent_text), count)
            for ent_text, count in counts.most_common(15)
        ]

    def extract_entities(self, text: str) -> list[tuple[str, str, int]]:
        """Extract named entities from article text and return [(text, type, mention_count)]."""
        if not text:
            return []
        nlp = _get_spacy_nlp()
        if nlp is not None:
            doc = nlp(text[:10000])
            entities = self._entities_from_spacy_doc(doc, text[:10000])
            if entities:
                return entities
        return self._extract_entities_regex(text)

    def extract_entities_batch(self, texts: list[str]) -> list[list[tuple[str, str, int]]]:
        """Extract named entities across a batch of texts using spaCy nlp.pipe when available."""
        if not texts:
            return []
        nlp = _get_spacy_nlp()
        if nlp is None:
            return [self._extract_entities_regex(t) for t in texts]
        results: list[list[tuple[str, str, int]]] = []
        trimmed = [t[:10000] if t else "" for t in texts]
        for raw_text, doc in zip(texts, nlp.pipe(trimmed, batch_size=32)):
            entities = self._entities_from_spacy_doc(doc, raw_text[:10000])
            results.append(entities if entities else self._extract_entities_regex(raw_text))
        return results

    async def process_filtered_articles(self, *, batch_size: int = 20) -> dict[str, Any]:
        """Process filtered articles in batches: extract entities, generate embeddings, store vectors."""

        processed = 0
        failed = 0
        errors: list[str] = []

        try:
            filtered_articles = await self._article_repository.list_by_status(
                ArticleStatus.FILTERED_OK, batch_size=batch_size
            )

            while filtered_articles:
                batch_texts: list[str] = []
                valid_articles = [a for a in filtered_articles if a.id]

                for article in valid_articles:
                    full_text = f"{article.title}\n{article.cleaned_text or ''}"
                    batch_texts.append(full_text)

                if valid_articles:
                    try:
                        # 1. Batch embedding generation
                        vectors = await self._embedding_client.embed_batch(batch_texts)

                        # 2. Batch vector upsert into ChromaDB article_embeddings
                        article_ids = [a.id for a in valid_articles if a.id]
                        metadatas = [{"article_id": a.id} for a in valid_articles if a.id]

                        await self._chroma_repository.upsert(
                            name="article_embeddings",
                            ids=article_ids,
                            embeddings=vectors,
                            metadatas=metadatas,
                        )

                        # 3. Batched entity extraction and persistence
                        batch_entities = await asyncio.to_thread(
                            self.extract_entities_batch, batch_texts
                        )
                        for article, entity_tuples in zip(valid_articles, batch_entities):
                            if not article.id:
                                continue
                            try:
                                for ent_text, ent_type, mention_count in entity_tuples:
                                    await self._entity_repository.create(
                                        Entity(
                                            article_id=article.id,
                                            text=ent_text,
                                            type=ent_type,
                                            mention_count=mention_count,
                                        )
                                    )

                                # Update article status to PROCESSED
                                await self._article_repository.update(
                                    article.id, {"status": ArticleStatus.PROCESSED.value}
                                )
                                processed += 1

                            except Exception as art_error:
                                logger.exception("Error processing article %s", article.id)
                                await self._article_repository.update(
                                    article.id,
                                    {
                                        "status": ArticleStatus.FAILED.value,
                                        "rejection_reason": f"embed_error: {art_error}",
                                    },
                                )
                                failed += 1
                                errors.append(f"Article {article.id}: {art_error}")

                    except Exception as batch_error:
                        logger.exception("Error during batch embedding generation or vector upsert")
                        for article in valid_articles:
                            if article.id:
                                await self._article_repository.update(
                                    article.id,
                                    {
                                        "status": ArticleStatus.FAILED.value,
                                        "rejection_reason": f"batch_embed_error: {batch_error}",
                                    },
                                )
                                failed += 1
                        errors.append(f"Batch processing error: {batch_error}")

                # Fetch next batch
                filtered_articles = await self._article_repository.list_by_status(
                    ArticleStatus.FILTERED_OK, batch_size=batch_size
                )

        except Exception as error:
            logger.exception("Error during NER and embedding phase execution")
            errors.append(str(error))

        return {
            "phase": "embed",
            "status": "done" if not errors else "done_with_errors",
            "processed": processed,
            "failed": failed,
            "errors": errors,
        }
