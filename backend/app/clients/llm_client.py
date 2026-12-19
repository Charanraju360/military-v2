"""LLM gateway for Mistral (Ollama) primary, OpenRouter secondary, and structured fallback paths."""

from __future__ import annotations

import json
import logging
from typing import Any, Literal

import httpx

from app.config import settings
from app.models.domain import AnswerSource, Category, SummarySource

logger = logging.getLogger(__name__)

ProviderName = Literal["qwen_primary", "openrouter_secondary"]


class LLMClient:
    """Centralized LLM client for the redesigned provider chain."""

    def __init__(self) -> None:
        self._providers: list[dict[str, Any]] = [
            {
                "name": "qwen_primary",
                "base_url": settings.qwen_base_url,
                "api_key": settings.qwen_api_key,
                "model": settings.qwen_model,
                "timeout": settings.qwen_timeout_seconds,
            },
            {
                "name": "openrouter_secondary",
                "base_url": settings.openrouter_base_url,
                "api_key": settings.openrouter_api_key,
                "model": settings.openrouter_model,
                "timeout": settings.openrouter_timeout_seconds,
            },
        ]

    async def classify_topic(
        self, title: str, text: str, timeout: float | None = None
    ) -> tuple[bool, Category | None]:
        """Classify ambiguous articles using Mistral (primary) then OpenRouter."""

        prompt = (
            "Classify this news article for a military/defense OSINT pipeline.\n"
            "Return JSON only with fields: is_military boolean, category string or null.\n"
            "Allowed categories: ATTACK, GEOPOLITICS, PEACE_DEAL, AGREEMENT, DRILL, OTHER_MILITARY.\n\n"
            f"Title: {title}\n"
            f"Excerpt: {text[:800]}"
        )
        for provider in self._available_providers(timeout):
            parsed = await self._chat_json(provider, prompt, temperature=0.0)
            if parsed is None:
                continue
            is_military = bool(parsed.get("is_military", False))
            category = self._parse_category(parsed.get("category")) if is_military else None
            return is_military, category
        return False, None

    async def synthesize_event(
        self, workspace: dict[str, Any], timeout: float | None = None
    ) -> tuple[dict[str, Any] | None, SummarySource | None]:
        """Generate structured event synthesis with provider fallback."""

        # Assemble clean article excerpts so the LLM has direct access to full narrative facts
        evidence_articles: list[str] = []
        for ref in workspace.get("source_refs", []):
            title = ref.get("title", "Dispatch")
            src = ref.get("source_name", "Open Source")
            published = ref.get("published_at", "Recent")
            excerpt = ref.get("text_excerpt", "")
            evidence_articles.append(
                f"- [Source: {src} | Published: {published} | Title: {title}]\n"
                f"  Article Details: {excerpt}"
            )
        articles_block = "\n\n".join(evidence_articles)

        prompt = (
            "You are a senior defense intelligence officer compiling a comprehensive OSINT intelligence event briefing.\n\n"
            "CRITICAL MANDATORY INSTRUCTIONS FOR THE 'summary' FIELD:\n"
            "- The 'summary' MUST be an extensive, detailed synthesis of AT LEAST 4 TO 6 FULL SUBSTANTIVE SENTENCES (forming at least 4 to 5 full lines of rich reporting).\n"
            "- UNDER NO CIRCUMSTANCES should you output a brief 1-line or 2-line summary. Short 1-2 sentence summaries are strictly unacceptable and fail quality standards.\n"
            "- You must thoroughly detail everything contained in the source articles:\n"
            "  1. Strategic Situation & Tactical Actions: Detail the main military event, tactical maneuvers, strikes, deployments, or agreements described.\n"
            "  2. Specific Actors & Units: Name all specific countries, armed forces, defense ministries, military units, command officials, or defense contractors involved.\n"
            "  3. Platforms, Weapons & Quantities: Explicitly include all weapon types, aircraft, ships, missiles, drones, platforms, dollar amounts, and troop numbers cited.\n"
            "  4. Operational Context & Discrepancies: Detail the geographical locations, geopolitical ramifications, timeline developments, and any conflicting claims or uncertainties.\n\n"
            f"SOURCE ARTICLES TO SYNTHESIZE:\n{articles_block[:10000]}\n\n"
            f"STRUCTURED EVIDENCE (Claims, Entities, Timeline):\n"
            f"{json.dumps({'claims': workspace.get('claims', []), 'entities': workspace.get('entities', [])[:30], 'timeline': workspace.get('timeline', []), 'locations': workspace.get('locations', [])}, default=str)[:3500]}\n\n"
            "OUTPUT FORMAT:\n"
            "Return valid JSON ONLY with exact keys: summary, category, claims, timeline, conflicts, locations, uncertainty_statements.\n"
            "Do not wrap in markdown quotes if possible, output pure JSON."
        )
        for provider in self._available_providers(timeout):
            parsed = await self._chat_json(provider, prompt, temperature=0.2)
            if not parsed or not parsed.get("summary"):
                continue
            source = (
                SummarySource.QWEN_PRIMARY
                if provider["name"] == "qwen_primary"
                else SummarySource.OPENROUTER_SECONDARY
            )
            return parsed, source
        return None, None

    async def generate_grounded_answer(
        self,
        question: str,
        event_evidence: list[dict[str, Any]],
        chat_history: list[dict[str, str]] | None = None,
        is_overview: bool = False,
        timeout: float | None = None,
    ) -> tuple[str | None, list[str], AnswerSource | None]:
        """Generate an event-grounded, plain-language assistant answer using provider fallback."""

        history_block = ""
        if chat_history:
            formatted_turns = [
                f"{turn.get('role', 'user').upper()}: {str(turn.get('text', ''))[:300]}"
                for turn in chat_history[-6:]
                if turn.get("text")
            ]
            if formatted_turns:
                history_block = "RECENT CONVERSATION:\n" + "\n".join(formatted_turns) + "\n\n"

        overview_instruction = (
            "The user is asking for the latest or overall news. Summarize ALL provided events "
            "as a clean bulleted list ordered from newest to oldest, with 1-2 simple sentences per event "
            "and the date/location.\n"
            if is_overview
            else ""
        )

        prompt = (
            "You are a helpful news assistant. Answer the user's question using ONLY the retrieved event evidence below.\n"
            "Rules:\n"
            "1. Write in simple, clear, everyday language that anyone can easily understand (avoid dense military jargon).\n"
            "2. Be concise and well-structured (use short bullet points when covering multiple events).\n"
            "3. Mention dates, locations, and any conflicting figures or uncertainty if present in the evidence.\n"
            "4. Only cite event IDs that appear in EVENT_EVIDENCE_JSON.\n"
            f"{overview_instruction}\n"
            f"{history_block}"
            f"QUESTION: {question}\n"
            f"EVENT_EVIDENCE_JSON:\n{json.dumps(event_evidence, default=str)[:12000]}\n\n"
            "Return valid JSON ONLY with fields: answer (string), citations (list of event id strings)."
        )
        for provider in self._available_providers(timeout):
            parsed = await self._chat_json(provider, prompt, temperature=0.2)
            if not parsed or not parsed.get("answer"):
                continue
            source = (
                AnswerSource.QWEN_PRIMARY
                if provider["name"] == "qwen_primary"
                else AnswerSource.OPENROUTER_SECONDARY
            )
            citations = parsed.get("citations") or []
            return str(parsed["answer"]), [str(c) for c in citations], source
        return None, [], None

    def _available_providers(self, override_timeout: float | None = None) -> list[dict[str, Any]]:
        providers: list[dict[str, Any]] = []
        for provider in self._providers:
            if not provider.get("base_url") or not provider.get("model"):
                continue
            if provider["name"] == "openrouter_secondary" and not provider.get("api_key"):
                continue
            provider = dict(provider)
            configured = float(provider.get("timeout") or 30.0)
            if override_timeout is not None:
                provider["timeout"] = float(override_timeout)
            elif configured > 0:
                provider["timeout"] = configured
            else:
                provider["timeout"] = 30.0
            providers.append(provider)
        return providers


    async def _chat_json(
        self, provider: dict[str, Any], prompt: str, *, temperature: float
    ) -> dict[str, Any] | None:
        base_url = str(provider["base_url"]).rstrip("/")
        if not base_url.endswith("/v1"):
            url = f"{base_url}/v1/chat/completions"
        else:
            url = f"{base_url}/chat/completions"

        headers = {"Content-Type": "application/json"}
        if provider.get("api_key"):
            headers["Authorization"] = f"Bearer {provider['api_key']}"
        payload = {
            "model": provider["model"],
            "messages": [{"role": "user", "content": prompt}],
            "temperature": temperature,
        }

        try:
            async with httpx.AsyncClient(timeout=float(provider["timeout"])) as client:
                response = await client.post(url, headers=headers, json=payload)
            if response.status_code != 200:
                logger.warning("%s LLM call returned HTTP %s: %s", provider["name"], response.status_code, response.text[:200])
                return None
            data = response.json()
            message = data.get("choices", [{}])[0].get("message", {})
            content = message.get("content") or ""
            return self._parse_json_content(content)
        except Exception as error:
            logger.warning("%s LLM call failed/timed out: %s", provider["name"], error)
            return None

    def _parse_json_content(self, content: str) -> dict[str, Any] | None:
        if not content:
            return None
        cleaned = content.strip()
        if "```" in cleaned:
            cleaned = "\n".join(
                line for line in cleaned.splitlines() if not line.strip().startswith("```")
            ).strip()
        try:
            parsed = json.loads(cleaned)
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass

        # Robust extraction: find first '{' and matching/last '}'
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end != -1 and end > start:
            try:
                parsed = json.loads(cleaned[start : end + 1])
                if isinstance(parsed, dict):
                    return parsed
            except json.JSONDecodeError:
                pass

        return None

    def _parse_category(self, value: Any) -> Category:
        if isinstance(value, str):
            try:
                return Category(value.upper())
            except ValueError:
                return Category.OTHER_MILITARY
        return Category.OTHER_MILITARY

