"""Grounded RAG assistant service implementing FEAT-APP-03 and FR-010 (Phase 9)."""

from __future__ import annotations

import logging
import re
from typing import Any

from bson import ObjectId

from app.clients.embedding_client import EmbeddingClient
from app.clients.llm_client import LLMClient
from app.clients.structured_event_fallback import StructuredEventFallback
from app.models.domain import AnswerSource, ChatMessage, ChatSession, EventStatus
from app.repositories.base import _as_object_id
from app.repositories.chat_message_repository import ChatMessageRepository
from app.repositories.chat_session_repository import ChatSessionRepository
from app.repositories.chroma_repository import ChromaRepository
from app.repositories.event_repository import EventRepository

logger = logging.getLogger(__name__)


class AssistantService:
    """Provide grounded answers using vector-retrieved event summaries with fallback handling."""

    def __init__(
        self,
        chat_session_repository: ChatSessionRepository | None = None,
        chat_message_repository: ChatMessageRepository | None = None,
        event_repository: EventRepository | None = None,
        chroma_repository: ChromaRepository | None = None,
        embedding_client: EmbeddingClient | None = None,
        llm_client: LLMClient | None = None,
        structured_fallback: StructuredEventFallback | None = None,
    ) -> None:
        self._session_repo = chat_session_repository or ChatSessionRepository()
        self._message_repo = chat_message_repository or ChatMessageRepository()
        self._event_repo = event_repository or EventRepository()
        self._chroma_repo = chroma_repository or ChromaRepository()
        self._embedding_client = embedding_client or EmbeddingClient()
        self._llm_client = llm_client or LLMClient()
        self._structured_fallback = structured_fallback or StructuredEventFallback()

    _OVERVIEW_PATTERNS = (
        "latest news",
        "recent news",
        "latest update",
        "recent update",
        "latest event",
        "recent event",
        "what is the latest",
        "what's the latest",
        "whats the latest",
        "lastest news",
        "what happened today",
        "what happened recently",
        "what happened this week",
        "all the news",
        "all news",
        "top news",
        "current news",
        "summarize the news",
        "news summary",
    )

    _STOP_WORDS = {
        "what", "when", "where", "which", "who", "whom", "whose", "why", "how",
        "about", "tell", "give", "show", "find", "know", "explain", "describe",
        "with", "from", "into", "onto", "over", "under", "between", "through",
        "that", "this", "these", "those", "there", "here", "they", "them", "their",
        "have", "has", "had", "been", "being", "were", "was", "are", "is",
        "can", "could", "will", "would", "should", "may", "might", "must",
        "for", "and", "the", "not", "but", "all", "any", "some", "many", "much",
        "more", "most", "latest", "lastest", "recent", "news", "update", "updates",
        "today", "happened", "events", "event", "report", "reports", "reported",
    }

    @classmethod
    def _is_overview_query(cls, message: str) -> bool:
        normalized = " ".join(message.lower().split())
        if any(pattern in normalized for pattern in cls._OVERVIEW_PATTERNS):
            return True
        if re.search(r"\b(latest|recent|new|current|today)\b.*\b(news|events?|updates?|developments?)\b", normalized):
            return True
        return False

    async def _retrieve_latest_events(self, limit: int = 5) -> list[Any]:
        """Fetch newest summarized events ordered by latest_article_at descending."""
        events = await self._event_repo.list_filtered(page=1, page_size=limit)
        if not isinstance(events, list) or not events:
            fallback = await self._event_repo.list(
                {"status": EventStatus.SUMMARIZED.value}, page=1, page_size=limit
            )
            events = fallback if isinstance(fallback, list) else []
        return [e for e in events if getattr(e, "id", None) and getattr(e, "summary", None)]

    async def _retrieve_hybrid_events(self, message: str, limit: int = 5) -> list[Any]:
        """Retrieve events using dense vector search + keyword overlap merged with RRF."""
        # 1. Dense vector retrieval from ChromaDB
        vectors = await self._embedding_client.embed_batch([message])
        query_vector = vectors[0] if vectors else [0.0] * 384

        chroma_res = await self._chroma_repo.query(
            "event_embeddings", query_embedding=query_vector, limit=10
        )

        ids = chroma_res.get("ids", [[]])[0]
        distances = (
            chroma_res.get("distances", [[]])[0]
            if "distances" in chroma_res and chroma_res["distances"]
            else [1.0] * len(ids)
        )

        dense_ranks: dict[str, int] = {}
        dense_events_by_id: dict[str, Any] = {}
        matched_ids = [
            eid for eid, dist in zip(ids, distances) if float(dist) <= 1.45
        ]
        if matched_ids:
            for rank, eid in enumerate(matched_ids):
                dense_ranks[eid] = rank + 1
            object_ids = [oid for eid in matched_ids if (oid := _as_object_id(eid))]
            events = await self._event_repo.list({"_id": {"$in": object_ids}}) if object_ids else []
            if isinstance(events, list):
                for ev in events:
                    if getattr(ev, "id", None) and getattr(ev, "summary", None):
                        dense_events_by_id[ev.id] = ev

        # 2. Keyword/entity retrieval over recent summarized events
        words = [
            w.lower()
            for w in re.findall(r"\w+", message)
            if len(w) >= 3 and w.lower() not in self._STOP_WORDS
        ]
        keyword_ranks: dict[str, int] = {}
        keyword_events_by_id: dict[str, Any] = {}
        if words:
            all_events = await self._event_repo.list(
                {"status": EventStatus.SUMMARIZED.value}, page=1, page_size=50
            )
            if isinstance(all_events, list):
                candidates = [e for e in all_events if getattr(e, "id", None) and getattr(e, "summary", None)]
                scored: list[tuple[int, Any]] = []
                for ev in candidates:
                    titles = " ".join(
                        str(ref.get("title", ""))
                        for ref in (getattr(ev, "source_refs", None) or [])
                        if isinstance(ref, dict)
                    )
                    ev_text = f"{ev.summary} {' '.join(ev.locations or [])} {ev.category or ''} {titles}".lower()
                    ev_tokens = set(re.findall(r"\w+", ev_text))
                    score = sum(1 for w in words if w in ev_tokens)
                    if score > 0:
                        scored.append((score, ev))
                scored.sort(key=lambda item: item[0], reverse=True)
                for rank, (_, ev) in enumerate(scored[:10]):
                    keyword_ranks[ev.id] = rank + 1
                    keyword_events_by_id[ev.id] = ev

        # 3. Merge via Reciprocal Rank Fusion (RRF)
        all_by_id = {**keyword_events_by_id, **dense_events_by_id}
        if not all_by_id:
            return []

        rrf_scores: list[tuple[float, Any]] = []
        for eid, ev in all_by_id.items():
            score = 0.0
            if eid in dense_ranks:
                score += 1.0 / (60.0 + dense_ranks[eid])
            if eid in keyword_ranks:
                score += 1.0 / (60.0 + keyword_ranks[eid])
            rrf_scores.append((score, ev))

        rrf_scores.sort(key=lambda item: item[0], reverse=True)
        return [ev for _, ev in rrf_scores[:limit]]

    async def chat_message(
        self, message: str, session_id: str | None = None
    ) -> dict[str, Any]:
        """Process a user question, perform intent-routed hybrid retrieval, generate grounded answer, and persist messages."""

        active_session_id = session_id or str(ObjectId())

        session = await self._session_repo.get(active_session_id)
        if not session:
            await self._session_repo.create(ChatSession(id=active_session_id))

        is_overview = self._is_overview_query(message)
        if is_overview:
            valid_events = await self._retrieve_latest_events(limit=5)
        else:
            valid_events = await self._retrieve_hybrid_events(message, limit=5)

        if not valid_events:
            answer = "I don't have information on that."
            citations: list[str] = []
            answer_source = AnswerSource.NO_MATCH
        else:
            context_list = [
                {
                    "id": e.id,
                    "category": e.category.value if hasattr(e.category, "value") else e.category,
                    "latest_article_at": (
                        e.latest_article_at.isoformat()
                        if getattr(e, "latest_article_at", None) is not None
                        else None
                    ),
                    "article_count": getattr(e, "article_count", 1),
                    "summary": e.summary,
                    "claims": e.claims,
                    "timeline": e.timeline,
                    "conflicts": e.conflicts,
                    "locations": e.locations,
                    "source_refs": [
                        {
                            "source_name": ref.get("source_name"),
                            "title": ref.get("title"),
                            "published_at": ref.get("published_at"),
                        }
                        for ref in (e.source_refs or [])
                        if isinstance(ref, dict)
                    ],
                }
                for e in valid_events
                if e.id and e.summary
            ]

            raw_history = await self._message_repo.list_for_session(active_session_id)
            chat_history = [
                {"role": m.role, "text": m.text}
                for m in (raw_history if isinstance(raw_history, list) else [])[-6:]
                if getattr(m, "text", None)
            ]

            llm_answer, llm_citations, llm_source = await self._llm_client.generate_grounded_answer(
                question=message,
                event_evidence=context_list,
                chat_history=chat_history,
                is_overview=is_overview,
            )

            valid_id_set = {e.id for e in valid_events if e.id}
            if llm_answer and llm_answer.strip() and llm_source:
                answer = llm_answer.strip()
                verified_citations = [cid for cid in (llm_citations or []) if cid in valid_id_set]
                citations = verified_citations or (
                    [e.id for e in valid_events if e.id] if is_overview else [valid_events[0].id]
                )
                answer_source = llm_source
            else:
                answer = self._structured_fallback.answer_from_events(
                    message, valid_events, is_overview=is_overview
                )
                citations = [event.id for event in valid_events if event.id]
                answer_source = AnswerSource.STRUCTURED_FALLBACK

        # 7. Persist user and assistant messages
        await self._message_repo.create(
            ChatMessage(session_id=active_session_id, role="user", text=message)
        )
        await self._message_repo.create(
            ChatMessage(
                session_id=active_session_id,
                role="assistant",
                text=answer,
                citations=citations,
                answer_source=answer_source,
            )
        )

        return {
            "session_id": active_session_id,
            "answer": answer,
            "citations": citations,
            "answer_source": answer_source.value,
        }

    async def get_session_messages(self, session_id: str) -> list[dict[str, Any]]:
        """Fetch chat message history for an anonymous session (API-009)."""

        messages = await self._message_repo.list_for_session(session_id)
        return [
            {
                "id": msg.id,
                "role": msg.role,
                "text": msg.text,
                "citations": msg.citations,
                "answer_source": msg.answer_source.value if hasattr(msg.answer_source, "value") else msg.answer_source,
                "created_at": (
                    msg.created_at.isoformat()
                    if hasattr(msg, "created_at") and getattr(msg, "created_at") is not None
                    else None
                ),
            }
            for msg in messages
            if msg.id
        ]

