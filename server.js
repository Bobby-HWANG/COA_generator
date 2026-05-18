const express  = require('express');
const multer   = require('multer');
const path     = require('path');
const fs       = require('fs');
const Anthropic = require('@anthropic-ai/sdk');
const { TEMPLATES } = require('./template_config');

const app  = express();
const PORT = process.env.PORT || 5000;

const BASE_DIR   = __dirname;
const UPLOAD_DIR = path.join(BASE_DIR, 'uploads');
const CONFIG_FILE= path.join(BASE_DIR, 'config.json');

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ── 미들웨어 ──────────────────────────────────────────────
app.use(express.json({ limit: '50mb' }));
app.use('/static', express.static(path.join(BASE_DIR, 'static')));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename:    (req, file, cb) => {
    const ext  = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}_${Math.random().toString(36).slice(2,8)}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\//i.test(file.mimetype))
});

// ── 설정 ─────────────────────────────────────────────────
function loadConfig() {
  const def = { save_path: path.join(BASE_DIR, 'output'), api_key: '' };
  if (fs.existsSync(CONFIG_FILE)) {
    try { return { ...def, ...JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8')) }; } catch {}
  }
  return def;
}
function saveConfig(d) { fs.writeFileSync(CONFIG_FILE, JSON.stringify(d, null, 2), 'utf-8'); }

// ── 라우트: 메인 ──────────────────────────────────────────
app.get('/', (req, res) => res.sendFile(path.join(BASE_DIR, 'templates', 'index.html')));

app.get('/api/config', (req, res) => res.json(loadConfig()));
app.post('/api/config', (req, res) => {
  const c = { ...loadConfig(), ...req.body };
  saveConfig(c);
  fs.mkdirSync(c.save_path, { recursive: true });
  res.json({ success: true });
});

// ── 라우트: 템플릿 목록 ───────────────────────────────────
app.get('/api/templates', (req, res) => {
  const list = Object.entries(TEMPLATES).map(([key, t]) => {
    let inspections;
    if (t.type === 'master_sheet') {
      // master_sheet 타입: masterInspections에서 가져옴
      inspections = (t.masterInspections || []).map(i => ({
        label: i.label,
        inputType: i.inputType || 'text'
      }));
    } else {
      // 표준 타입: sheets에서 가져옴
      inspections = Object.values(t.sheets || {})
        .flatMap(s => (s.inspections || []).filter(i => !i.refSheet))
        .map(i => ({ label: i.label, inputType: 'ok_ng' }));
    }
    return {
      key,
      label: t.label,
      type: t.type || 'standard',
      maxSamples: t.maxSamples,
      inspections
    };
  });
  res.json(list);
});

// ── 라우트: 수동 입력용 빈 데이터 ────────────────────────
app.post('/api/manual-data', (req, res) => {
  const { template_key } = req.body;
  const tpl = TEMPLATES[template_key];
  if (!tpl) return res.status(400).json({ error: '잘못된 템플릿입니다.' });

  const today = new Date().toISOString().slice(0, 10);
  let inspections;
  if (tpl.type === 'master_sheet') {
    inspections = (tpl.masterInspections || []).map(i => ({
      label: i.label, results: [''], judgment: ''
    }));
  } else {
    inspections = Object.values(tpl.sheets || {})
      .flatMap(s => (s.inspections || []).filter(i => !i.refSheet))
      .map(i => ({ label: i.label, results: ['OK'], judgment: 'OK' }));
  }
  res.json({
    success: true,
    data: { 작성일: today, 측정일: today, 시리얼번호: [''], 검사결과: inspections }
  });
});

// ── 라우트: 영역 선택 분석 (base64) ──────────────────────
app.post('/api/analyze-crop', async (req, res) => {
  const config = loadConfig();
  if (!config.api_key)
    return res.status(400).json({ error: 'API 키를 먼저 설정해주세요 (우측 상단 ⚙ 설정)' });

  const { template_key, images } = req.body;
  if (!template_key || !TEMPLATES[template_key])
    return res.status(400).json({ error: '템플릿을 선택해주세요.' });
  if (!images || !images.length)
    return res.status(400).json({ error: '분석할 이미지가 없습니다.' });

  const tpl = TEMPLATES[template_key];
  let inspItems;
  if (tpl.type === 'master_sheet') {
    inspItems = (tpl.masterInspections || []).map(i => ({ label: i.label, inputType: 'text' }));
  } else {
    inspItems = Object.values(tpl.sheets || {})
      .flatMap(s => (s.inspections || []).filter(i => !i.refSheet))
      .map(i => ({ label: i.label, inputType: 'ok_ng' }));
  }

  // base64 dataUrl → 임시 파일로 저장 후 분석
  const tempFiles = [];
  try {
    for (const img of images) {
      const base64 = img.dataUrl.replace(/^data:image\/\w+;base64,/, '');
      const tmpPath = path.join(UPLOAD_DIR, `crop_${Date.now()}_${Math.random().toString(36).slice(2,8)}.jpg`);
      fs.writeFileSync(tmpPath, Buffer.from(base64, 'base64'));
      tempFiles.push(tmpPath);
    }
    const result = await analyzeImages(tempFiles, config.api_key, tpl, inspItems);
    tempFiles.forEach(f => { try { fs.unlinkSync(f); } catch {} });
    res.json({ success: true, data: result });
  } catch (err) {
    tempFiles.forEach(f => { try { fs.unlinkSync(f); } catch {} });
    console.error('Crop analyze 오류:', err.message);
    res.status(500).json({ error: `AI 분석 오류: ${err.message}` });
  }
});

// ── 라우트: AI 이미지 분석 ────────────────────────────────
app.post('/api/analyze', upload.array('images', 20), async (req, res) => {
  const config = loadConfig();
  if (!config.api_key)
    return res.status(400).json({ error: 'API 키를 먼저 설정해주세요 (우측 상단 ⚙ 설정)' });

  const templateKey = req.body.template_key;
  if (!templateKey || !TEMPLATES[templateKey])
    return res.status(400).json({ error: '템플릿을 선택해주세요.' });

  const tpl = TEMPLATES[templateKey];
  const files = req.files || [];
  if (!files.length)
    return res.status(400).json({ error: '이미지를 업로드해주세요.' });

  // 해당 템플릿의 검사 항목 목록
  let inspItems;
  if (tpl.type === 'master_sheet') {
    inspItems = (tpl.masterInspections || []).map(i => ({ label: i.label, inputType: 'text' }));
  } else {
    inspItems = Object.values(tpl.sheets || {})
      .flatMap(s => (s.inspections || []).filter(i => !i.refSheet))
      .map(i => ({ label: i.label, inputType: 'ok_ng' }));
  }

  try {
    const result = await analyzeImages(files.map(f => f.path), config.api_key, tpl, inspItems);
    files.forEach(f => { try { fs.unlinkSync(f.path); } catch {} });
    res.json({ success: true, data: result });
  } catch (err) {
    files.forEach(f => { try { fs.unlinkSync(f.path); } catch {} });
    console.error('AI 오류:', err.message);
    res.status(500).json({ error: `AI 분석 오류: ${err.message}` });
  }
});

// ── Claude Vision 분석 함수 ───────────────────────────────
async function analyzeImages(imagePaths, apiKey, tpl, inspItems) {
  const client = new Anthropic({ apiKey });
  const content = [];

  for (const p of imagePaths) {
    const ext  = path.extname(p).toLowerCase().replace('.', '');
    const mime = { jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png',
                   gif:'image/gif',  webp:'image/webp', bmp:'image/png' }[ext] || 'image/png';
    content.push({
      type: 'image',
      source: { type: 'base64', media_type: mime,
                data: fs.readFileSync(p).toString('base64') }
    });
  }

  const today = new Date().toISOString().slice(0,10);

  if (tpl.type === 'master_sheet') {
    // ── Master Sheet 타입 프롬프트 (기능검사) ─────────────
    const inspJson = inspItems.map(i => ({
      label: i.label,
      results: ["(이미지에서 읽은 값, 없으면 빈 문자열)"]
    }));
    content.push({ type: 'text', text: `
이 이미지는 "${tpl.label}" COA(기능 검사 성적서)에 입력할 데이터입니다.
이미지에서 아래 정보를 읽어 정확히 JSON 형식으로 반환하세요.
JSON만 반환하고 다른 설명 텍스트는 절대 포함하지 마세요.

{
  "작성일": "YYYY-MM-DD (예: ${today})",
  "측정일": "YYYY-MM-DD (예: ${today})",
  "시리얼번호": ["완제품 LOT번호 (예: 260417M100A1000009)"],
  "검사결과": ${JSON.stringify(inspJson, null, 2)}
}

주의사항:
- 날짜가 안 보이면 오늘 날짜(${today})를 사용하세요.
- 시리얼번호는 완제품 LOT 번호 1개입니다.
- 각 검사결과 항목의 results[0]에 해당 LOT번호 또는 측정값을 넣으세요.
- LH/RH 링크, 토크, 모듈토크, 지지대 각 부품의 LOT번호와 기능 측정값을 찾아 넣으세요.
- 값이 확인되지 않으면 빈 문자열("")을 넣으세요.
` });
  } else {
    // ── 표준 타입 프롬프트 (출하검사 등) ─────────────────
    const inspJson = inspItems.map(i => ({
      label: i.label,
      results: ["(각 샘플번호별 OK 또는 NG 값 배열, 예: OK)"],
      judgment: "OK 또는 NG"
    }));
    content.push({ type: 'text', text: `
이 이미지는 "${tpl.label}" COA(검사 성적서)에 입력할 데이터입니다.
이미지에서 아래 정보를 읽어 정확히 JSON 형식으로 반환하세요.
JSON만 반환하고 다른 설명 텍스트는 절대 포함하지 마세요.

{
  "작성일": "YYYY-MM-DD (예: ${today})",
  "측정일": "YYYY-MM-DD (예: ${today})",
  "시리얼번호": ["Serial No.1", "Serial No.2", ...],
  "검사결과": ${JSON.stringify(inspJson, null, 2)}
}

주의사항:
- 날짜가 안 보이면 오늘 날짜(${today})를 사용하세요.
- 시리얼번호는 이미지에서 읽힌 모든 Serial No.를 배열로 넣으세요.
- 검사결과의 results 배열은 각 시리얼번호 순서에 맞춰 OK/NG를 넣으세요.
- 값이 확인되지 않으면 "OK"로 기본값을 넣으세요.
` });
  }

  const response = await client.messages.create({
    model: 'claude-opus-4-5',
    max_tokens: 4096,
    messages: [{ role: 'user', content }]
  });

  let text = response.content[0].text.trim();
  const m = text.match(/\{[\s\S]*\}/);
  if (m) text = m[0];
  return JSON.parse(text);
}

// ── 라우트: COA Excel 생성 ────────────────────────────────
app.post('/api/generate', async (req, res) => {
  const { template_key, data } = req.body;
  if (!template_key || !data)
    return res.status(400).json({ error: '데이터가 없습니다.' });

  const tpl = TEMPLATES[template_key];
  if (!tpl) return res.status(400).json({ error: '잘못된 템플릿입니다.' });

  const config   = loadConfig();
  const savePath = config.save_path;
  fs.mkdirSync(savePath, { recursive: true });

  // 출력 파일명
  const ts       = new Date().toISOString().replace(/[:.]/g,'-').slice(0,19).replace('T','_');
  const baseFile = path.basename(tpl.file, '.xlsx');
  const outFile  = `${baseFile}_작성완료_${ts}.xlsx`;
  const outPath  = path.join(savePath, outFile);

  try {
    await fillTemplate(tpl, data, outPath);
    res.json({ success: true, filename: outFile, filepath: outPath });
  } catch (err) {
    console.error('Excel 오류:', err);
    res.status(500).json({ error: `Excel 생성 오류: ${err.message}` });
  }
});

// ── 템플릿 복사 + 셀 삽입 함수 ───────────────────────────
async function fillTemplate(tpl, data, outPath) {
  const ExcelJS = require('exceljs');
  const wb = new ExcelJS.Workbook();

  // 기존 템플릿 파일 로드
  await wb.xlsx.readFile(tpl.file);

  // 날짜 파싱
  const [작성연, 작성월, 작성일d] = parseDate(data.작성일);
  const [측정연, 측정월, 측정일d] = parseDate(data.측정일);

  // ── Master Sheet 타입 처리 (기본형 기능검사) ──────────────
  if (tpl.type === 'master_sheet') {
    const masterWs = wb.getWorksheet(tpl.masterSheetName);
    if (!masterWs) throw new Error(`Master Sheet "${tpl.masterSheetName}" not found`);

    // 작성일
    if (tpl.작성일) {
      const fmt = tpl.작성일.format
        .replace('{YYYY}', 작성연).replace('{MM}', 작성월).replace('{DD}', 작성일d);
      masterWs.getCell(tpl.작성일.masterCell).value = fmt;
    }

    // 측정일 (모든 부품에 동일하게)
    if (tpl.측정일) {
      const fmt = tpl.측정일.format
        .replace('{YYYY}', 측정연).replace('{MM}', 측정월).replace('{DD}', 측정일d);
      (tpl.측정일.masterCells || []).forEach(c => { masterWs.getCell(c).value = fmt; });
    }

    // 완제품 LOT (시리얼번호[0] → C10)
    if (tpl.완제품lot && data.시리얼번호 && data.시리얼번호[0]) {
      masterWs.getCell(tpl.완제품lot.masterCell).value = data.시리얼번호[0];
    }

    // 부품별 LOT/기능값 (검사결과 → masterCell)
    const 결과Map = {};
    (data.검사결과 || []).forEach(item => { 결과Map[item.label] = item; });
    (tpl.masterInspections || []).forEach(insp => {
      const item = 결과Map[insp.label];
      if (item) {
        const val = Array.isArray(item.results) ? (item.results[0] || '') : (item.results || '');
        if (val !== '') masterWs.getCell(insp.masterCell).value = val;
      }
    });

    await wb.xlsx.writeFile(outPath);
    return;
  }

  // ── 표준 타입 처리 (출하검사 등) ─────────────────────────
  for (const [sheetName, sheetCfg] of Object.entries(tpl.sheets || {})) {
    const ws = wb.getWorksheet(sheetName);
    if (!ws) { console.warn(`시트 없음: ${sheetName}`); continue; }

    // ── 작성일 셀 ─────────────────────────────────────
    if (sheetCfg.작성일) {
      const cell = ws.getCell(sheetCfg.작성일.cell);
      const fmt  = sheetCfg.작성일.format
        .replace('{YYYY}', 작성연).replace('{MM}', 작성월).replace('{DD}', 작성일d);
      cell.value = fmt;
    }

    // ── 측정일 셀 ─────────────────────────────────────
    if (sheetCfg.측정일) {
      const cell = ws.getCell(sheetCfg.측정일.cell);
      const fmt  = sheetCfg.측정일.format
        .replace('{YYYY}', 측정연).replace('{MM}', 측정월).replace('{DD}', 측정일d);
      cell.value = fmt;
    }

    // ── 시리얼 번호 행 ────────────────────────────────
    if (sheetCfg.serials) {
      const serials = data.시리얼번호 || [];
      const { cols, row } = sheetCfg.serials;
      cols.forEach((col, i) => {
        if (serials[i] !== undefined) {
          ws.getCell(`${col}${row}`).value = serials[i] || '';
        }
      });
    }

    // ── 검사 항목별 결과 ──────────────────────────────
    if (sheetCfg.inspections) {
      const 결과Map = {};
      (data.검사결과 || []).forEach(item => { 결과Map[item.label] = item; });
      const serials = data.시리얼번호 || [];

      for (const insp of sheetCfg.inspections) {
        if (insp.refSheet) continue;

        const item = 결과Map[insp.label];
        if (!item) continue;

        const results = Array.isArray(item.results) ? item.results : [item.results];

        insp.sampleCols.forEach((col, i) => {
          if (i < serials.length || i < results.length) {
            ws.getCell(`${col}${insp.row}`).value = results[i] || results[0] || 'OK';
          }
        });

        if (insp.judgmentCol) {
          ws.getCell(`${insp.judgmentCol}${insp.row}`).value = item.judgment || 'OK';
        }
      }
    }
  }

  await wb.xlsx.writeFile(outPath);
}

// ── 날짜 파싱 헬퍼 ───────────────────────────────────────
function parseDate(str) {
  if (!str) {
    const now = new Date();
    return [String(now.getFullYear()), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')];
  }
  const m = String(str).match(/(\d{4})[^\d](\d{1,2})[^\d](\d{1,2})/);
  if (m) return [m[1], m[2].padStart(2,'0'), m[3].padStart(2,'0')];
  return [new Date().getFullYear(), '01', '01'].map(String);
}

// ── 폴더 열기 ────────────────────────────────────────────
app.post('/api/open-folder', (req, res) => {
  const folder = loadConfig().save_path;
  if (folder && fs.existsSync(folder)) {
    require('child_process').exec(`explorer "${folder}"`);
    return res.json({ success: true });
  }
  res.status(404).json({ error: '폴더를 찾을 수 없습니다.' });
});

// ── 서버 시작 ─────────────────────────────────────────────
app.listen(PORT, '127.0.0.1', () => {
  console.log('='.repeat(50));
  console.log('  COA 자동 작성 시스템 시작');
  console.log(`  브라우저 → http://localhost:${PORT}`);
  console.log('='.repeat(50));
});
