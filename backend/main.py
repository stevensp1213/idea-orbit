"""
main.py
Idea Orbit v0.6.0 — FastAPI 生產級容器入口。
提供多分頁 Excel (.xlsx) / CSV 解析與匯出、Google Sheet 代理、BYOK Gemini AI 詞庫擴充，
預留 Google 登入狀態窗口，並同源託管 frontend/ 靜態前端。
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

import httpx
from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .ai_service import expand_words_with_gemini
from .xlsx_service import (
    build_csv_bytes,
    build_xlsx_bytes,
    filter_wordbank_preset,
    load_default_wordbank_file,
    normalize_google_sheet_candidates,
    parse_csv_bytes,
    parse_xlsx_bytes,
)

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
DEFAULT_WORDS_PATH = FRONTEND_DIR / "data" / "words.json"

app = FastAPI(title="Idea Orbit API", version="0.15.0")


class GoogleSheetRequest(BaseModel):
    url: str


class AIExpandRequest(BaseModel):
    categoryName: str
    existingWords: list[str] = []
    languages: list[dict[str, Any]] = []
    prompt: str = ""
    count: int = 6


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "version": "0.15.0", "runtime": "fastapi"}


@app.get("/api/auth/status")
def auth_status() -> dict[str, Any]:
    """預留 Google OAuth 登入窗口（目前預設採用本機儲存以達成 0 雲端額度消耗）"""
    configured = bool(os.getenv("GOOGLE_CLIENT_ID") and os.getenv("GOOGLE_CLIENT_SECRET"))
    return {
        "googleLoginConfigured": configured,
        "mode": "google_oauth_ready" if configured else "local_storage_default",
    }


@app.get("/api/wordbank/template.xlsx")
def download_template_xlsx(preset: str = "zh") -> Response:
    safe_preset = preset.lower() if preset.lower() in {"zh", "ja", "jp", "en", "multi"} else "zh"
    if safe_preset == "jp":
        safe_preset = "ja"
    word_bank = filter_wordbank_preset(load_default_wordbank_file(DEFAULT_WORDS_PATH), safe_preset)
    xlsx_bytes = build_xlsx_bytes(word_bank)
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="idea-orbit-template-{safe_preset}.xlsx"'},
    )


@app.get("/api/wordbank/template.csv")
def download_template_csv(preset: str = "zh") -> Response:
    safe_preset = preset.lower() if preset.lower() in {"zh", "ja", "jp", "en", "multi"} else "zh"
    if safe_preset == "jp":
        safe_preset = "ja"
    word_bank = filter_wordbank_preset(load_default_wordbank_file(DEFAULT_WORDS_PATH), safe_preset)
    csv_bytes = build_csv_bytes(word_bank)
    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="idea-orbit-template-{safe_preset}.csv"'},
    )


@app.post("/api/wordbank/upload")
async def upload_wordbank(file: UploadFile = File(...)) -> dict[str, Any]:
    filename = file.filename or "uploaded"
    lower = filename.lower()
    raw_bytes = await file.read()

    if lower.endswith(".numbers"):
        raise HTTPException(
            status_code=400,
            detail="Apple Numbers 原生封包請先選擇「檔案 → 輸出至 → Excel (.xlsx) 或 CSV」後再上傳。",
        )

    try:
        if lower.endswith(".xlsx"):
            return parse_xlsx_bytes(raw_bytes, filename)
        if lower.endswith(".csv"):
            return parse_csv_bytes(raw_bytes, filename)
        raise HTTPException(
            status_code=400,
            detail="僅支援 .xlsx（Excel）或 .csv 檔案格式。",
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/wordbank/export.xlsx")
def export_wordbank_xlsx(word_bank: dict[str, Any]) -> Response:
    try:
        xlsx_bytes = build_xlsx_bytes(word_bank)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"匯出 Excel 失敗：{exc}") from exc

    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="idea-orbit-wordbank.xlsx"'},
    )


@app.post("/api/wordbank/export.csv")
def export_wordbank_csv(word_bank: dict[str, Any]) -> Response:
    try:
        csv_bytes = build_csv_bytes(word_bank)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"匯出 CSV 失敗：{exc}") from exc

    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="idea-orbit-wordbank.csv"'},
    )


@app.post("/api/wordbank/google-sheet")
async def fetch_google_sheet(payload: GoogleSheetRequest) -> dict[str, Any]:
    url = payload.url.strip()
    if not url.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="請輸入有效的 http:// 或 https:// Google Sheet 連結。")

    candidates = normalize_google_sheet_candidates(url)
    last_err = ""
    headers = {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    }
    async with httpx.AsyncClient(follow_redirects=True, timeout=15.0, headers=headers) as client:
        for cand_url, kind in candidates:
            try:
                resp = await client.get(cand_url)
                resp.raise_for_status()
                preview = resp.content[:300].decode("utf-8", errors="ignore").lstrip().lower()
                if preview.startswith("<!doctype") or preview.startswith("<html"):
                    last_err = "Google 回傳登入頁面（權限可能仍是私密）"
                    continue
                if resp.content[:2] == b"PK" or kind == "xlsx":
                    try:
                        return parse_xlsx_bytes(resp.content, url)
                    except Exception:
                        if kind == "xlsx":
                            continue
                return parse_csv_bytes(resp.content, url)
            except Exception as exc:
                last_err = str(exc)
                continue

    raise HTTPException(
        status_code=400,
        detail=f"讀取 Google Sheet 失敗：{last_err}（請確認試算表權限已設為「知道連結的任何人可檢視」或「發布到網路」）。",
    )


@app.post("/api/ai/expand")
def ai_expand_category(
    payload: AIExpandRequest,
    x_gemini_api_key: str = Header(default=""),
) -> dict[str, Any]:
    api_key = x_gemini_api_key.strip() or os.getenv("GEMINI_API_KEY", "").strip()
    try:
        items = expand_words_with_gemini(
            api_key=api_key,
            category_name=payload.categoryName,
            existing_words=payload.existingWords,
            languages=payload.languages,
            user_prompt=payload.prompt,
            count=payload.count,
        )
        return {"items": items}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


# 同源掛載前端靜態檔案（SPA / PWA）
app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
