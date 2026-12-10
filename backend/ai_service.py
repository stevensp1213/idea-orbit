"""
ai_service.py
BYOK (Bring Your Own Key) Gemini API 詞庫擴充模組。
使用者於前端填入自己的 Gemini API Key，請求直達後端轉呼 Gemini，不會寫入伺服器磁碟或日誌。
"""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from typing import Any

from .xlsx_service import DEFAULT_NIPPON_PALETTE


def _build_prompt(
    category_name: str,
    existing_words: list[str],
    languages: list[dict[str, Any]],
    user_prompt: str,
    count: int,
) -> str:
    lang_desc = ", ".join(
        f"{lang['code']} ({lang.get('label', lang['code'])})" for lang in languages
    )
    existing_preview = ", ".join(existing_words[:18]) if existing_words else "(none)"
    extra = user_prompt.strip() or "適合繪畫插畫、文字故事、產品設計或創意企劃聯想的鮮明意象與具體關鍵字"

    return (
        f"You are a versatile creative brainstorming assistant (supporting illustration, storytelling, product design, and conceptual art).\n"
        f"Generate exactly {count} NEW, concise, evocative keywords for the category: \"{category_name}\".\n"
        f"Context / Direction: {extra}\n"
        f"Avoid duplicating these existing words: {existing_preview}\n"
        f"Required language codes: {lang_desc}\n"
        f"Return STRICTLY a JSON array of objects. Each object must have the shape:\n"
        f'{{"texts": {{"<CODE>": "<short 1-4 word keyword>"}}}}\n'
        f"Include every requested language code in \"texts\"."
    )


def _normalize_ai_items(raw_json_text: str, languages: list[dict[str, Any]], category_name: str) -> list[dict]:
    cleaned = raw_json_text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`")
        if cleaned.startswith("json"):
            cleaned = cleaned[4:].strip()

    parsed = json.loads(cleaned)
    if isinstance(parsed, dict) and "items" in parsed:
        parsed = parsed["items"]
    if not isinstance(parsed, list):
        raise ValueError("AI 回應格式非預期清單。")

    lang_codes = [str(l["code"]).upper() for l in languages if l.get("code")]
    out: list[dict] = []
    for idx, entry in enumerate(parsed):
        raw_texts = entry.get("texts") if isinstance(entry, dict) else None
        if not isinstance(raw_texts, dict):
            continue
        texts: dict[str, str] = {}
        fallback = next((str(v).strip() for v in raw_texts.values() if str(v).strip()), "")
        if not fallback:
            continue
        for code in lang_codes:
            val = str(raw_texts.get(code) or raw_texts.get(code.lower()) or fallback).strip()
            texts[code] = val
        out.append(
            {
                "id": f"ai-{abs(hash(category_name + fallback)) % 100000}-{idx}",
                "texts": texts,
                "nippon": dict(DEFAULT_NIPPON_PALETTE[idx % len(DEFAULT_NIPPON_PALETTE)]),
            }
        )
    if not out:
        raise ValueError("AI 未生成有效的詞彙項目。")
    return out


def expand_words_with_gemini(
    api_key: str,
    category_name: str,
    existing_words: list[str],
    languages: list[dict[str, Any]],
    user_prompt: str = "",
    count: int = 6,
    model: str = "gemini-2.5-flash",
) -> list[dict]:
    clean_key = (api_key or "").strip()
    if not clean_key:
        raise ValueError("請先輸入您自己的 Gemini API Key（BYOK）。")

    safe_count = max(2, min(int(count or 6), 12))
    prompt = _build_prompt(category_name, existing_words, languages, user_prompt, safe_count)

    # 優先使用官方 google-genai SDK（容器環境），否則使用標準庫 urllib（免額外依賴本機可跑）
    try:
        from google import genai  # type: ignore
        from google.genai import types  # type: ignore

        client = genai.Client(api_key=clean_key)
        response = client.models.generate_content(
            model=model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.9,
            ),
        )
        return _normalize_ai_items(response.text or "[]", languages, category_name)
    except ImportError:
        pass

    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    payload = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "temperature": 0.9,
            },
        }
    ).encode("utf-8")

    req = urllib.request.Request(
        endpoint,
        data=payload,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": clean_key,
        },
    )

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        err_msg = exc.read().decode("utf-8", errors="replace")
        raise ValueError(f"Gemini API 回應錯誤（HTTP {exc.code}）：{err_msg[:200]}") from exc
    except urllib.error.URLError as exc:
        raise ValueError(f"無法連線至 Gemini API：{exc.reason}") from exc

    candidates = body.get("candidates") or []
    parts = (candidates[0].get("content") or {}).get("parts") if candidates else []
    text = "".join(str(p.get("text") or "") for p in parts)
    return _normalize_ai_items(text or "[]", languages, category_name)
