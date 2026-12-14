/**
 * dataLoader.js (v4.0)
 * 支援：
 * - 動態自訂多國語言清單（wordBank.languages，例如 ZH/JP/EN 或 KR/FR/ES）
 * - 多分頁分類群組（ring.group）
 * - Excel (.xlsx) / CSV 上傳解析與匯出（經由後端 /api/wordbank/*）
 * - Google Sheet CSV 代理讀取（避免瀏覽器 CORS）
 * - BYOK Gemini API 詞庫擴充
 * - 本機進度自動存檔（繼續上次進度）
 */

const DEFAULT_LOCAL_PATH = './data/words.json';
const SESSION_STORAGE_KEY = 'idea-orbit-v6-session';

const DEFAULT_RING_COLORS = [
  '#A59ACA', '#33A6B8', '#FFB11B', '#F17C67', '#5DAC81',
  '#7DB9DE', '#E16B8C', '#CA7A2C', '#818CF8', '#34D399',
];
const DEFAULT_TILT_DEGS = [0, 24, -24, 44, -44, 14, -14, 34];

const DEFAULT_LANGUAGES = [
  { code: 'ZH', label: '中文', defaultOn: true },
  { code: 'JP', label: '日本語', defaultOn: true },
  { code: 'EN', label: 'English', defaultOn: false },
];

const DEFAULT_NIPPON_PALETTE = [
  { name: '藤紫', romaji: 'Fujimurasaki', hex: '#A59ACA' },
  { name: '淺蔥', romaji: 'Asagi', hex: '#33A6B8' },
  { name: '山吹', romaji: 'Yamabuki', hex: '#FFB11B' },
  { name: '珊瑚', romaji: 'Sango', hex: '#F17C67' },
  { name: '若竹', romaji: 'Wakatake', hex: '#5DAC81' },
  { name: '紅梅', romaji: 'Kobai', hex: '#E16B8C' },
  { name: '勿忘草', romaji: 'Wasurenagusa', hex: '#7DB9DE' },
  { name: '瑠璃', romaji: 'Ruri', hex: '#005CAF' },
  { name: '琥珀', romaji: 'Kohaku', hex: '#CA7A2C' },
  { name: '紅藤', romaji: 'Benifuji', hex: '#B481BB' },
];

function formatRomajiTitle(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

function normalizeNippon(rawNippon, fallbackPalette, idx) {
  const base = rawNippon || fallbackPalette[idx % fallbackPalette.length];
  return {
    name: base.name || '藤紫',
    romaji: formatRomajiTitle(base.romaji || 'Fujimurasaki'),
    hex: base.hex || '#A59ACA',
  };
}

function normalizeLanguages(rawLangs) {
  if (!Array.isArray(rawLangs) || rawLangs.length === 0) {
    return DEFAULT_LANGUAGES.map((l) => ({ ...l }));
  }
  const seen = new Set();
  const out = [];
  rawLangs.forEach((l, idx) => {
    const code = String(l?.code || l || '').trim().toUpperCase();
    if (!code || seen.has(code)) return;
    seen.add(code);
    out.push({
      code,
      label: String(l?.label || code).trim() || code,
      defaultOn: rawLangs.length === 1 ? true : l?.defaultOn !== undefined ? Boolean(l.defaultOn) : idx < 2,
    });
  });
  if (out.length === 0) return DEFAULT_LANGUAGES.map((l) => ({ ...l }));
  if (!out.some((l) => l.defaultOn)) out[0].defaultOn = true;
  return out;
}

function normalizeItem(entry, ringIdx, itemIdx, langCodes, palette) {
  if (typeof entry === 'string') {
    let clean = entry.trim();
    let imageUrl = '';
    const imgMatch = clean.match(/(?:^|\s*[\/|｜]\s*|\s+)IMG:(\S+)/i);
    if (imgMatch) {
      imageUrl = imgMatch[1].trim();
      clean = (clean.slice(0, imgMatch.index) + clean.slice(imgMatch.index + imgMatch[0].length))
        .replace(/^\s*[\/|｜]\s*|\s*[\/|｜]\s*$/g, '')
        .trim();
    }
    const parts = clean.split(/\s*[\/|｜]\s*/).map((p) => p.trim()).filter(Boolean);
    const texts = {};
    const first = parts[0] || clean;
    langCodes.forEach((code, idx) => {
      texts[code] = parts[idx] || first;
    });
    const out = {
      id: `r${ringIdx}-${itemIdx}`,
      texts,
      nippon: normalizeNippon(null, palette, itemIdx),
    };
    if (imageUrl) out.imageUrl = imageUrl;
    return out;
  }

  const rawTexts = entry?.texts && typeof entry.texts === 'object' ? entry.texts : null;
  const texts = {};
  const fallback = rawTexts
    ? Object.values(rawTexts).find((v) => String(v || '').trim()) || ''
    : entry?.zh || entry?.jp || entry?.en || `詞彙 ${itemIdx + 1}`;

  langCodes.forEach((code) => {
    const lower = code.toLowerCase();
    const val = rawTexts
      ? rawTexts[code] ?? rawTexts[lower] ?? fallback
      : entry?.[lower] ?? entry?.[code] ?? fallback;
    texts[code] = String(val || fallback).trim();
  });

  const out = {
    id: entry?.id || `r${ringIdx}-${itemIdx}`,
    texts,
    nippon: normalizeNippon(entry?.nippon, palette, itemIdx),
  };
  const img = String(entry?.imageUrl || '').trim();
  if (img) out.imageUrl = img;
  return out;
}

/**
 * 依據目前系統介面語言（zh / ja / en）解析以 `/` 分隔的多語類別或分頁名稱
 */
export function localizeLabel(rawName, uiLang = 'zh') {
  const clean = String(rawName || '').trim();
  if (!clean) return '';
  const parts = clean.split(/\s*[\/|｜]\s*/).map((p) => p.trim()).filter(Boolean);
  if (parts.length <= 1) return clean;
  if (parts.length === 2) {
    return uiLang === 'en' ? parts[1] : parts[0];
  }
  if (uiLang === 'ja') return parts[1] || parts[0];
  if (uiLang === 'en') return parts[2] || parts[1] || parts[0];
  return parts[0];
}

/**
 * 依據目前動態語言陣列（例如 ['ZH', 'JP'] 或 ['KR', 'EN']）格式化節點文字
 */
export function formatItemByLangs(item, activeLangCodes, separator = ' · ') {
  if (!item) return '—';
  const codes = activeLangCodes && activeLangCodes.length > 0 ? activeLangCodes : Object.keys(item.texts || {});
  const parts = [];
  for (const code of codes) {
    const upper = String(code).toUpperCase();
    const text = item.texts?.[upper] ?? item.texts?.[code.toLowerCase()];
    if (text && !parts.includes(text)) {
      parts.push(text);
    }
  }
  if (parts.length === 0 && item.texts) {
    const firstVal = Object.values(item.texts).find(Boolean);
    if (firstVal) parts.push(firstVal);
  }
  return parts.join(separator) || '—';
}

export function validateWordBank(rawData, { minRings = 2 } = {}) {
  if (!rawData || !Array.isArray(rawData.rings) || rawData.rings.length < minRings) {
    throw new Error(`詞庫格式無效：至少必須包含 ${minRings} 個以上種類欄位。`);
  }

  const languages = normalizeLanguages(rawData.languages);
  const langCodes = languages.map((l) => l.code);
  const palette =
    Array.isArray(rawData.nipponPalette) && rawData.nipponPalette.length > 0
      ? rawData.nipponPalette.map((p, i) => normalizeNippon(p, DEFAULT_NIPPON_PALETTE, i))
      : DEFAULT_NIPPON_PALETTE;

  const normalizedRings = rawData.rings.map((ring, idx) => {
    const rawList = Array.isArray(ring.items)
      ? ring.items
      : Array.isArray(ring.words)
      ? ring.words
      : [];

    const items = rawList
      .map((entry, itemIdx) => normalizeItem(entry, idx, itemIdx, langCodes, palette))
      .filter((item) => Object.values(item.texts).some(Boolean));

    if (items.length === 0) {
      throw new Error(`第 ${idx + 1} 層種類（${ring.name || ring.id}）缺少詞彙。`);
    }

    const defaultEnabled =
      ring.enabledByDefault !== undefined ? Boolean(ring.enabledByDefault) : idx < 5;

    return {
      id: ring.id || `ring-${idx}`,
      name: ring.name || `種類 ${idx + 1}`,
      shortName: ring.shortName || ring.name || `種類 ${idx + 1}`,
      group: String(ring.group || '核心維度').trim() || '核心維度',
      color: ring.color || DEFAULT_RING_COLORS[idx % DEFAULT_RING_COLORS.length],
      radius: Number(ring.radius) || 4.2 + idx * 1.65,
      tiltDeg:
        ring.tiltDeg !== undefined
          ? Number(ring.tiltDeg)
          : DEFAULT_TILT_DEGS[idx % DEFAULT_TILT_DEGS.length],
      enabledByDefault: defaultEnabled,
      items,
    };
  });

  return {
    meta: {
      name: rawData.meta?.name || '預設詞庫',
      version: rawData.meta?.version || '4.0.0',
      source: rawData.meta?.source || 'local',
      loadedAt: rawData.meta?.loadedAt || new Date().toISOString(),
    },
    core: {
      defaultTitle: rawData.core?.defaultTitle ?? '',
      placeholder: rawData.core?.placeholder || '主題內容（例如：桌面療癒小物）',
    },
    languages,
    nipponPalette: palette,
    rings: normalizedRings,
  };
}

export function extractTemplatePreset(fullWordBank, preset = 'zh') {
  const raw = String(preset || 'zh').trim().toLowerCase();
  const norm = raw === 'jp' ? 'ja' : ['zh', 'ja', 'en', 'multi'].includes(raw) ? raw : 'zh';
  const wb = JSON.parse(JSON.stringify(fullWordBank));

  if (norm === 'multi') {
    (wb.rings || []).forEach((r) => {
      r.group = 'IdeaOrbit_Words';
    });
    wb.meta = { ...(wb.meta || {}), name: '中 / 日 / 英 三語混合範本' };
    return validateWordBank(wb);
  }

  const presetMap = {
    zh: { code: 'ZH', label: '繁體中文', partIdx: 0, group: '詞庫', metaName: '繁體中文範本' },
    ja: { code: 'JP', label: '日本語', partIdx: 1, group: 'ワード一覧', metaName: '日本語テンプレート' },
    en: { code: 'EN', label: 'English', partIdx: 2, group: 'Word Bank', metaName: 'English Preset' },
  };
  const cfg = presetMap[norm];
  wb.languages = [{ code: cfg.code, label: cfg.label, defaultOn: true }];
  wb.meta = { ...(wb.meta || {}), name: cfg.metaName };

  (wb.rings || []).forEach((r) => {
    const parts = String(r.name || r.shortName || '')
      .split(/\s*[\/|｜]\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    const localName = parts[cfg.partIdx] || parts[0] || r.name;
    r.name = localName;
    r.shortName = localName;
    r.group = cfg.group;
    r.items = (r.items || []).map((it) => {
      const texts = it?.texts || {};
      const val = String(
        texts[cfg.code] ?? texts[cfg.code.toLowerCase()] ?? Object.values(texts).find((v) => String(v || '').trim()) ?? ''
      ).trim();
      return {
        ...it,
        texts: { [cfg.code]: val },
      };
    });
  });

  return validateWordBank(wb);
}

export async function loadLocalWords(url = DEFAULT_LOCAL_PATH, preset = null) {
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`無法載入預設詞庫（HTTP ${response.status}）`);
  }
  const rawJson = await response.json();
  if (preset) {
    return extractTemplatePreset(rawJson, preset);
  }
  return validateWordBank(rawJson);
}

export async function uploadWordBankFile(file) {
  if (!file) throw new Error('請選擇要上傳的檔案。');
  if (file.name.toLowerCase().endsWith('.numbers')) {
    throw new Error('Apple Numbers 請先選擇「檔案 → 輸出至 → Excel (.xlsx) 或 CSV」後再上傳。');
  }

  const form = new FormData();
  form.append('file', file, file.name);

  const response = await fetch('/api/wordbank/upload', {
    method: 'POST',
    body: form,
  });

  if (!response.ok) {
    const errPayload = await response.json().catch(() => ({}));
    throw new Error(errPayload.detail || `上傳解析失敗（HTTP ${response.status}）`);
  }

  return validateWordBank(await response.json());
}

function buildDirectGoogleCsvCandidates(rawUrl) {
  const url = (rawUrl || '').trim();
  const pubMatch = url.match(/docs\.google\.com\/spreadsheets\/d\/e\/([a-zA-Z0-9_-]+)/);
  if (pubMatch) {
    const pubId = pubMatch[1];
    const gidMatch = url.match(/(?:[?&#]|&)gid=([0-9]+)/);
    const gidQs = gidMatch ? `&gid=${gidMatch[1]}&single=true` : '';
    return [`https://docs.google.com/spreadsheets/d/e/${pubId}/pub?output=csv${gidQs}`];
  }
  const sheetMatch = url.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (sheetMatch) {
    const sheetId = sheetMatch[1];
    const gidMatch = url.match(/(?:[?&#]|&)gid=([0-9]+)/);
    const gidQs = gidMatch ? `&gid=${gidMatch[1]}` : '';
    return [
      `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv${gidQs}`,
      `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv${gidQs}`,
      `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent('核心維度 _ コア _ Core')}`,
      `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent('核心維度')}`,
    ];
  }
  return [url];
}

export async function loadGoogleSheetCSV(csvUrl) {
  const cleanUrl = (csvUrl || '').trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    throw new Error('請輸入有效的 Google Sheet 網址（http:// 或 https://）。');
  }

  let backendErrorMsg = '';
  try {
    const response = await fetch('/api/wordbank/google-sheet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: cleanUrl }),
    });
    if (response.ok) {
      return validateWordBank(await response.json());
    }
    const errPayload = await response.json().catch(() => ({}));
    backendErrorMsg = errPayload.detail || `HTTP ${response.status}`;
  } catch (err) {
    backendErrorMsg = err.message;
  }

  // Fallback: 嘗試由使用者瀏覽器端直接透過 CORS 抓取 Google Sheet CSV（適用網路受限或個人登入權限情境）
  const directCandidates = buildDirectGoogleCsvCandidates(cleanUrl);
  for (const directUrl of directCandidates) {
    try {
      const directResp = await fetch(directUrl);
      if (!directResp.ok) continue;
      const csvText = await directResp.text();
      const head = csvText.slice(0, 260).trim().toLowerCase();
      if (!csvText.trim() || head.startsWith('<!doctype') || head.startsWith('<html')) {
        continue;
      }
      const csvFile = new File([csvText], 'google-sheet.csv', { type: 'text/csv' });
      const parsed = await uploadWordBankFile(csvFile);
      parsed.meta.source = 'google-sheet-csv';
      parsed.meta.name = cleanUrl;
      return parsed;
    } catch {
      // try next candidate
    }
  }

  throw new Error(backendErrorMsg || '讀取 Google Sheet 失敗，請確認連結與「知道連結的任何人可檢視／發布到網路」權限。');
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function buildClientSideCsvText(wordBank) {
  const langs = (wordBank.languages || []).map((l) => l.code);
  const isSingle = langs.length <= 1;
  const rings = wordBank.rings || [];
  const escapeCsv = (val) => {
    const s = String(val ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const lines = [];
  if (!isSingle) {
    const langRow = [`#LANG:${langs.join(',')}`, ...new Array(Math.max(0, rings.length - 1)).fill('')];
    lines.push(langRow.map(escapeCsv).join(','));
  }
  lines.push(rings.map((r, i) => escapeCsv(r.name || r.shortName || `Category ${i + 1}`)).join(','));
  const maxLen = Math.max(0, ...rings.map((r) => (r.items || []).length));
  for (let rIdx = 0; rIdx < maxLen; rIdx += 1) {
    const cells = rings.map((r) => {
      const item = r.items?.[rIdx];
      if (!item) return '';
      const texts = item.texts || {};
      let text = isSingle
        ? String(texts[langs[0]] ?? Object.values(texts).find((v) => String(v || '').trim()) ?? '').trim()
        : langs.map((c) => String(texts[c] || '').trim()).filter(Boolean).join(' / ');
      if (item.imageUrl) {
        text = text ? `${text} / IMG:${item.imageUrl}` : `IMG:${item.imageUrl}`;
      }
      return escapeCsv(text);
    });
    lines.push(cells.join(','));
  }
  return `\ufeff${lines.join('\r\n')}`;
}

export async function downloadTemplateXlsx(filename, preset = 'zh') {
  const safePreset = preset === 'jp' ? 'ja' : ['zh', 'ja', 'en', 'multi'].includes(preset) ? preset : 'zh';
  const outName = filename || `idea-orbit-template-${safePreset}.xlsx`;
  const response = await fetch(`/api/wordbank/template.xlsx?preset=${encodeURIComponent(safePreset)}`);
  if (!response.ok) throw new Error(`下載範本失敗（HTTP ${response.status}）`);
  triggerBlobDownload(await response.blob(), outName);
}

export async function downloadTemplateCsv(filename, preset = 'zh') {
  const safePreset = preset === 'jp' ? 'ja' : ['zh', 'ja', 'en', 'multi'].includes(preset) ? preset : 'zh';
  const outName = filename || `idea-orbit-template-${safePreset}.csv`;
  try {
    const response = await fetch(`/api/wordbank/template.csv?preset=${encodeURIComponent(safePreset)}`);
    if (response.ok) {
      triggerBlobDownload(await response.blob(), outName);
      return;
    }
  } catch {
    // Fallback for static hosting without backend API
  }
  const wb = await loadLocalWords(DEFAULT_LOCAL_PATH, safePreset);
  const csvText = buildClientSideCsvText(wb);
  triggerBlobDownload(new Blob([csvText], { type: 'text/csv;charset=utf-8' }), outName);
}

export async function exportWordBankXlsx(wordBank, filenamePrefix = 'idea-orbit-wordbank') {
  const response = await fetch('/api/wordbank/export.xlsx', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(wordBank),
  });
  if (!response.ok) {
    const errPayload = await response.json().catch(() => ({}));
    throw new Error(errPayload.detail || `匯出 Excel 失敗（HTTP ${response.status}）`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const dateStr = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}-${dateStr}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportWordBankCsv(wordBank) {
  const response = await fetch('/api/wordbank/export.csv', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(wordBank),
  });
  if (!response.ok) {
    const errPayload = await response.json().catch(() => ({}));
    throw new Error(errPayload.detail || `匯出 CSV 失敗（HTTP ${response.status}）`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const dateStr = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `idea-orbit-wordbank-${dateStr}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function expandCategoryWithAI({
  apiKey,
  categoryName,
  existingItems,
  languages,
  prompt,
  count = 6,
}) {
  const existingWords = (existingItems || []).map((item) =>
    formatItemByLangs(item, [languages?.[0]?.code || 'ZH'], ' / ')
  );

  const response = await fetch('/api/ai/expand', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Gemini-Api-Key': apiKey || '',
    },
    body: JSON.stringify({
      categoryName,
      existingWords,
      languages,
      prompt,
      count,
    }),
  });

  if (!response.ok) {
    const errPayload = await response.json().catch(() => ({}));
    throw new Error(errPayload.detail || `AI 生成失敗（HTTP ${response.status}）`);
  }

  const data = await response.json();
  const langCodes = (languages || []).map((l) => l.code);
  return (data.items || []).map((entry, idx) =>
    normalizeItem(entry, 99, idx, langCodes, DEFAULT_NIPPON_PALETTE)
  );
}

export function saveWorkspaceSession(snapshot) {
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
}

export function loadWorkspaceSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.wordBank || !Array.isArray(parsed.wordBank.rings)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearWorkspaceSession() {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // ignore
  }
}

const SAVED_PROJECTS_KEY = 'idea_orbit_saved_projects_v1';

export function loadSavedProjects() {
  try {
    const raw = localStorage.getItem(SAVED_PROJECTS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveNamedProject(project, forceNew = false) {
  const list = loadSavedProjects();
  const normTitle = String(project.title || '').trim().toLowerCase();
  const idx = forceNew
    ? -1
    : list.findIndex(
        (p) => p.id === project.id || (normTitle && String(p.title || '').trim().toLowerCase() === normTitle)
      );
  if (idx >= 0) {
    const updated = { ...project, id: list[idx].id };
    list.splice(idx, 1);
    list.unshift(updated);
  } else {
    list.unshift(project);
  }
  try {
    localStorage.setItem(SAVED_PROJECTS_KEY, JSON.stringify(list.slice(0, 24)));
  } catch {
    // ignore quota errors
  }
  return list;
}

export function deleteSavedProject(id) {
  const next = loadSavedProjects().filter((p) => p.id !== id);
  try {
    localStorage.setItem(SAVED_PROJECTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function mergeWordBanks(baseWordBank, incomingWordBank) {
  const base = JSON.parse(JSON.stringify(baseWordBank || {}));
  const incoming = validateWordBank(incomingWordBank, { minRings: 1 });

  const langMap = new Map();
  normalizeLanguages(base.languages).forEach((l) => langMap.set(l.code, { ...l }));
  incoming.languages.forEach((l) => {
    if (!langMap.has(l.code)) langMap.set(l.code, { ...l, defaultOn: false });
  });
  const mergedLangs = Array.from(langMap.values());
  const langCodes = mergedLangs.map((l) => l.code);

  const normKey = (name) =>
    String(name || '')
      .split('/')[0]
      .trim()
      .toLowerCase();

  const itemSig = (item) => {
    const primaryCode = langCodes[0] || 'ZH';
    const firstText = String(item?.texts?.[primaryCode] || Object.values(item?.texts || {})[0] || '')
      .trim()
      .toLowerCase();
    const img = String(item?.imageUrl || '').trim().toLowerCase();
    return `${firstText}::${img}`;
  };

  let addedRings = 0;
  let addedItems = 0;
  const rings = Array.isArray(base.rings) ? base.rings : [];

  incoming.rings.forEach((incRing) => {
    const incFull = String(incRing.name || '').trim().toLowerCase();
    const incShort = normKey(incRing.name);
    const existingRing = rings.find(
      (r) =>
        String(r.name || '').trim().toLowerCase() === incFull ||
        (incShort && normKey(r.name) === incShort)
    );

    if (existingRing) {
      const seen = new Set((existingRing.items || []).map(itemSig));
      incRing.items.forEach((item, idx) => {
        const sig = itemSig(item);
        if (seen.has(sig)) return;
        seen.add(sig);
        const cloned = JSON.parse(JSON.stringify(item));
        cloned.id = `${existingRing.id}-m${Date.now()}-${idx}`;
        existingRing.items.push(cloned);
        addedItems += 1;
      });
    } else {
      const nextIdx = rings.length;
      const clonedRing = JSON.parse(JSON.stringify(incRing));
      clonedRing.id = `ring-merged-${Date.now()}-${nextIdx}`;
      clonedRing.color = DEFAULT_RING_COLORS[nextIdx % DEFAULT_RING_COLORS.length];
      clonedRing.radius = 4.2 + nextIdx * 1.65;
      clonedRing.tiltDeg = DEFAULT_TILT_DEGS[nextIdx % DEFAULT_TILT_DEGS.length];
      clonedRing.enabledByDefault = nextIdx < 8;
      rings.push(clonedRing);
      addedRings += 1;
      addedItems += clonedRing.items.length;
    }
  });

  const mergedPayload = validateWordBank({
    ...base,
    meta: {
      ...(base.meta || {}),
      name: `${base.meta?.name || '詞庫'} + ${incoming.meta?.name || '匯入'}`,
      loadedAt: new Date().toISOString(),
    },
    languages: mergedLangs,
    rings,
  });

  return { wordBank: mergedPayload, addedRings, addedItems };
}
