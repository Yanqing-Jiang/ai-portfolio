"""Per-model request adjustments for the Anthropic Messages API.

The Haiku routes (generative UI, conversational analytics, intake UI) were
written for Claude Haiku 4.5. Claude Haiku 5.5 (the default since 2026-12)
differs in ways that matter to this code (verified live 2026-12-03):

- `temperature` / `top_p` / `top_k` return 400 ("deprecated for this model").
- `thinking: {"type": "enabled", "budget_tokens": N}` returns 400.
- Assistant prefill returns 400.
- Omitting `thinking` runs adaptive thinking. `{"type": "disabled"}` is still
  accepted, and forced `tool_choice` still works.

`adapt_request()` keeps one code path working on both generations, so an env
rollback to Haiku 4.5 (`GENUI_CLAUDE_MODEL`, `CONV_ANALYTICS_CLAUDE_MODEL`,
`INTAKE_UI_MODEL`) needs no code change.
"""
from __future__ import annotations

import re
from typing import Any, Dict

SAMPLING_PARAMS = ("temperature", "top_p", "top_k")

# Model families that reject non-default sampling parameters. Haiku 4.5, Sonnet
# 4.x/4.6 and Opus <= 4.6 still accept them.
_NO_SAMPLING = re.compile(
    r"claude-(?:haiku-[5-9]|sonnet-[5-9]|opus-[5-9]|opus-4-[7-9]|fable|mythos)"
)
# Haiku 5.x runs adaptive thinking when `thinking` is omitted. These routes are
# latency-sensitive, small-`max_tokens` calls that were tuned without thinking.
_HAIKU_5_PLUS = re.compile(r"claude-haiku-[5-9]")


def rejects_sampling(model: str | None) -> bool:
    return bool(model and _NO_SAMPLING.search(model))


def is_haiku_5_plus(model: str | None) -> bool:
    return bool(model and _HAIKU_5_PLUS.search(model))


def adapt_request(kwargs: Dict[str, Any]) -> Dict[str, Any]:
    """Return a copy of Messages API kwargs that the target model accepts.

    - Drops sampling params on models that reject them.
    - On Haiku 5.x, defaults `thinking` to disabled when the caller set none,
      preserving Haiku 4.5's no-thinking latency and token budget.
    """
    out = dict(kwargs)
    model = out.get("model")
    if rejects_sampling(model):
        for name in SAMPLING_PARAMS:
            out.pop(name, None)
    if is_haiku_5_plus(model) and "thinking" not in out:
        out["thinking"] = {"type": "disabled"}
    return out
