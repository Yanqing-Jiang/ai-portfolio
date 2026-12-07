"""Regression tests for comp_financials Q4 quarter-gap guidance in Conversational Analytics."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from conversational_analytics.agent import SYSTEM_PROMPT, SYSTEM_PROMPT_BASE  # noqa: E402
from conversational_analytics.tools.sql_tool import SQL_TOOL_DEFINITION  # noqa: E402


def test_agent_system_prompt_documents_missing_q4_and_forbids_fabrication():
    for prompt in (SYSTEM_PROMPT_BASE, SYSTEM_PROMPT):
        lower = prompt.lower()
        assert "comp_financials" in lower
        assert "q4" in lower
        assert "not in the dataset" in lower
        assert "actual periods returned" in lower
        assert "last 8 quarters" in lower
        assert "never invent" in lower or "do not infer" in lower


def test_sql_tool_description_documents_missing_q4_and_forbids_deriving_q4():
    desc = SQL_TOOL_DEFINITION["description"].lower()
    assert "comp_financials" in desc
    assert "q4" in desc
    assert "not in the dataset" in desc or "not in comp_financials" in desc
    assert "never invent or derive" in desc
