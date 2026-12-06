"""Tests for GeminiChatService system_instruction handling and role-tagged multi-turn history."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any, List

import pytest
from google.genai import types as genai_types

import gemini_service as gs


def _extract_all_texts(contents: List[Any]) -> List[str]:
    texts: List[str] = []
    for item in contents:
        if isinstance(item, str):
            texts.append(item)
        elif hasattr(item, "parts") and item.parts:
            for part in item.parts:
                text = getattr(part, "text", None)
                if isinstance(text, str):
                    texts.append(text)
    return texts


class _FakeModels:
    def __init__(self, stream_replies: List[List[str]] | None = None, sync_replies: List[str] | None = None) -> None:
        self.stream_calls: List[dict[str, Any]] = []
        self.sync_calls: List[dict[str, Any]] = []
        self._stream_replies = list(stream_replies or [])
        self._sync_replies = list(sync_replies or [])

    def generate_content_stream(self, *, model: str, contents: Any, config: Any = None):
        self.stream_calls.append({"model": model, "contents": contents, "config": config})
        chunks = self._stream_replies.pop(0) if self._stream_replies else ["ok"]
        for chunk in chunks:
            yield SimpleNamespace(text=chunk)

    def generate_content(self, *, model: str, contents: Any, config: Any = None):
        self.sync_calls.append({"model": model, "contents": contents, "config": config})
        reply = self._sync_replies.pop(0) if self._sync_replies else "ok"
        return SimpleNamespace(text=reply)


class _FakeClient:
    def __init__(self, models: _FakeModels) -> None:
        self.models = models


def _build_service(monkeypatch: pytest.MonkeyPatch, fake_models: _FakeModels) -> gs.GeminiChatService:
    fake_client = _FakeClient(fake_models)

    class _ClientFactory:
        def __init__(self, api_key: str | None = None) -> None:
            self.api_key = api_key
            self.models = fake_models

    monkeypatch.setattr(gs, "GEMINI_API_KEY", "test-api-key")
    monkeypatch.setattr(gs, "_get_client_cls", lambda: _ClientFactory)
    monkeypatch.setattr(gs, "_client", fake_client)

    service = gs.GeminiChatService()
    monkeypatch.setattr(gs, "_client", fake_client)
    return service


@pytest.mark.asyncio
async def test_stream_chat_passes_system_instruction_and_role_tagged_history(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake_models = _FakeModels(
        stream_replies=[
            ["Ask My Resume ", "used LangChain and FAISS."],
            ["It achieved 95% ", "resume response coverage."],
        ]
    )
    service = _build_service(monkeypatch, fake_models)

    sys_inst = "You are the portfolio guide for Ask My Resume. Answer directly."
    sid = service.create_chat("sess-stream-1", system_instruction=sys_inst)
    assert sid == "sess-stream-1"

    # Turn 1
    q1 = "How was Ask My Resume built?"
    chunks_1 = [c async for c in service.send_message_stream(sid, q1)]
    assert "".join(chunks_1) == "Ask My Resume used LangChain and FAISS."

    assert len(fake_models.stream_calls) == 1
    call1 = fake_models.stream_calls[0]
    assert isinstance(call1["config"], genai_types.GenerateContentConfig)
    assert call1["config"].system_instruction == sys_inst

    contents1 = call1["contents"]
    assert len(contents1) == 1
    assert isinstance(contents1[0], genai_types.Content)
    assert contents1[0].role == "user"
    assert [p.text for p in contents1[0].parts] == [q1]

    joined1 = " ".join(_extract_all_texts(contents1)).lower()
    assert "acknowledge" not in joined1
    assert "i understand the system instruction" not in joined1

    # Turn 2 — must include Turn 1 user + model history before Turn 2 user turn
    q2 = "What outcomes did it achieve?"
    chunks_2 = [c async for c in service.send_message_stream(sid, q2)]
    assert "".join(chunks_2) == "It achieved 95% resume response coverage."

    assert len(fake_models.stream_calls) == 2
    call2 = fake_models.stream_calls[1]
    assert isinstance(call2["config"], genai_types.GenerateContentConfig)
    assert call2["config"].system_instruction == sys_inst

    contents2 = call2["contents"]
    assert len(contents2) == 3
    assert all(isinstance(c, genai_types.Content) for c in contents2)
    assert [c.role for c in contents2] == ["user", "model", "user"]
    assert [[p.text for p in c.parts] for c in contents2] == [
        [q1],
        ["Ask My Resume used LangChain and FAISS."],
        [q2],
    ]

    joined2 = " ".join(_extract_all_texts(contents2)).lower()
    assert "acknowledge" not in joined2
    assert "i understand the system instruction" not in joined2

    history = service.get_chat_history(sid)
    assert len(history) == 4
    assert [(h["role"], h["content"]) for h in history] == [
        ("user", q1),
        ("model", "Ask My Resume used LangChain and FAISS."),
        ("user", q2),
        ("model", "It achieved 95% resume response coverage."),
    ]


def test_sync_chat_passes_system_instruction_and_role_tagged_history(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake_models = _FakeModels(
        sync_replies=[
            "Research GPT combined Serper, Browserless, and LangChain.",
            "It summarized roughly 8 articles per query.",
        ]
    )
    service = _build_service(monkeypatch, fake_models)

    sys_inst = "You are the portfolio guide for Research GPT. Answer directly."
    sid = service.create_chat("sess-sync-1", system_instruction=sys_inst)
    assert sid == "sess-sync-1"

    q1 = "How did Research GPT browse the web?"
    r1 = service.send_message_sync(sid, q1)
    assert r1 == "Research GPT combined Serper, Browserless, and LangChain."

    assert len(fake_models.sync_calls) == 1
    call1 = fake_models.sync_calls[0]
    assert isinstance(call1["config"], genai_types.GenerateContentConfig)
    assert call1["config"].system_instruction == sys_inst

    contents1 = call1["contents"]
    assert len(contents1) == 1
    assert isinstance(contents1[0], genai_types.Content)
    assert contents1[0].role == "user"
    assert [p.text for p in contents1[0].parts] == [q1]

    joined1 = " ".join(_extract_all_texts(contents1)).lower()
    assert "acknowledge" not in joined1
    assert "i understand the system instruction" not in joined1

    # Turn 2
    q2 = "How many sources did it summarize?"
    r2 = service.send_message_sync(sid, q2)
    assert r2 == "It summarized roughly 8 articles per query."

    assert len(fake_models.sync_calls) == 2
    call2 = fake_models.sync_calls[1]
    assert isinstance(call2["config"], genai_types.GenerateContentConfig)
    assert call2["config"].system_instruction == sys_inst

    contents2 = call2["contents"]
    assert len(contents2) == 3
    assert all(isinstance(c, genai_types.Content) for c in contents2)
    assert [c.role for c in contents2] == ["user", "model", "user"]
    assert [[p.text for p in c.parts] for c in contents2] == [
        [q1],
        ["Research GPT combined Serper, Browserless, and LangChain."],
        [q2],
    ]


def test_non_chat_string_callers_keep_existing_semantics(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake_models = _FakeModels(
        stream_replies=[["streamed string reply"]],
        sync_replies=['{"summary": "NVDA grew revenue.", "sources": []}', "sync string reply"],
    )
    service = _build_service(monkeypatch, fake_models)

    # Search uses string prompt + google_search tool, no system_instruction
    service.search("NVDA latest earnings")
    assert len(fake_models.sync_calls) == 1
    search_call = fake_models.sync_calls[0]
    assert isinstance(search_call["contents"], list)
    assert all(isinstance(x, str) for x in search_call["contents"])
    assert search_call["config"].system_instruction is None
    assert search_call["config"].tools

    # Direct _GenerativeModel string caller preserves list[str]
    direct_resp = gs._GenerativeModel("gemini-3.5-flash-lite").generate_content(contents="plain sync prompt")
    assert direct_resp == {"text": "sync string reply"}
    assert fake_models.sync_calls[1]["contents"] == ["plain sync prompt"]
    assert fake_models.sync_calls[1]["config"] is None

    # Direct _generate_content_stream string caller preserves list[str]
    streamed = list(gs._generate_content_stream(model="gemini-3.5-flash-lite", contents="plain prompt"))
    assert streamed == ["streamed string reply"]
    assert fake_models.stream_calls[0]["contents"] == ["plain prompt"]
    assert fake_models.stream_calls[0]["config"] is None
