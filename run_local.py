"""
run_local.py
本機開發一鍵啟動腳本：
- 若環境已安裝 uvicorn / fastapi，直接啟動 FastAPI 服務；
- 若為純淨 Python 環境（未 pip install），自動啟用內建 ThreadingHTTPServer 並提供完全相同的 /api/* 端點，
  確保本機與容器環境皆能零阻礙運行 Idea Orbit v0.6.0。
"""

from __future__ import annotations

import json
import mimetypes
import os
import urllib.error
import urllib.request
from email.parser import BytesParser
from email.policy import default as email_default_policy
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

from backend.ai_service import expand_words_with_gemini
from backend.xlsx_service import (
    build_csv_bytes,
    build_xlsx_bytes,
    filter_wordbank_preset,
    load_default_wordbank_file,
    normalize_google_sheet_candidates,
    parse_csv_bytes,
    parse_xlsx_bytes,
)

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR / "frontend"
DEFAULT_WORDS_PATH = FRONTEND_DIR / "data" / "words.json"

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/manifest+json", ".json")
mimetypes.add_type("audio/mp4", ".m4a")


def _extract_multipart_file(content_type: str, body: bytes) -> tuple[str, bytes]:
    raw_msg = b"Content-Type: " + content_type.encode("latin-1") + b"\r\nMIME-Version: 1.0\r\n\r\n" + body
    msg = BytesParser(policy=email_default_policy).parsebytes(raw_msg)
    if msg.is_multipart():
        for part in msg.iter_parts():
            filename = part.get_filename()
            if filename:
                payload = part.get_payload(decode=True) or b""
                return filename, payload
    raise ValueError("找不到上傳的檔案內容。")


class StdlibIdeaOrbitHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args) -> None:
        # 保持終端輸出簡潔
        pass

    def _send_json(self, status: int, data: dict) -> None:
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _send_bytes(self, status: int, content_type: str, data: bytes, headers: dict[str, str] | None = None) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        if headers:
            for k, v in headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def _read_body(self) -> bytes:
        length = int(self.headers.get("Content-Length", "0") or "0")
        return self.rfile.read(length) if length > 0 else b""

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/health":
            self._send_json(200, {"status": "ok", "version": "0.15.0", "runtime": "stdlib-fallback"})
            return

        if path == "/api/auth/status":
            configured = bool(os.getenv("GOOGLE_CLIENT_ID") and os.getenv("GOOGLE_CLIENT_SECRET"))
            self._send_json(
                200,
                {
                    "googleLoginConfigured": configured,
                    "mode": "google_oauth_ready" if configured else "local_storage_default",
                },
            )
            return

        if path == "/api/wordbank/template.xlsx":
            qs = parse_qs(parsed.query)
            raw_p = (qs.get("preset", ["zh"])[0] or "zh").lower()
            safe_preset = "ja" if raw_p == "jp" else (raw_p if raw_p in {"zh", "ja", "en", "multi"} else "zh")
            wb = filter_wordbank_preset(load_default_wordbank_file(DEFAULT_WORDS_PATH), safe_preset)
            xlsx_bytes = build_xlsx_bytes(wb)
            self._send_bytes(
                200,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                xlsx_bytes,
                {"Content-Disposition": f'attachment; filename="idea-orbit-template-{safe_preset}.xlsx"'},
            )
            return

        if path == "/api/wordbank/template.csv":
            qs = parse_qs(parsed.query)
            raw_p = (qs.get("preset", ["zh"])[0] or "zh").lower()
            safe_preset = "ja" if raw_p == "jp" else (raw_p if raw_p in {"zh", "ja", "en", "multi"} else "zh")
            wb = filter_wordbank_preset(load_default_wordbank_file(DEFAULT_WORDS_PATH), safe_preset)
            csv_bytes = build_csv_bytes(wb)
            self._send_bytes(
                200,
                "text/csv; charset=utf-8",
                csv_bytes,
                {"Content-Disposition": f'attachment; filename="idea-orbit-template-{safe_preset}.csv"'},
            )
            return

        # 靜態檔案服務
        rel_path = unquote(path.lstrip("/")) or "index.html"
        target = (FRONTEND_DIR / rel_path).resolve()
        if not str(target).startswith(str(FRONTEND_DIR.resolve())) or not target.is_file():
            target = FRONTEND_DIR / "index.html"

        mime, _ = mimetypes.guess_type(str(target))
        if target.suffix == ".js":
            mime = "application/javascript; charset=utf-8"
        elif target.suffix == ".css":
            mime = "text/css; charset=utf-8"
        elif target.suffix == ".json":
            mime = "application/json; charset=utf-8"
        elif target.suffix == ".html":
            mime = "text/html; charset=utf-8"

        self._send_bytes(
            200,
            mime or "application/octet-stream",
            target.read_bytes(),
            {"Cache-Control": "no-cache"},
        )

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        body = self._read_body()

        if path == "/api/wordbank/upload":
            try:
                content_type = self.headers.get("Content-Type", "")
                if "multipart/form-data" in content_type:
                    filename, file_bytes = _extract_multipart_file(content_type, body)
                else:
                    filename = unquote(self.headers.get("X-Filename", "uploaded.xlsx"))
                    file_bytes = body

                lower = filename.lower()
                if lower.endswith(".numbers"):
                    self._send_json(
                        400,
                        {"detail": "Apple Numbers 原生封包請先選擇「檔案 → 輸出至 → Excel (.xlsx) 或 CSV」後再上傳。"},
                    )
                    return
                if lower.endswith(".xlsx"):
                    self._send_json(200, parse_xlsx_bytes(file_bytes, filename))
                    return
                if lower.endswith(".csv"):
                    self._send_json(200, parse_csv_bytes(file_bytes, filename))
                    return
                self._send_json(400, {"detail": "僅支援 .xlsx（Excel）或 .csv 檔案格式。"})
            except ValueError as exc:
                self._send_json(400, {"detail": str(exc)})
            except Exception as exc:
                self._send_json(500, {"detail": f"解析失敗：{exc}"})
            return

        if path == "/api/wordbank/export.xlsx":
            try:
                payload = json.loads(body.decode("utf-8"))
                xlsx_bytes = build_xlsx_bytes(payload)
                self._send_bytes(
                    200,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    xlsx_bytes,
                    {"Content-Disposition": 'attachment; filename="idea-orbit-wordbank.xlsx"'},
                )
            except Exception as exc:
                self._send_json(400, {"detail": f"匯出失敗：{exc}"})
            return

        if path == "/api/wordbank/export.csv":
            try:
                payload = json.loads(body.decode("utf-8"))
                csv_bytes = build_csv_bytes(payload)
                self._send_bytes(
                    200,
                    "text/csv; charset=utf-8",
                    csv_bytes,
                    {"Content-Disposition": 'attachment; filename="idea-orbit-wordbank.csv"'},
                )
            except Exception as exc:
                self._send_json(400, {"detail": f"匯出 CSV 失敗：{exc}"})
            return

        if path == "/api/wordbank/google-sheet":
            try:
                payload = json.loads(body.decode("utf-8"))
                url = str(payload.get("url") or "").strip()
                if not url.startswith(("http://", "https://")):
                    self._send_json(400, {"detail": "請輸入有效的 Google Sheet 連結。"})
                    return

                candidates = normalize_google_sheet_candidates(url)
                last_err = None
                headers = {
                    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                    "Accept": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,*/*",
                }
                for cand_url, kind in candidates:
                    try:
                        req = urllib.request.Request(cand_url, headers=headers)
                        with urllib.request.urlopen(req, timeout=15) as resp:
                            raw_bytes = resp.read()
                        head_preview = raw_bytes[:300].decode("utf-8", errors="ignore").lstrip().lower()
                        if head_preview.startswith("<!doctype") or head_preview.startswith("<html"):
                            last_err = ValueError("Google 回傳登入頁面（權限可能仍是「限制」）。請設為「知道連結的任何人均可檢視」或使用「發布到網路」。")
                            continue
                        if raw_bytes[:2] == b"PK" or kind == "xlsx":
                            try:
                                self._send_json(200, parse_xlsx_bytes(raw_bytes, url))
                                return
                            except Exception:
                                if kind == "xlsx":
                                    continue
                        self._send_json(200, parse_csv_bytes(raw_bytes, url))
                        return
                    except Exception as inner_exc:
                        last_err = inner_exc
                        continue

                self._send_json(
                    400,
                    {"detail": f"讀取 Google Sheet 失敗：{last_err}（請確認試算表已設為「知道連結的任何人可檢視」或「發布到網路」）。"},
                )
            except Exception as exc:
                self._send_json(400, {"detail": f"讀取 Google Sheet 失敗：{exc}"})
            return

        if path == "/api/ai/expand":
            try:
                payload = json.loads(body.decode("utf-8"))
                api_key = (self.headers.get("X-Gemini-Api-Key") or "").strip() or os.getenv("GEMINI_API_KEY", "").strip()
                items = expand_words_with_gemini(
                    api_key=api_key,
                    category_name=str(payload.get("categoryName") or "新靈感"),
                    existing_words=list(payload.get("existingWords") or []),
                    languages=list(payload.get("languages") or []),
                    user_prompt=str(payload.get("prompt") or ""),
                    count=int(payload.get("count") or 6),
                )
                self._send_json(200, {"items": items})
            except ValueError as exc:
                self._send_json(400, {"detail": str(exc)})
            except Exception as exc:
                self._send_json(500, {"detail": f"AI 擴充失敗：{exc}"})
            return

        self._send_json(404, {"detail": "Not found"})


def main() -> None:
    port = int(os.getenv("PORT", "8766"))
    host = os.getenv("HOST", "127.0.0.1")

    try:
        import uvicorn  # type: ignore

        print(f"[Idea Orbit] Starting FastAPI server at http://{host}:{port}/")
        uvicorn.run("backend.main:app", host=host, port=port, reload=False)
    except ImportError:
        server = ThreadingHTTPServer((host, port), StdlibIdeaOrbitHandler)
        print(f"[Idea Orbit] Starting stdlib server at http://{host}:{port}/ (FastAPI-compatible routes active)")
        server.serve_forever()


if __name__ == "__main__":
    main()
