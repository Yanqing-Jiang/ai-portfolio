"""Attribution capture (migration 014), Haiku 5.x request adaptation, and the
configurable OAuth client-keys path."""
from pathlib import Path

import pytest

from attribution import ATTRIBUTION_CAPS, ATTRIBUTION_COLUMNS, AttributionFields
from shared.anthropic_compat import adapt_request


def test_attribution_sanitizes_and_caps():
    fields = AttributionFields(
        referrer="https://news.ycombinator.com/item?id=1\n",
        utm_source="  linkedin ",
        utm_medium=123,                 # non-string -> dropped
        utm_campaign="x" * 5000,        # oversized -> truncated
        utm_term="",                    # empty -> None
        utm_content="a\x00b\x1fc",      # control chars removed
        landing_path="/consult",
    )
    assert fields.referrer == "https://news.ycombinator.com/item?id=1"
    assert fields.utm_source == "linkedin"
    assert fields.utm_medium is None
    assert len(fields.utm_campaign) == ATTRIBUTION_CAPS["utm_campaign"]
    assert fields.utm_term is None
    assert fields.utm_content == "abc"
    assert fields.attribution_values()[-1] == "/consult"
    assert len(fields.attribution_values()) == len(ATTRIBUTION_COLUMNS) == 7


def test_request_models_accept_attribution_and_ignore_unknown():
    import main

    req = main.IntakeBriefRequest(
        session="s", utm_source="google", landing_path="/", gclid="ignored",
    )
    assert req.utm_source == "google"
    assert not hasattr(req, "gclid")
    free = main.FreeConsultRequest(
        slot_start="2030-01-01T10:00:00-08:00", name="A", email="a@example.com",
        referrer=["not", "a", "string"],
    )
    assert free.referrer is None
    assert main.BookingCheckoutRequest.model_fields.keys() >= set(ATTRIBUTION_COLUMNS)


def test_migration_014_matches_caps():
    sql = (Path(__file__).resolve().parents[1] / "migrations" / "014_attribution_columns.sql").read_text()
    for table in ("intake_briefs", "bookings"):
        for column in ATTRIBUTION_COLUMNS:
            assert f"ADD COLUMN IF NOT EXISTS {column} TEXT" in sql
        assert f"ALTER TABLE public.{table}" in sql
    for column, cap in ATTRIBUTION_CAPS.items():
        assert f"char_length({column}), 0) <= {cap}" in sql


@pytest.mark.parametrize("model", ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-4-8"])
def test_adapt_request_drops_sampling_on_new_models(model):
    out = adapt_request({"model": model, "temperature": 0.3, "top_p": 0.9, "top_k": 5, "max_tokens": 10})
    assert not {"temperature", "top_p", "top_k"} & out.keys()


def test_adapt_request_haiku5_defaults_thinking_off_but_respects_caller():
    assert adapt_request({"model": "claude-haiku-5-5"})["thinking"] == {"type": "disabled"}
    explicit = {"type": "adaptive"}
    assert adapt_request({"model": "claude-haiku-5-5", "thinking": explicit})["thinking"] is explicit
    assert "thinking" not in adapt_request({"model": "claude-sonnet-5-5"})


def test_adapt_request_keeps_haiku45_rollback_unchanged():
    req = {"model": "claude-haiku-4-5-20251001", "temperature": 0.3}
    assert adapt_request(req) == req


def test_client_keys_path_env_override(monkeypatch, tmp_path):
    import google_oauth

    token = tmp_path / "token" / "credentials.json"
    monkeypatch.delenv("GOOGLE_OAUTH_CLIENT_KEYS_PATH", raising=False)
    assert google_oauth.client_keys_path(token) == token.parent / "gcp-oauth.keys.json"
    monkeypatch.setenv("GOOGLE_OAUTH_CLIENT_KEYS_PATH", str(tmp_path / "ro" / "keys.json"))
    assert google_oauth.client_keys_path(token) == tmp_path / "ro" / "keys.json"


def test_read_credentials_uses_separate_client_keys(monkeypatch, tmp_path):
    import json

    import google_oauth

    token_dir = tmp_path / "token"; token_dir.mkdir()
    ro_dir = tmp_path / "ro"; ro_dir.mkdir()
    (token_dir / "credentials.json").write_text(json.dumps({"refresh_token": "r"}))
    (ro_dir / "gcp-oauth.keys.json").write_text(json.dumps({"installed": {"client_id": "cid", "client_secret": "cs"}}))
    monkeypatch.setenv("GOOGLE_OAUTH_CLIENT_KEYS_PATH", str(ro_dir / "gcp-oauth.keys.json"))
    info = google_oauth.read_credentials_info(token_dir / "credentials.json")
    assert info["client_id"] == "cid" and info["client_secret"] == "cs"


@pytest.mark.parametrize("model_name", ["IntakeBriefRequest", "BookingCheckoutRequest", "FreeConsultRequest"])
def test_oversized_attribution_is_truncated_never_422(model_name):
    """A long referrer/UTM must never break an intake or booking request."""
    import main

    base = {
        "IntakeBriefRequest": {"session": "s"},
        "BookingCheckoutRequest": {"session_type": "30", "slot_start": "2030-01-01T10:00:00-08:00",
                                   "name": "A", "email": "a@example.com"},
        "FreeConsultRequest": {"slot_start": "2030-01-01T10:00:00-08:00", "name": "A", "email": "a@example.com"},
    }[model_name]
    huge = {name: "https://example.com/?q=" + "z" * 20000 for name in ATTRIBUTION_COLUMNS}
    req = getattr(main, model_name).model_validate({**base, **huge})  # must not raise
    for name in ATTRIBUTION_COLUMNS:
        assert len(getattr(req, name)) == ATTRIBUTION_CAPS[name]
