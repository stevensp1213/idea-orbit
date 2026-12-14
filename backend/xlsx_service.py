"""
xlsx_service.py
純 Python 標準庫實作之多分頁 Excel (.xlsx) 與 CSV 雙向讀寫引擎（v0.7 美化排版版）。
- Sheet 1 (`_Guide_使用說明`): 內建繁中／英文操作指南、AI 詞庫擴充與輸出分析 Prompt 範本
- Sheet 2 (`_Languages`): Code, Label, DefaultOn
- Sheet 3..N: 各大分類分頁，含寬敞欄寬、深色表頭底色、格線邊框、斑馬紋底色與文字換行
"""

from __future__ import annotations

import csv
import io
import json
import re
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

DEFAULT_RING_COLORS = [
    "#A59ACA", "#33A6B8", "#FFB11B", "#F17C67", "#5DAC81",
    "#7DB9DE", "#E16B8C", "#CA7A2C", "#818CF8", "#34D399",
]

DEFAULT_TILT_DEGS = [0, 24, -24, 44, -44, 14, -14, 34]

DEFAULT_NIPPON_PALETTE = [
    {"name": "藤紫", "romaji": "Fujimurasaki", "hex": "#A59ACA"},
    {"name": "淺蔥", "romaji": "Asagi", "hex": "#33A6B8"},
    {"name": "山吹", "romaji": "Yamabuki", "hex": "#FFB11B"},
    {"name": "珊瑚", "romaji": "Sango", "hex": "#F17C67"},
    {"name": "若竹", "romaji": "Wakatake", "hex": "#5DAC81"},
    {"name": "紅梅", "romaji": "Kobai", "hex": "#E16B8C"},
    {"name": "勿忘草", "romaji": "Wasurenagusa", "hex": "#7DB9DE"},
    {"name": "瑠璃", "romaji": "Ruri", "hex": "#005CAF"},
    {"name": "琥珀", "romaji": "Kohaku", "hex": "#CA7A2C"},
    {"name": "紅藤", "romaji": "Benifuji", "hex": "#B481BB"},
]

DEFAULT_LANGUAGES = [
    {"code": "ZH", "label": "中文", "defaultOn": True},
    {"code": "JP", "label": "日本語", "defaultOn": True},
    {"code": "EN", "label": "English", "defaultOn": False},
]

_MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
_REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
_PKG_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships"


def _local_name(tag: str) -> str:
    return tag.split("}", 1)[-1] if "}" in tag else tag


def _col_ref_to_index(ref: str) -> int:
    match = re.match(r"^([A-Za-z]+)", ref or "")
    if not match:
        return 0
    letters = match.group(1).upper()
    idx = 0
    for ch in letters:
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return idx - 1


def _index_to_col_letters(idx: int) -> str:
    n = idx + 1
    out = []
    while n > 0:
        n, rem = divmod(n - 1, 26)
        out.append(chr(ord("A") + rem))
    return "".join(reversed(out))


def _parse_bool_flag(val: str, default: bool = True) -> bool:
    clean = (val or "").strip().lower()
    if clean in {"true", "1", "yes", "y", "on", "開", "是"}:
        return True
    if clean in {"false", "0", "no", "n", "off", "關", "否"}:
        return False
    return default


def _split_multilang_cell(raw_cell: str, lang_codes: list[str]) -> tuple[dict[str, str], str]:
    clean = (raw_cell or "").strip()
    image_url = ""
    img_match = re.search(r"(?:^|\s*[\/|｜]\s*|\s+)IMG:(\S+)", clean, flags=re.IGNORECASE)
    if img_match:
        image_url = img_match.group(1).strip()
        clean = (clean[:img_match.start()] + clean[img_match.end():]).strip()
        clean = re.sub(r"^\s*[\/|｜]\s*|\s*[\/|｜]\s*$", "", clean).strip()

    word_parts = [p.strip() for p in re.split(r"\s*[\/|｜]\s*", clean) if p.strip()]
    if not word_parts:
        return {}, image_url

    texts: dict[str, str] = {}
    first = word_parts[0]
    for idx, code in enumerate(lang_codes):
        if idx < len(word_parts):
            texts[code] = word_parts[idx]
        elif len(word_parts) == 2 and code.upper() == "EN" and re.fullmatch(r"[\x20-\x7E]+", word_parts[1]):
            texts[code] = word_parts[1]
        else:
            texts[code] = first
    return texts, image_url


def _extract_shared_strings(zf: zipfile.ZipFile) -> list[str]:
    if "xl/sharedStrings.xml" not in zf.namelist():
        return []
    root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
    strings: list[str] = []
    for si in root:
        if _local_name(si.tag) != "si":
            continue
        chunks = [elem.text or "" for elem in si.iter() if _local_name(elem.tag) == "t"]
        strings.append("".join(chunks))
    return strings


def _extract_sheet_targets(zf: zipfile.ZipFile) -> list[tuple[str, str]]:
    if "xl/workbook.xml" not in zf.namelist():
        raise ValueError("無效的 .xlsx 檔案：找不到 xl/workbook.xml。")

    wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
    rels_map: dict[str, str] = {}
    rels_path = "xl/_rels/workbook.xml.rels"
    if rels_path in zf.namelist():
        rels_root = ET.fromstring(zf.read(rels_path))
        for rel in rels_root:
            if _local_name(rel.tag) != "Relationship":
                continue
            rid = rel.attrib.get("Id", "")
            target = rel.attrib.get("Target", "")
            if rid and target:
                norm = target.lstrip("/")
                if not norm.startswith("xl/"):
                    norm = f"xl/{norm}"
                rels_map[rid] = norm

    sheets: list[tuple[str, str]] = []
    for elem in wb_root.iter():
        if _local_name(elem.tag) != "sheet":
            continue
        name = elem.attrib.get("name", f"Sheet{len(sheets) + 1}")
        rid = elem.attrib.get(f"{{{_REL_NS}}}id") or elem.attrib.get("r:id", "")
        target = rels_map.get(rid)
        if not target:
            candidate = f"xl/worksheets/sheet{len(sheets) + 1}.xml"
            if candidate in zf.namelist():
                target = candidate
        if target and target in zf.namelist():
            sheets.append((name, target))
    return sheets


def _parse_worksheet_rows(xml_bytes: bytes, shared_strings: list[str]) -> list[list[str]]:
    root = ET.fromstring(xml_bytes)
    rows: list[list[str]] = []

    sheet_data = None
    for child in root:
        if _local_name(child.tag) == "sheetData":
            sheet_data = child
            break
    if sheet_data is None:
        return rows

    for row_elem in sheet_data:
        if _local_name(row_elem.tag) != "row":
            continue
        row_cells: dict[int, str] = {}
        max_col = -1
        seq_col = 0

        for c_elem in row_elem:
            if _local_name(c_elem.tag) != "c":
                continue
            ref = c_elem.attrib.get("r", "")
            col_idx = _col_ref_to_index(ref) if ref else seq_col
            seq_col = col_idx + 1
            cell_type = c_elem.attrib.get("t", "")

            val_text = ""
            if cell_type == "inlineStr":
                parts = [el.text or "" for el in c_elem.iter() if _local_name(el.tag) == "t"]
                val_text = "".join(parts)
            else:
                v_elem = None
                for sub in c_elem:
                    if _local_name(sub.tag) == "v":
                        v_elem = sub
                        break
                if v_elem is not None and v_elem.text is not None:
                    raw_v = v_elem.text
                    if cell_type == "s":
                        try:
                            s_idx = int(raw_v)
                            val_text = shared_strings[s_idx] if 0 <= s_idx < len(shared_strings) else ""
                        except ValueError:
                            val_text = raw_v
                    elif cell_type == "b":
                        val_text = "TRUE" if raw_v.strip() == "1" else "FALSE"
                    else:
                        val_text = raw_v

            clean_val = val_text.strip()
            if clean_val:
                row_cells[col_idx] = clean_val
                if col_idx > max_col:
                    max_col = col_idx

        if max_col >= 0:
            rows.append([row_cells.get(i, "") for i in range(max_col + 1)])

    return rows


def _has_multilang_delimiter(raw_cell: str) -> bool:
    clean = (raw_cell or "").strip()
    clean = re.sub(r"(?:^|\s*[\/|｜]\s*|\s+)IMG:\S+", "", clean, flags=re.IGNORECASE).strip()
    return bool(re.search(r"[\/|｜]", clean))


def filter_wordbank_preset(word_bank: dict, preset: str = "zh") -> dict:
    """
    依首頁 4 種範本語系（zh / ja / en / multi）抽出對應的單頁範本詞庫。
    單一語系移除多語斜線與 _Languages；multi 保留三語並統一為單一資料分頁。
    """
    raw_preset = (preset or "zh").strip().lower()
    if raw_preset == "jp":
        raw_preset = "ja"
    if raw_preset not in {"zh", "ja", "en", "multi"}:
        raw_preset = "zh"

    wb = json.loads(json.dumps(word_bank))
    if raw_preset == "multi":
        for r in wb.get("rings", []):
            r["group"] = "IdeaOrbit_Words"
        wb.setdefault("meta", {})["name"] = "中 / 日 / 英 三語混合範本"
        return wb

    preset_map = {
        "zh": ("ZH", "繁體中文", 0, "詞庫", "繁體中文範本"),
        "ja": ("JP", "日本語", 1, "ワード一覧", "日本語テンプレート"),
        "en": ("EN", "English", 2, "Word Bank", "English Preset"),
    }
    lang_code, lang_label, part_idx, sheet_group, meta_name = preset_map[raw_preset]

    wb["languages"] = [{"code": lang_code, "label": lang_label, "defaultOn": True}]
    wb.setdefault("meta", {})["name"] = meta_name

    for r in wb.get("rings", []):
        raw_name = str(r.get("name") or r.get("shortName") or "").strip()
        parts = [p.strip() for p in re.split(r"\s*[\/|｜]\s*", raw_name) if p.strip()]
        local_name = parts[part_idx] if part_idx < len(parts) else (parts[0] if parts else raw_name)
        r["name"] = local_name
        r["shortName"] = local_name
        r["group"] = sheet_group

        new_items = []
        for item in r.get("items", []):
            if isinstance(item, str):
                texts, img_url = _split_multilang_cell(item, [lang_code])
                val = texts.get(lang_code, "")
                obj = {"id": f"p-{len(new_items)}", "texts": {lang_code: val}}
                if img_url:
                    obj["imageUrl"] = img_url
                new_items.append(obj)
            else:
                texts = item.get("texts") or {}
                val = str(
                    texts.get(lang_code)
                    or texts.get(lang_code.lower())
                    or next((v for v in texts.values() if str(v or "").strip()), "")
                ).strip()
                cloned = dict(item)
                cloned["texts"] = {lang_code: val}
                new_items.append(cloned)
        r["items"] = new_items

    return wb


def _parse_language_sheet(rows: list[list[str]]) -> list[dict]:
    if not rows:
        return [dict(lang) for lang in DEFAULT_LANGUAGES]

    start_idx = 0
    first_col = (rows[0][0] if rows[0] else "").strip().lower()
    if first_col.startswith(("code", "lang", "語言代碼", "代碼")):
        start_idx = 1

    languages: list[dict] = []
    seen_codes: set[str] = set()
    for r in rows[start_idx:]:
        raw_code = (r[0] if len(r) > 0 else "").strip().upper()
        if not raw_code or raw_code in seen_codes:
            continue
        seen_codes.add(raw_code)
        label = (r[1] if len(r) > 1 else "").strip() or raw_code
        default_on = _parse_bool_flag(r[2] if len(r) > 2 else "", len(languages) < 2)
        languages.append({"code": raw_code, "label": label, "defaultOn": default_on})

    if not languages:
        return [dict(lang) for lang in DEFAULT_LANGUAGES]
    if not any(lang["defaultOn"] for lang in languages):
        languages[0]["defaultOn"] = True
    return languages


def _normalize_wordbank_payload(
    languages: list[dict],
    rings: list[dict],
    source: str,
    name: str,
    core_title: str = "",
) -> dict:
    if len(rings) < 2:
        raise ValueError("詞庫至少需要 2 個有效種類欄位才能構成軌道。")

    return {
        "meta": {
            "name": name,
            "version": "4.0.0",
            "source": source,
            "loadedAt": datetime.now(timezone.utc).isoformat(),
        },
        "core": {
            "defaultTitle": core_title,
            "placeholder": "主題內容（例如：桌面療癒小物）",
        },
        "languages": languages,
        "nipponPalette": [dict(p) for p in DEFAULT_NIPPON_PALETTE],
        "rings": rings,
    }


def parse_xlsx_bytes(data: bytes, filename: str = "uploaded.xlsx") -> dict:
    try:
        zf = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile as exc:
        raise ValueError("無法解析 Excel 檔案：檔案格式並非有效的 .xlsx（若使用 Apple Numbers，請先「輸出至 → Excel (.xlsx)」）。") from exc

    with zf:
        shared_strings = _extract_shared_strings(zf)
        sheets = _extract_sheet_targets(zf)
        if not sheets:
            raise ValueError("Excel 活頁簿中找不到任何工作表。")

        lang_sheet_names = {"_languages", "languages", "語言設定", "語言"}
        guide_sheet_names = {"_guide", "_guide_使用說明", "使用說明", "guide", "readme"}
        languages: list[dict] | None = None
        category_sheets: list[tuple[str, list[list[str]]]] = []

        for sheet_name, target in sheets:
            lower_name = sheet_name.strip().lower()
            if lower_name in guide_sheet_names or lower_name.startswith("_guide"):
                continue
            rows = _parse_worksheet_rows(zf.read(target), shared_strings)
            if lower_name in lang_sheet_names:
                languages = _parse_language_sheet(rows)
            else:
                category_sheets.append((sheet_name, rows))

        has_explicit_lang_sheet = languages is not None
        if not has_explicit_lang_sheet:
            has_delim = any(
                _has_multilang_delimiter(cell)
                for _, rows in category_sheets
                for row in rows[1:]
                for cell in row
                if cell
            )
            if has_delim:
                languages = [dict(lang) for lang in DEFAULT_LANGUAGES]
            else:
                languages = [{"code": "TEXT", "label": "詞彙", "defaultOn": True}]

        lang_codes = [lang["code"] for lang in languages]
        rings: list[dict] = []

        for sheet_name, rows in category_sheets:
            if len(rows) < 2:
                continue
            headers = rows[0]
            data_rows = rows[1:]
            col_count = max(len(r) for r in rows)

            for col in range(col_count):
                cat_title = (headers[col] if col < len(headers) else "").strip()
                raw_cells = [(r[col] if col < len(r) else "").strip() for r in data_rows]
                raw_cells = [c for c in raw_cells if c]
                if not raw_cells:
                    continue

                ring_idx = len(rings)
                cat_name = cat_title or f"{sheet_name} #{ring_idx + 1}"
                items = []
                for item_idx, cell_text in enumerate(raw_cells):
                    texts, image_url = _split_multilang_cell(cell_text, lang_codes)
                    if not texts:
                        continue
                    item_obj = {
                        "id": f"xlsx-r{ring_idx}-{item_idx}",
                        "texts": texts,
                        "nippon": dict(DEFAULT_NIPPON_PALETTE[item_idx % len(DEFAULT_NIPPON_PALETTE)]),
                    }
                    if image_url:
                        item_obj["imageUrl"] = image_url
                    items.append(item_obj)

                if not items:
                    continue

                rings.append(
                    {
                        "id": f"ring-{ring_idx}-{re.sub(r'[^a-zA-Z0-9]+', '', cat_name) or ring_idx}",
                        "name": cat_name,
                        "shortName": cat_name,
                        "group": sheet_name.strip() or "分類詞庫",
                        "color": DEFAULT_RING_COLORS[ring_idx % len(DEFAULT_RING_COLORS)],
                        "radius": 4.2 + ring_idx * 1.65,
                        "tiltDeg": DEFAULT_TILT_DEGS[ring_idx % len(DEFAULT_TILT_DEGS)],
                        "enabledByDefault": ring_idx < 8,
                        "items": items,
                    }
                )

    return _normalize_wordbank_payload(
        languages=languages,
        rings=rings,
        source="xlsx",
        name=filename,
    )


def parse_csv_bytes(data: bytes, filename: str = "uploaded.csv") -> dict:
    text = data.decode("utf-8-sig", errors="replace")
    reader = csv.reader(io.StringIO(text))
    rows = [[cell.strip() for cell in row] for row in reader if any(cell.strip() for cell in row)]
    if len(rows) < 2:
        raise ValueError("CSV 內容不足：請至少包含 1 列種類標題與 1 列詞彙。")

    languages = [dict(lang) for lang in DEFAULT_LANGUAGES]
    header_row_idx = 0
    has_lang_directive = False

    first_cell = (rows[0][0] if rows[0] else "").strip()
    if first_cell.upper().startswith("#LANG:"):
        has_lang_directive = True
        codes_raw = first_cell[6:].split(",")
        parsed_langs = []
        for idx, c in enumerate(codes_raw):
            code = c.strip().upper()
            if code:
                parsed_langs.append({"code": code, "label": code, "defaultOn": idx < 2})
        if parsed_langs:
            languages = parsed_langs
        header_row_idx = 1

    if len(rows) <= header_row_idx + 1:
        raise ValueError("CSV 缺少種類標題列或詞彙資料列。")

    headers = rows[header_row_idx]
    if any(h in ("繁體中文說明", "English Guide", "日本語ガイド") for h in headers):
        raise ValueError("偵測到目前連結指向「使用說明」分頁，請切換到資料分頁並複製含 #gid= 的網址，或重新下載新版範本（資料分頁已置於最前）。")
    data_rows = rows[header_row_idx + 1 :]
    if not has_lang_directive:
        has_delim = any(_has_multilang_delimiter(cell) for row in data_rows for cell in row if cell)
        if not has_delim:
            languages = [{"code": "TEXT", "label": "詞彙", "defaultOn": True}]
    lang_codes = [lang["code"] for lang in languages]
    col_count = max(len(r) for r in rows[header_row_idx:])

    rings: list[dict] = []
    for col in range(col_count):
        cat_title = (headers[col] if col < len(headers) else "").strip()
        raw_cells = [(r[col] if col < len(r) else "").strip() for r in data_rows]
        raw_cells = [c for c in raw_cells if c]
        if not raw_cells:
            continue

        ring_idx = len(rings)
        cat_name = cat_title or f"種類 {ring_idx + 1}"
        items = []
        for item_idx, cell_text in enumerate(raw_cells):
            texts, image_url = _split_multilang_cell(cell_text, lang_codes)
            if not texts:
                continue
            item_obj = {
                "id": f"csv-r{ring_idx}-{item_idx}",
                "texts": texts,
                "nippon": dict(DEFAULT_NIPPON_PALETTE[item_idx % len(DEFAULT_NIPPON_PALETTE)]),
            }
            if image_url:
                item_obj["imageUrl"] = image_url
            items.append(item_obj)

        if items:
            rings.append(
                {
                    "id": f"csv-ring-{ring_idx}",
                    "name": cat_name,
                    "shortName": cat_name,
                    "group": "CSV 詞庫",
                    "color": DEFAULT_RING_COLORS[ring_idx % len(DEFAULT_RING_COLORS)],
                    "radius": 4.2 + ring_idx * 1.65,
                    "tiltDeg": DEFAULT_TILT_DEGS[ring_idx % len(DEFAULT_TILT_DEGS)],
                    "enabledByDefault": ring_idx < 8,
                    "items": items,
                }
            )

    source_type = "google-sheet-csv" if filename.startswith("http") else "csv"
    return _normalize_wordbank_payload(
        languages=languages,
        rings=rings,
        source=source_type,
        name=filename,
    )


def _sanitize_sheet_name(raw_name: str, existing: set[str]) -> str:
    raw = (raw_name or "分類詞庫").strip()
    if "/" in raw:
        raw = raw.split("/")[0].strip() or raw
    cleaned = re.sub(r"[\\/?*\[\]:]", "_", raw)
    cleaned = (cleaned or "分類詞庫")[:31]
    candidate = cleaned
    counter = 2
    while candidate in existing:
        suffix = f"_{counter}"
        candidate = f"{cleaned[: 31 - len(suffix)]}{suffix}"
        counter += 1
    existing.add(candidate)
    return candidate


def _build_worksheet_xml(rows: list[list[str]], col_widths: list[int] | None = None) -> str:
    max_cols = max((len(r) for r in rows), default=1)
    cols_xml_parts = []
    for idx in range(max_cols):
        w = col_widths[idx] if (col_widths and idx < len(col_widths)) else 32
        cols_xml_parts.append(
            f'<col min="{idx + 1}" max="{idx + 1}" width="{w}" customWidth="1"/>'
        )
    cols_xml = f'<cols>{"".join(cols_xml_parts)}</cols>'

    row_xml_parts: list[str] = []
    for r_idx, row in enumerate(rows, start=1):
        max_lines = 1
        for c_idx in range(max_cols):
            val_str = str(row[c_idx] if c_idx < len(row) else "")
            if not val_str:
                continue
            col_w = max(8, (col_widths[c_idx] if c_idx < len(col_widths) else 28) - 3)
            total_lines = 0
            for seg in val_str.split("\n"):
                disp_len = sum(2 if ord(ch) > 127 else 1 for ch in seg)
                total_lines += max(1, (disp_len + col_w - 1) // col_w)
            if total_lines > max_lines:
                max_lines = total_lines

        calc_ht = max(28 if r_idx == 1 else 24, max_lines * 16 + 10)
        height_attr = f' ht="{calc_ht}" customHeight="1"'
        cells_xml: list[str] = []
        # 填滿整列格子以呈現完整表格框線與底色
        for c_idx in range(max_cols):
            val = row[c_idx] if c_idx < len(row) else ""
            col_ref = f"{_index_to_col_letters(c_idx)}{r_idx}"
            escaped = xml_escape(str(val or ""))
            # style 1 = 淺霧灰藍表頭; style 2 = 偶數列微霧斑馬紋; style 3 = 奇數列白底
            style_id = 1 if r_idx == 1 else (2 if r_idx % 2 == 0 else 3)
            cells_xml.append(
                f'<c r="{col_ref}" t="inlineStr" s="{style_id}"><is><t xml:space="preserve">{escaped}</t></is></c>'
            )
        row_xml_parts.append(f'<row r="{r_idx}"{height_attr}>{"".join(cells_xml)}</row>')

    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        f'<worksheet xmlns="{_MAIN_NS}">'
        '<sheetViews><sheetView workbookViewId="0" showGridLines="1"/></sheetViews>'
        '<sheetFormatPr defaultRowHeight="22"/>'
        f"{cols_xml}"
        f'<sheetData>{"".join(row_xml_parts)}</sheetData>'
        "</worksheet>"
    )


def _build_guide_rows() -> list[list[str]]:
    return [
        [
            "項目 / Topic / 項目",
            "繁體中文說明",
            "English Guide",
            "日本語ガイド",
        ],
        [
            "1. 自訂語言\n_Languages Sheet",
            "在 _Languages 分頁填寫語言代碼（如 ZH / JP / EN / KR / FR）、顯示名稱與 DefaultOn（TRUE/FALSE），工作區右上角按鈕會自動同步。",
            "Edit the _Languages tab with language codes (e.g., ZH, JP, EN, KR, FR), display labels, and DefaultOn (TRUE/FALSE). Top-right workspace toggles update automatically.",
            "_Languages シートで言語コード（例：ZH / JP / EN / KR / FR）、表示名、DefaultOn（TRUE/FALSE）を設定すると、右上の言語ボタンが自動更新されます。",
        ],
        [
            "2. 多分頁與軌道分類\nSheets & Tracks",
            "每個分頁代表一個大分類群組（建議用「中 / 日 / 英」，如：核心維度 / コア / Core）。同分頁內每 1 欄即 1 條軌道，第 1 列為種類名稱，第 2 列起填入詞彙。",
            "Each worksheet tab represents a category group (multilingual slash format recommended, e.g., Core / コア). Each column inside a tab becomes one 3D track: Row 1 is the category title, Row 2+ are words.",
            "各シートはカテゴリグループを表します（例：コア / Core）。シート内の各列が 1 本の軌道となり、1行目がカテゴリ名、2行目以降がキーワードです。",
        ],
        [
            "3. 多語格線與選填圖片\nMultilingual & IMG:",
            "依 _Languages 由上到下順序，用斜線「 / 」分隔各語言；若想顯示參考縮圖，請在尾端加上「 / IMG:網址或 /samples/xxx.svg」。例如：\n風鈴 / ふうりん / Windchime / IMG:/samples/wind.svg",
            "Separate translations in the same order as _Languages using ' / '. To attach a thumbnail image to any 3D chip or card, append ' / IMG:<url_or_path>', e.g.:\nWindchime / ふうりん / 風鈴 / IMG:/samples/wind.svg",
            "_Languages の順番通りに「 / 」で区切って記入します。ノードやカードにサムネイル画像を表示したい場合は、末尾に「 / IMG:URLまたは/samples/xxx.svg」を追加してください。",
        ],
        [
            "4. 請 Gemini 生成接龍詞庫\nAI Word Expansion",
            "可貼以下指令給 Gemini 協助生成再貼回本表：\n「請幫我為『物象靈感／情緒氛圍』生成 12 組跨界創意關鍵字，用『中文 / 日文 / English』格式輸出，方便我貼入 Excel。」",
            "Ask Gemini to generate fresh vocabulary ready to paste:\n\"Generate 12 evocative creative keywords for Mood & Motif in 'ZH / JP / EN' slash format on separate lines so I can paste them into Excel.\"",
            "Gemini に単語リストを作らせる例：\n「モチーフ・雰囲気向けに 12 個の連想キーワードを『日本語 / 中文 / English』の形式で出力してください。」",
        ],
        [
            "5. 匯出給 AI 延伸創作\nPrompt & Notes (.md)",
            "點擊介面「複製 Prompt」或「匯出筆記 (.md)」，可將設定好的創作主題、目的與組合關鍵字貼給 Gemini 延伸插畫構圖、故事大綱或產品提案。",
            "Use 'Copy Prompt' or 'Export Notes (.md)' to copy your topic, creative purpose (Illustration / Story / Product / Pitch), and aligned keywords directly to Gemini.",
            "右側の「Prompt コピー」または「ノート出力 (.md)」を使うと、テーマ・創作目的・抽出したキーワード群をそのまま Gemini へ渡してアイデアを展開できます。",
        ],
        [
            "6. Apple Numbers 匯出\nApple Numbers",
            "於 Apple Numbers 編輯後，選擇上方選單「檔案 → 輸出至 → Excel (.xlsx)」即可直接上傳至 Idea Orbit。",
            "After editing in Apple Numbers, choose File -> Export To -> Excel (.xlsx) from the menu bar, then upload directly to Idea Orbit.",
            "Apple Numbers で編集した場合は、メニューの「ファイル → 書き出す → Excel (.xlsx)」から保存してそのままアップロードできます。",
        ],
    ]


def build_xlsx_bytes(word_bank: dict) -> bytes:
    languages_raw = word_bank.get("languages") or DEFAULT_LANGUAGES
    languages = []
    for idx, lang in enumerate(languages_raw):
        code = str(lang.get("code", "")).strip().upper()
        if not code:
            continue
        languages.append(
            {
                "code": code,
                "label": str(lang.get("label", code)).strip() or code,
                "defaultOn": bool(lang.get("defaultOn", idx < 2)),
            }
        )
    if not languages:
        languages = [dict(l) for l in DEFAULT_LANGUAGES]

    lang_codes = [l["code"] for l in languages]
    used_names: set[str] = set()
    sheets_payload: list[tuple[str, list[list[str]], list[int]]] = []

    # 統一為乾淨單一資料頁（Excel / Mac Numbers / Google Sheet 格式完全一致）
    all_rings = list(word_bank.get("rings") or [])
    first_group = "WordBank"
    for r in all_rings:
        grp = str(r.get("group") or "").strip()
        if grp:
            first_group = grp
            break
    sheet_title = _sanitize_sheet_name(first_group, used_names)
    headers = [
        str(r.get("name") or r.get("shortName") or f"種類 {i + 1}")
        for i, r in enumerate(all_rings)
    ]
    max_len = max((len(r.get("items", [])) for r in all_rings), default=0)
    sheet_rows: list[list[str]] = [headers] if headers else [["Category 1", "Category 2"]]
    is_single_lang = len(lang_codes) <= 1

    for row_idx in range(max_len):
        row_cells: list[str] = []
        for r in all_rings:
            items = r.get("items", [])
            if row_idx >= len(items):
                row_cells.append("")
                continue
            item = items[row_idx]
            if isinstance(item, str):
                row_cells.append(item)
                continue
            texts = item.get("texts") or {}
            if not texts:
                texts = {
                    "ZH": item.get("zh", ""),
                    "JP": item.get("jp", ""),
                    "EN": item.get("en", ""),
                }
            if is_single_lang:
                c0 = lang_codes[0] if lang_codes else "TEXT"
                word_val = str(
                    texts.get(c0)
                    or texts.get(c0.lower())
                    or next((v for v in texts.values() if str(v or "").strip()), "")
                ).strip()
                img_url = str(item.get("imageUrl") or "").strip()
                row_cells.append(f"{word_val} / IMG:{img_url}" if (word_val and img_url) else (f"IMG:{img_url}" if img_url else word_val))
            else:
                joined = " / ".join(
                    str(texts.get(code) or texts.get(code.lower()) or "").strip()
                    for code in lang_codes
                ).strip(" /")
                img_url = str(item.get("imageUrl") or "").strip()
                if img_url:
                    joined = f"{joined} / IMG:{img_url}" if joined else f"IMG:{img_url}"
                row_cells.append(joined)
        sheet_rows.append(row_cells)

    col_widths = [34 for _ in (headers or ["A", "B"])]
    sheets_payload.append((sheet_title, sheet_rows, col_widths))

    # 僅在多語字庫時附加 _Languages 頁；單語範本保持純 1 分頁（說明移至網頁 UI）
    if not is_single_lang:
        lang_rows = [["Code (語言代碼)", "Label (顯示名稱)", "DefaultOn (預設開啟)"]]
        for lang in languages:
            lang_rows.append(
                [lang["code"], lang["label"], "TRUE" if lang["defaultOn"] else "FALSE"]
            )
        used_names.add("_Languages")
        sheets_payload.append(("_Languages", lang_rows, [22, 26, 24]))

    # 封裝為完整 OOXML .xlsx ZIP（含表頭深靛藍底色 + 格線邊框 + 斑馬紋）
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        override_lines = [
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
            '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
        ]
        sheet_tags = []
        rel_tags = [
            f'<Relationship Id="rIdStyles" Type="{_REL_NS}/styles" Target="styles.xml"/>'
        ]

        for idx, (sheet_name, rows, widths) in enumerate(sheets_payload, start=1):
            part_path = f"xl/worksheets/sheet{idx}.xml"
            zf.writestr(part_path, _build_worksheet_xml(rows, widths).encode("utf-8"))
            override_lines.append(
                f'<Override PartName="/{part_path}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            )
            rid = f"rIdSheet{idx}"
            sheet_tags.append(
                f'<sheet name="{xml_escape(sheet_name)}" sheetId="{idx}" r:id="{rid}"/>'
            )
            rel_tags.append(
                f'<Relationship Id="{rid}" Type="{_REL_NS}/worksheet" Target="worksheets/sheet{idx}.xml"/>'
            )

        content_types_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            f'{"".join(override_lines)}'
            "</Types>"
        )
        root_rels_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            f'<Relationships xmlns="{_PKG_REL_NS}">'
            f'<Relationship Id="rId1" Type="{_REL_NS}/officeDocument" Target="xl/workbook.xml"/>'
            "</Relationships>"
        )
        workbook_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            f'<workbook xmlns="{_MAIN_NS}" xmlns:r="{_REL_NS}">'
            f'<sheets>{"".join(sheet_tags)}</sheets>'
            "</workbook>"
        )
        wb_rels_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            f'<Relationships xmlns="{_PKG_REL_NS}">'
            f'{"".join(rel_tags)}'
            "</Relationships>"
        )
        styles_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            f'<styleSheet xmlns="{_MAIN_NS}">'
            '<fonts count="2">'
            '<font><sz val="11"/><color rgb="FF1E293B"/><name val="PingFang TC"/></font>'
            '<font><b/><sz val="11.5"/><color rgb="FF0F172A"/><name val="PingFang TC"/></font>'
            "</fonts>"
            '<fills count="4">'
            '<fill><patternFill patternType="none"/></fill>'
            '<fill><patternFill patternType="gray125"/></fill>'
            '<fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>'
            '<fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>'
            "</fills>"
            '<borders count="2">'
            '<border><left/><right/><top/><bottom/><diagonal/></border>'
            '<border>'
            '<left style="thin"><color rgb="FFCBD5E1"/></left>'
            '<right style="thin"><color rgb="FFCBD5E1"/></right>'
            '<top style="thin"><color rgb="FFCBD5E1"/></top>'
            '<bottom style="thin"><color rgb="FFCBD5E1"/></bottom>'
            "<diagonal/>"
            "</border>"
            "</borders>"
            '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            '<cellXfs count="4">'
            '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
            '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
            '<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
            '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
            "</cellXfs>"
            "</styleSheet>"
        )

        zf.writestr("[Content_Types].xml", content_types_xml.encode("utf-8"))
        zf.writestr("_rels/.rels", root_rels_xml.encode("utf-8"))
        zf.writestr("xl/workbook.xml", workbook_xml.encode("utf-8"))
        zf.writestr("xl/_rels/workbook.xml.rels", wb_rels_xml.encode("utf-8"))
        zf.writestr("xl/styles.xml", styles_xml.encode("utf-8"))

    return buf.getvalue()


def load_default_wordbank_file(json_path: Path) -> dict:
    return json.loads(json_path.read_text(encoding="utf-8"))


def build_csv_bytes(word_bank: dict) -> bytes:
    """輸出通用 UTF-8 BOM CSV（支援直接匯入 Google Sheets 或 Apple Numbers）。"""
    languages_raw = word_bank.get("languages") or DEFAULT_LANGUAGES
    lang_codes = [str(l.get("code", "")).strip().upper() for l in languages_raw if str(l.get("code", "")).strip()]
    if not lang_codes:
        lang_codes = ["ZH", "JP", "EN"]

    rings = word_bank.get("rings") or []
    headers = [str(r.get("name") or r.get("shortName") or f"種類 {i + 1}") for i, r in enumerate(rings)]
    max_len = max((len(r.get("items", [])) for r in rings), default=0)

    out = io.StringIO()
    writer = csv.writer(out)
    is_single_lang = len(lang_codes) <= 1
    if not is_single_lang:
        lang_directive = f"#LANG:{','.join(lang_codes)}"
        writer.writerow([lang_directive] + [""] * max(0, len(headers) - 1))
    writer.writerow(headers)

    for row_idx in range(max_len):
        row_cells: list[str] = []
        for r in rings:
            items = r.get("items", [])
            if row_idx >= len(items):
                row_cells.append("")
                continue
            item = items[row_idx]
            if isinstance(item, str):
                row_cells.append(item)
                continue
            texts = item.get("texts") or {}
            if is_single_lang:
                c0 = lang_codes[0] if lang_codes else "TEXT"
                word_val = str(
                    texts.get(c0)
                    or texts.get(c0.lower())
                    or next((v for v in texts.values() if str(v or "").strip()), "")
                ).strip()
                img_url = str(item.get("imageUrl") or "").strip()
                row_cells.append(f"{word_val} / IMG:{img_url}" if (word_val and img_url) else (f"IMG:{img_url}" if img_url else word_val))
            else:
                joined = " / ".join(
                    str(texts.get(code) or texts.get(code.lower()) or "").strip()
                    for code in lang_codes
                ).strip(" /")
                img_url = str(item.get("imageUrl") or "").strip()
                if img_url:
                    joined = f"{joined} / IMG:{img_url}" if joined else f"IMG:{img_url}"
                row_cells.append(joined)
        writer.writerow(row_cells)

    return ("\ufeff" + out.getvalue()).encode("utf-8")


def normalize_google_sheet_candidates(raw_url: str) -> list[tuple[str, str]]:
    """
    將使用者貼入的各種 Google Sheet 網址（分享頁 /edit、pubhtml、發佈為 CSV 等）
    自動轉換為實際可讀取的下載候選清單：[(url, 'xlsx'|'csv'), ...]
    """
    url = (raw_url or "").strip()
    if not url:
        return []

    # 1) 「發佈到網路」格式：/spreadsheets/d/e/2PACX-.../pubhtml 或 pub
    pub_match = re.search(r"docs\.google\.com/spreadsheets/d/e/([a-zA-Z0-9_-]+)", url)
    if pub_match:
        pub_id = pub_match.group(1)
        gid_match = re.search(r"(?:[?&#]|&)gid=([0-9]+)", url)
        gid_qs = f"&gid={gid_match.group(1)}&single=true" if gid_match else ""
        return [
            (f"https://docs.google.com/spreadsheets/d/e/{pub_id}/pub?output=xlsx", "xlsx"),
            (f"https://docs.google.com/spreadsheets/d/e/{pub_id}/pub?output=csv{gid_qs}", "csv"),
        ]

    # 2) 標準 Google Sheet 連結：/spreadsheets/d/<SHEET_ID>/edit?...
    sheet_match = re.search(r"docs\.google\.com/spreadsheets/d/([a-zA-Z0-9_-]+)", url)
    if sheet_match:
        sheet_id = sheet_match.group(1)
        gid_match = re.search(r"(?:[?&#]|&)gid=([0-9]+)", url)
        gid_qs = f"&gid={gid_match.group(1)}" if gid_match else ""
        gviz_gid = f"&gid={gid_match.group(1)}" if gid_match else ""
        return [
            (f"https://docs.google.com/spreadsheets/d/{sheet_id}/export?format=xlsx", "xlsx"),
            (f"https://docs.google.com/spreadsheets/d/{sheet_id}/gviz/tq?tqx=out:csv{gviz_gid}", "csv"),
            (f"https://docs.google.com/spreadsheets/d/{sheet_id}/export?format=csv{gid_qs}", "csv"),
        ]

    return [(url, "csv")]
