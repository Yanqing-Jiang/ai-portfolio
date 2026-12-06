# --- Gemini Service Function/Class Map ---
# Class: GeminiChatService
#   Role: Manages Gemini chat/search sessions with async streaming and sync helpers.
#   Called from: backend/main.py (HTTP chat endpoints), backend/linkedin_photo/service.py (captioning), analytics.core.intent_impl.detection (indirect via _GenerativeModel).
#   Invokes: _genai_configure, _GenerativeModel, _generate_content_stream.
#   Why: Centralizes Gemini bootstrap and request routing so downstream features avoid SDK coupling.
# Function: _prepare_messages
#   Role: Builds role-tagged conversation payloads (history + new user turn).
#   Called from: GeminiChatService._build_contents (used by send_message_stream, send_message_sync).
#   Invokes: None.
#   Why: Keeps multi-turn message formatting consistent between streaming and sync flows.
# Function: _get_client_cls
#   Role: Lazily discover google.genai.Client without hard dependency failures.
#   Called from: GeminiChatService.__init__, _ensure_client, _genai_configure.
#   Invokes: getattr on google.genai.
#   Why: Allows imports to succeed when google-genai is stubbed or absent.
# Function: _ensure_client
#   Role: Instantiate and cache the Gemini client when available.
#   Called from: _GenerativeModel.generate_content, _generate_content_stream.
#   Invokes: _get_client_cls.
#   Why: Defers client creation until first use so optional dependency stays optional.
# Function: _genai_configure
#   Role: Configure the Gemini client with an API key when the SDK is present.
#   Called from: GeminiChatService.__init__, tests.analytics.test_classification_latency, analytics.core.intent_impl.detection._classify_with_gemini.
#   Invokes: _get_client_cls.
#   Why: Provides explicit configuration hook without requiring google-genai at import time.
# Class: _GenerativeModel
#   Role: Minimal wrapper that mirrors google.genai.GenerativeModel.generate_content.
#   Called from: GeminiChatService.__init__/send_message_sync/search, analytics services/tests that bypass GeminiChatService.
#   Invokes: _ensure_client.
#   Why: Keeps SDK usage localized and mockable for tests.
# Function: _generate_content_stream
#   Role: Yield streaming text chunks from Gemini models.
#   Called from: GeminiChatService.send_message_stream.
#   Invokes: _ensure_client.
#   Why: Enables SSE-style streaming without binding callers to google-genai types.

import os
import asyncio
import json
from typing import AsyncGenerator, Optional, List, Dict, Any, Generator
from types import SimpleNamespace
try:
    from google import genai as google_genai  # type: ignore
    from google.genai import types as genai_types  # type: ignore
except ImportError:  # pragma: no cover - optional dependency
    google_genai = None  # type: ignore
    genai_types = None  # type: ignore
from dotenv import load_dotenv
from pathlib import Path

# Load environment variables
env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=env_path, override=False)

# Configure Gemini API
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if not GEMINI_API_KEY:
    print("GEMINI_API_KEY not found in environment variables")
    print("Please set GEMINI_API_KEY in your .env file")

if GEMINI_API_KEY:
    # Inline minimal shim configure
    pass

# Generic project chat + headshot prompt expansion. gemini-3.1-flash-lite-preview
# was shut down 2026-05-25 (requests were being routed to gemini-3.1-flash-lite).
# Rollback: GEMINI_CHAT_MODEL=gemini-3.1-flash-lite
GEMINI_CHAT_MODEL = os.getenv("GEMINI_CHAT_MODEL", "gemini-3.5-flash-lite")

class GeminiChatService:
    def __init__(self):
        self.model = None
        if GEMINI_API_KEY and _get_client_cls() is not None:
            _genai_configure(api_key=GEMINI_API_KEY)
            self.model = _GenerativeModel(GEMINI_CHAT_MODEL)
        self.chats = {}  # Store chat sessions by session_id
    
    def create_chat(self, session_id: str, system_instruction: str = None) -> str:
        """Create a new chat session"""
        if not GEMINI_API_KEY or not self.model:
            return None

        normalized_instruction = (
            system_instruction
            if isinstance(system_instruction, str) and system_instruction.strip()
            else None
        )
        self.chats[session_id] = {
            'history': [],
            'system_instruction': normalized_instruction,
        }
        return session_id

    def _prepare_messages(self, session_id: str, user_message: str) -> List[Dict[str, Any]]:
        """Prepare role-tagged conversation messages for Gemini API (history + new turn)."""
        chat_session = self.chats.get(session_id, {'history': [], 'system_instruction': None})

        messages: List[Dict[str, Any]] = []

        # Add conversation history
        for msg in chat_session['history']:
            messages.append({
                'role': msg['role'],
                'parts': [{'text': msg['content']}],
            })

        # Add the new user message
        messages.append({
            'role': 'user',
            'parts': [{'text': user_message}],
        })

        return messages

    def _build_contents(self, session_id: str, user_message: str) -> List[Any]:
        """Build role-tagged genai_types.Content objects for history + the new user turn."""
        return _coerce_contents(self._prepare_messages(session_id, user_message))

    async def send_message_stream(self, session_id: str, message: str) -> AsyncGenerator[str, None]:
        """Send a message and stream the response (via google-genai)."""
        if not GEMINI_API_KEY or not self.model:
            yield "Error: Gemini API not configured"
            return

        if session_id not in self.chats:
            yield "Error: Chat session not found"
            return

        try:
            chat_session = self.chats[session_id]
            system_instruction = chat_session.get('system_instruction')
            contents = self._build_contents(session_id, message)

            generation_config = {
                "temperature": 0.7,
                "top_p": 0.8,
                "top_k": 40,
                "max_output_tokens": 8192,
            }

            # Stream the response with no buffering via shim
            full_response = ""
            chunk_count = 0
            print(f"Starting Gemini response streaming for session {session_id}")  # Debug log
            model_name = getattr(self.model, 'model_name', GEMINI_CHAT_MODEL) if self.model else GEMINI_CHAT_MODEL
            for chunk_text in _generate_content_stream(
                model=model_name,
                contents=contents,
                generation_config=generation_config,
                system_instruction=system_instruction,
            ):
                if chunk_text:
                    full_response += chunk_text
                    print(f"Gemini service yielding chunk {chunk_count}: '{chunk_text[:50]}...'")  # Debug log
                    yield chunk_text
                    await asyncio.sleep(0)
                    chunk_count += 1

            print(f"Gemini service completed, total chunks: {chunk_count}")  # Debug log

            # Update chat history across all turns
            if session_id in self.chats and full_response:
                self.chats[session_id]['history'].append({'role': 'user', 'content': message})
                self.chats[session_id]['history'].append({'role': 'model', 'content': full_response})

        except Exception as e:
            print(f"Gemini streaming error: {e}")  # Debug log
            yield f"Error: {str(e)}"

    def send_message_sync(self, session_id: str, message: str) -> str:
        """Send message synchronously without streaming"""
        if not GEMINI_API_KEY or not self.model:
            return "Error: Gemini API not configured"

        if session_id not in self.chats:
            return "Error: Chat session not found"

        try:
            chat_session = self.chats[session_id]
            system_instruction = chat_session.get('system_instruction')
            contents = self._build_contents(session_id, message)

            model_name = getattr(self.model, 'model_name', GEMINI_CHAT_MODEL) if self.model else GEMINI_CHAT_MODEL
            resp = _GenerativeModel(
                model_name,
                {"temperature": 0.7, "top_p": 0.8, "top_k": 40, "max_output_tokens": 8192},
                system_instruction=system_instruction,
            ).generate_content(contents=contents)
            text = (resp or {}).get('text') if isinstance(resp, dict) else None

            # Update chat history across all turns
            if session_id in self.chats and text:
                self.chats[session_id]['history'].append({'role': 'user', 'content': message})
                self.chats[session_id]['history'].append({'role': 'model', 'content': text})
            return text or ""
        except Exception as e:
            return f"Error during message processing: {str(e)}"
    
    def get_chat_history(self, session_id: str) -> List[Dict[str, str]]:
        """Get chat history for a session"""
        return self.chats.get(session_id, {}).get('history', [])
    
    def clear_chat_history(self, session_id: str):
        """Clear chat history for a session"""
        if session_id in self.chats:
            self.chats[session_id]['history'] = []
    
    def delete_chat(self, session_id: str):
        """Delete a chat session"""
        if session_id in self.chats:
            del self.chats[session_id]

    def search(self, query: str, *, max_results: int = 5, context: Optional[str] = None) -> Dict[str, Any]:
        """Run a Gemini web search and return structured summary data."""

        if not GEMINI_API_KEY or not self.model:
            raise RuntimeError("Gemini API not configured")

        prompt_lines = [
            "Use Google search to gather up-to-date information relevant to the analytics query below.",
            f"Query: {query}",
        ]
        if context:
            prompt_lines.append(f"Context: {context}")
        prompt_lines.append("Return your answer strictly as JSON with keys 'summary' (<=75 words) and 'sources'.")
        prompt_lines.append("'sources' must be an array of objects with fields 'title', 'url', 'snippet', and optional 'published_at'.")
        prompt = "\n".join(prompt_lines)

        generation_config = {
            "temperature": 0.3,
            "top_p": 0.8,
            "top_k": 40,
            "max_output_tokens": 1024,
        }

        try:
            response = _GenerativeModel(getattr(self.model, 'model_name', GEMINI_CHAT_MODEL) if self.model else GEMINI_CHAT_MODEL, generation_config).generate_content(
                contents=prompt,
                tools=[{"google_search": {}}],
            )
        except Exception as exc:
            raise RuntimeError(f"Gemini search failed: {exc}") from exc

        text_output = getattr(response, "text", None)
        if not text_output:
            parts: List[str] = []
            for candidate in getattr(response, "candidates", []) or []:
                content = getattr(candidate, "content", None)
                if not content:
                    continue
                for part in getattr(content, "parts", []) or []:
                    segment = getattr(part, "text", None)
                    if segment:
                        parts.append(segment)
            text_output = "\n".join(parts)

        if not text_output:
            return {"summary": "", "sources": [], "model": getattr(self.model, 'model_name', GEMINI_CHAT_MODEL)}

        try:
            data = json.loads(text_output)
        except json.JSONDecodeError:
            data = {"summary": text_output.strip(), "sources": []}

        if not isinstance(data, dict):
            data = {"summary": str(data), "sources": []}

        sources = data.get("sources")
        if isinstance(sources, list):
            data["sources"] = sources[:max_results]
        else:
            data["sources"] = []

        data.setdefault("model", getattr(self.model, 'model_name', GEMINI_CHAT_MODEL))
        return data

# --- Inline shim for google-genai (local to this module) ---
_client: Optional[Any] = None


def _get_client_cls() -> Optional[type[Any]]:
    if google_genai is None:
        return None
    return getattr(google_genai, "Client", None)


def _ensure_client() -> Any:
    global _client
    if _client is None:
        client_cls = _get_client_cls()
        if client_cls is None:
            raise RuntimeError("Gemini client unavailable; install google-genai or provide GEMINI_API_KEY")
        _client = client_cls()
    return _client


def _genai_configure(*, api_key: str) -> None:
    global _client
    client_cls = _get_client_cls()
    if client_cls is None:
        raise RuntimeError("Gemini client unavailable; install google-genai before configuring")
    _client = client_cls(api_key=api_key)


def _make_text_part(text: str) -> Any:
    if hasattr(genai_types.Part, "from_text"):
        return genai_types.Part.from_text(text=text)
    return genai_types.Part(text=text)


def _coerce_contents(contents: Any) -> List[Any]:
    """Coerce caller contents while preserving role-tagged Content turns and string lists."""
    if isinstance(contents, str):
        return [contents]

    content_cls = getattr(genai_types, "Content", None) if genai_types is not None else None
    part_cls = getattr(genai_types, "Part", None) if genai_types is not None else None

    if content_cls is not None and isinstance(contents, content_cls):
        return [contents]

    if isinstance(contents, list):
        has_structured = any(
            (content_cls is not None and isinstance(entry, content_cls))
            or (isinstance(entry, dict) and "role" in entry and "parts" in entry)
            for entry in contents
        )
        if has_structured:
            structured: List[Any] = []
            for entry in contents:
                if content_cls is not None and isinstance(entry, content_cls):
                    structured.append(entry)
                elif isinstance(entry, dict) and "role" in entry and "parts" in entry:
                    part_objs: List[Any] = []
                    for p in entry.get("parts") or []:
                        if isinstance(p, str):
                            part_objs.append(_make_text_part(p))
                        elif isinstance(p, dict) and isinstance(p.get("text"), str):
                            part_objs.append(_make_text_part(p["text"]))
                        elif part_cls is not None and isinstance(p, part_cls):
                            part_objs.append(p)
                    if part_objs:
                        structured.append(genai_types.Content(role=entry["role"], parts=part_objs))
                elif isinstance(entry, str):
                    structured.append(genai_types.Content(role="user", parts=[_make_text_part(entry)]))
            return structured

        content_list: List[str] = []
        for entry in contents:
            if isinstance(entry, dict) and "parts" in entry:
                for p in entry.get("parts") or []:
                    text = p.get("text") if isinstance(p, dict) else (p if isinstance(p, str) else None)
                    if isinstance(text, str):
                        content_list.append(text)
            elif isinstance(entry, str):
                content_list.append(entry)
        return content_list

    return [str(contents)]


class _GenerativeModel:
    def __init__(
        self,
        model_name: str,
        generation_config: Optional[Dict[str, Any]] = None,
        system_instruction: Optional[str] = None,
    ) -> None:
        self.model_name = model_name
        self._gen_cfg = dict(generation_config or {})
        self._system_instruction = system_instruction

    def generate_content(
        self,
        *,
        contents: Any,
        tools: Optional[List[Dict[str, Any]]] = None,
        system_instruction: Optional[str] = None,
        **_: Any,
    ) -> Dict[str, Any]:
        client = _ensure_client()
        tool_objs: Optional[List[genai_types.Tool]] = None
        if tools:
            for item in tools:
                if isinstance(item, dict) and ("google_search" in item):
                    tool_objs = tool_objs or []
                    tool_objs.append(genai_types.Tool(google_search=genai_types.GoogleSearch()))
        cfg_dict = dict(self._gen_cfg)
        effective_sys_inst = system_instruction if system_instruction is not None else self._system_instruction
        if effective_sys_inst:
            cfg_dict["system_instruction"] = effective_sys_inst
        if tool_objs is not None:
            cfg_dict["tools"] = tool_objs
        config = genai_types.GenerateContentConfig(**cfg_dict) if cfg_dict else None

        payload_contents = _coerce_contents(contents)

        resp = client.models.generate_content(model=self.model_name, contents=payload_contents, config=config)

        def _extract_text_from_dict(payload: Dict[str, Any]) -> Optional[str]:
            candidates = payload.get("candidates")
            if isinstance(candidates, list):
                for candidate in candidates:
                    content = candidate.get("content") if isinstance(candidate, dict) else None
                    parts = content.get("parts") if isinstance(content, dict) else None
                    if isinstance(parts, list):
                        for part in parts:
                            text = part.get("text") if isinstance(part, dict) else None
                            if isinstance(text, str) and text.strip():
                                return text
            text_value = payload.get("text")
            if isinstance(text_value, str) and text_value.strip():
                return text_value
            return None

        for attr in ("to_dict", "model_dump"):
            fn = getattr(resp, attr, None)
            if callable(fn):
                try:
                    data = fn()
                    if isinstance(data, dict):
                        text = _extract_text_from_dict(data)
                        if text:
                            data["text"] = text
                        return data
                except Exception:
                    pass

        text = getattr(resp, "text", None)
        if not isinstance(text, str) or not text.strip():
            try:
                data_dict = resp.to_dict()  # type: ignore[attr-defined]
                if isinstance(data_dict, dict):
                    text = _extract_text_from_dict(data_dict) or ""
            except Exception:
                text = ""
        return {"text": text} if isinstance(text, str) and text else {}


def _generate_content_stream(
    *,
    model: str,
    contents: Any,
    generation_config: Optional[Dict[str, Any]] = None,
    tools: Optional[List[Dict[str, Any]]] = None,
    system_instruction: Optional[str] = None,
):
    client = _ensure_client()
    cfg_dict = dict(generation_config or {})
    if system_instruction:
        cfg_dict["system_instruction"] = system_instruction
    tool_objs: Optional[List[genai_types.Tool]] = None
    if tools:
        for item in tools:
            if isinstance(item, dict) and ("google_search" in item):
                tool_objs = tool_objs or []
                tool_objs.append(genai_types.Tool(google_search=genai_types.GoogleSearch()))
    if tool_objs is not None:
        cfg_dict["tools"] = tool_objs
    config = genai_types.GenerateContentConfig(**cfg_dict) if cfg_dict else None

    payload_contents = _coerce_contents(contents)

    for chunk in client.models.generate_content_stream(model=model, contents=payload_contents, config=config):
        text = getattr(chunk, 'text', None)
        if isinstance(text, str) and text:
            yield text

# Global instance
gemini_service = GeminiChatService()

