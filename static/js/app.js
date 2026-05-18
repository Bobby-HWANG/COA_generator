// ── 상태 ──────────────────────────────────────────────────
let selectedTemplateKey  = null;
let selectedTemplateData = null;
let selectedFiles        = [];
let extractedData        = null;
// inspType 맵: label → inputType ('ok_ng' | 'text')
let inspTypeMap          = {};

// ── 초기화 ─────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  await loadTemplates();
  const cfg = await apiFetch('/api/config');
  if (!cfg.api_key) {
    setTimeout(() => toast('⚙ 먼저 우측 상단 [설정]에서 API 키와 저장 폴더를 설정하세요', ''), 700);
  }
});

// ── 템플릿 목록 로드 ───────────────────────────────────────
async function loadTemplates() {
  const list = await apiFetch('/api/templates');
  const grid = document.getElementById('templateGrid');
  grid.innerHTML = '';
  list.forEach(tpl => {
    const card = document.createElement('div');
    card.className = 'tpl-card';
    card.dataset.key = tpl.key;
    const inspLabels = (tpl.inspections||[]).map(i => i.label || i);
    const typeTag = tpl.type === 'master_sheet'
      ? `<span class="tpl-tag" style="background:#DCFCE7;color:#15803D">기능검사</span>`
      : '';
    card.innerHTML = `
      <div class="tpl-label">${tpl.label}</div>
      <div class="tpl-items">${typeTag}${inspLabels.slice(0,4).map(l => `<span class="tpl-tag">${l.substring(0,14)}</span>`).join('')}${inspLabels.length>4?`<span class="tpl-tag">+${inspLabels.length-4}항목</span>`:''}</div>
    `;
    card.onclick = () => selectTemplate(tpl, card);
    grid.appendChild(card);
  });
}

function selectTemplate(tpl, cardEl) {
  document.querySelectorAll('.tpl-card').forEach(c => c.classList.remove('active'));
  cardEl.classList.add('active');
  selectedTemplateKey  = tpl.key;
  selectedTemplateData = tpl;

  // inspTypeMap 빌드
  inspTypeMap = {};
  (tpl.inspections || []).forEach(i => { inspTypeMap[i.label] = i.inputType || 'ok_ng'; });

  // Step 2로 이동
  document.getElementById('step1').style.display = 'none';
  document.getElementById('step2').style.display = '';
  document.getElementById('selectedBar').textContent = `✔ 선택된 양식: ${tpl.label}`;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── 드래그 앤 드롭 ─────────────────────────────────────────
function handleDragOver(e)  { e.preventDefault(); document.getElementById('dropZone').classList.add('drag-over'); }
function handleDragLeave(e) { document.getElementById('dropZone').classList.remove('drag-over'); }
function handleDrop(e)      { e.preventDefault(); document.getElementById('dropZone').classList.remove('drag-over'); addFiles([...e.dataTransfer.files]); }
function handleFileSelect(e){ addFiles([...e.target.files]); e.target.value = ''; }

function addFiles(files) {
  const ok = files.filter(f => f.type.startsWith('image/'));
  if (ok.length < files.length) toast('이미지 파일만 가능합니다', 'err');
  selectedFiles = [...selectedFiles, ...ok];
  renderPreviews();
}

function renderPreviews() {
  const grid = document.getElementById('previewGrid');
  const btnC = document.getElementById('btnClear');
  const btnA = document.getElementById('btnAnalyze');
  if (!selectedFiles.length) {
    grid.style.display = 'none'; btnC.style.display = 'none'; btnA.style.display = 'none';
    return;
  }
  grid.style.display = 'grid'; btnC.style.display = ''; btnA.style.display = '';
  grid.innerHTML = '';
  selectedFiles.forEach((f, i) => {
    const div = document.createElement('div');
    div.className = 'preview-item';
    div.innerHTML = `<img src="${URL.createObjectURL(f)}" alt=""><button class="preview-remove" onclick="removeFile(${i})">✕</button>`;
    grid.appendChild(div);
  });
}
function removeFile(i) { selectedFiles.splice(i, 1); renderPreviews(); }
function clearImages()  { selectedFiles = []; renderPreviews(); }

// ── 영역 선택 → AI 분석 ────────────────────────────────────
const crop = {
  fileIndex: 0, allCrops: [],
  isDrawing: false, startX: 0, startY: 0, rect: null,
  scale: 1
};

function startCropFlow() {
  if (!selectedFiles.length) return toast('이미지를 먼저 업로드하세요', 'err');
  crop.allCrops  = [];
  crop.fileIndex = 0;
  openCropUI(0);
}

function openCropUI(idx) {
  const file   = selectedFiles[idx];
  const total  = selectedFiles.length;
  const img    = document.getElementById('cropImg');
  const canvas = document.getElementById('cropCanvas');
  const overlay= document.getElementById('cropOverlay');
  const info   = document.getElementById('cropInfo');

  info.textContent = `이미지 ${idx+1} / ${total}  —  데이터 영역을 마우스로 드래그하세요`;
  crop.rect = null;
  overlay.style.display = 'flex';

  img.onload = () => {
    // 캔버스를 표시된 이미지 크기에 맞춤
    const w = img.offsetWidth, h = img.offsetHeight;
    canvas.width  = w; canvas.height = h;
    canvas.style.width  = w + 'px';
    canvas.style.height = h + 'px';
    // 이미지 위에 정확히 겹치도록
    canvas.style.left = img.offsetLeft + 'px';
    canvas.style.top  = img.offsetTop  + 'px';
    crop.scale = img.naturalWidth / w;  // 실제 픽셀 비율

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    canvas.onmousedown  = e => cropDown(e, canvas);
    canvas.onmousemove  = e => cropMove(e, canvas);
    canvas.onmouseup    = ()=> { crop.isDrawing = false; };
    canvas.ontouchstart = e => { e.preventDefault(); cropDown(e.touches[0], canvas); };
    canvas.ontouchmove  = e => { e.preventDefault(); cropMove(e.touches[0], canvas); };
    canvas.ontouchend   = e => { e.preventDefault(); crop.isDrawing = false; };
  };
  img.src = URL.createObjectURL(file);
}

function cropPos(e, canvas) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (canvas.width  / r.width),
    y: (e.clientY - r.top)  * (canvas.height / r.height)
  };
}

function cropDown(e, canvas) {
  const p = cropPos(e, canvas);
  crop.isDrawing = true;
  crop.startX = p.x; crop.startY = p.y; crop.rect = null;
}

function cropMove(e, canvas) {
  if (!crop.isDrawing) return;
  const p   = cropPos(e, canvas);
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const x = Math.min(crop.startX, p.x), y = Math.min(crop.startY, p.y);
  const rw = Math.abs(p.x - crop.startX), rh = Math.abs(p.y - crop.startY);

  ctx.clearRect(0, 0, w, h);
  // 어두운 배경
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.fillRect(0, 0, w, h);
  // 선택 영역 투명 (지움)
  ctx.clearRect(x, y, rw, rh);
  // 파란 테두리
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth   = 2.5;
  ctx.strokeRect(x, y, rw, rh);
  // 크기 텍스트
  ctx.fillStyle = '#2563EB';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`${Math.round(rw)}×${Math.round(rh)}`, x + 4, y - 6 < 12 ? y + 16 : y - 6);

  crop.rect = {x, y, w: rw, h: rh};
}

function resetCropRect() {
  const canvas = document.getElementById('cropCanvas');
  canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  crop.rect = null;
}

function cancelCrop() {
  document.getElementById('cropOverlay').style.display = 'none';
  crop.allCrops = [];
}

async function confirmCrop() {
  if (!crop.rect || crop.rect.w < 10 || crop.rect.h < 10)
    return toast('영역을 드래그하여 선택하세요', 'err');

  // 실제 이미지 픽셀 좌표로 변환
  const s = crop.scale;
  const {x, y, w, h} = crop.rect;
  const ax = Math.round(x*s), ay = Math.round(y*s);
  const aw = Math.round(w*s), ah = Math.round(h*s);

  // 오프스크린 캔버스에 크롭
  const off = document.createElement('canvas');
  off.width = aw; off.height = ah;
  off.getContext('2d').drawImage(
    document.getElementById('cropImg'), ax, ay, aw, ah, 0, 0, aw, ah
  );
  const dataUrl = off.toDataURL('image/jpeg', 0.93);
  crop.allCrops.push({ dataUrl });

  // 다음 이미지가 있으면 순서대로
  const next = crop.fileIndex + 1;
  if (next < selectedFiles.length) {
    crop.fileIndex = next;
    openCropUI(next);
  } else {
    document.getElementById('cropOverlay').style.display = 'none';
    await runCropAnalysis();
  }
}

async function runCropAnalysis() {
  const cfg = await apiFetch('/api/config');
  if (!cfg.api_key) { toast('API 키를 설정하세요', 'err'); openSettings(); return; }

  setLoading(true, 'AI가 선택 영역을 분석 중입니다...');
  try {
    const res  = await fetch('/api/analyze-crop', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        template_key: selectedTemplateKey,
        images: crop.allCrops
      })
    });
    const json = await res.json();
    if (!res.ok) { setLoading(false); return toast(json.error, 'err'); }
    extractedData = json.data;
    populateStep3(extractedData);
    setLoading(false);
    showStep(3);
    toast(`선택 영역 분석 완료!`, 'ok');
  } catch (err) {
    setLoading(false);
    toast('오류: ' + err.message, 'err');
  }
}

// ── 수동 입력 ───────────────────────────────────────────────
async function manualEntry() {
  setLoading(true, '입력 양식을 준비 중입니다...');
  try {
    const res  = await fetch('/api/manual-data', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ template_key: selectedTemplateKey })
    });
    const json = await res.json();
    if (!res.ok) { setLoading(false); return toast(json.error, 'err'); }
    extractedData = json.data;
    populateStep3(extractedData);
    setLoading(false);
    showStep(3);
    toast('수동 입력 모드 — 직접 값을 입력하세요', '');
  } catch (err) {
    setLoading(false);
    toast('오류: ' + err.message, 'err');
  }
}

// ── AI 분석 ────────────────────────────────────────────────
async function runAnalysis() {
  if (!selectedFiles.length) return toast('이미지를 먼저 업로드하세요', 'err');
  const cfg = await apiFetch('/api/config');
  if (!cfg.api_key) { toast('API 키를 설정하세요', 'err'); openSettings(); return; }

  setLoading(true, 'AI가 이미지를 분석 중입니다...');

  const fd = new FormData();
  fd.append('template_key', selectedTemplateKey);
  selectedFiles.forEach(f => fd.append('images', f));

  try {
    const res = await fetch('/api/analyze', { method: 'POST', body: fd });
    const json = await res.json();
    if (!res.ok) { setLoading(false); return toast(json.error, 'err'); }

    extractedData = json.data;
    populateStep3(extractedData);
    setLoading(false);
    showStep(3);
    toast(`이미지 ${selectedFiles.length}장 분석 완료!`, 'ok');
  } catch (err) {
    setLoading(false);
    toast('서버 오류: ' + err.message, 'err');
  }
}

// ── Step3 데이터 채우기 ────────────────────────────────────
function populateStep3(data) {
  document.getElementById('f_작성일').value = data.작성일 || today();
  document.getElementById('f_측정일').value = data.측정일 || today();

  // 시리얼번호
  const serialList = document.getElementById('serialList');
  serialList.innerHTML = '';
  const serials = data.시리얼번호 || [''];
  serials.forEach(s => addSerialRow(s));

  // 검사 결과 테이블 재생성
  buildResultTable(data);
}

function today() { return new Date().toISOString().slice(0,10); }

// ── 시리얼번호 행 ──────────────────────────────────────────
function addSerial(val='') {
  addSerialRow(val);
  // 컬럼 헤더 업데이트
  rebuildTableHeaders();
}

function addSerialRow(val='') {
  const list = document.getElementById('serialList');
  const idx  = list.children.length;
  const div  = document.createElement('div');
  div.className = 'serial-item';
  div.innerHTML = `
    <span style="font-size:.75rem;color:#9CA3AF;min-width:24px">#${idx+1}</span>
    <input type="text" value="${esc(val)}" placeholder="Serial No." oninput="rebuildTableHeaders()">
    <button class="serial-del" onclick="this.parentElement.remove(); renumberSerials(); rebuildTableHeaders()">✕</button>
  `;
  list.appendChild(div);
}

function renumberSerials() {
  document.querySelectorAll('#serialList .serial-item').forEach((el, i) => {
    el.querySelector('span').textContent = `#${i+1}`;
  });
}

function getSerials() {
  return [...document.querySelectorAll('#serialList .serial-item input')].map(i => i.value.trim()).filter(Boolean);
}

// ── 결과 테이블 생성 ───────────────────────────────────────
function buildResultTable(data) {
  const serials = data.시리얼번호 || [];
  const results = data.검사결과  || [];
  renderTable(serials, results);
}

function renderTable(serials, results) {
  const head = document.getElementById('resultHead');
  const body = document.getElementById('resultBody');
  if (!results.length) { head.innerHTML=''; body.innerHTML='<tr><td colspan="20" style="padding:20px;color:#9CA3AF">검사항목 없음</td></tr>'; return; }

  // master_sheet 타입 여부 확인
  const isMasterSheet = selectedTemplateData && selectedTemplateData.type === 'master_sheet';

  // 헤더
  let hHtml;
  if (isMasterSheet) {
    hHtml = '<tr><th style="min-width:200px">항목</th><th style="min-width:220px">값</th></tr>';
  } else {
    const sCount = Math.max(serials.length, 1);
    hHtml = '<tr><th style="min-width:140px">검사항목</th>';
    for (let i=0; i<sCount; i++) hHtml += `<th>${serials[i] ? `#${i+1}<br><span style="font-size:.68rem;opacity:.8">${serials[i].slice(-8)}</span>` : `#${i+1}`}</th>`;
    hHtml += '<th>종합판정</th></tr>';
  }
  head.innerHTML = hHtml;

  // 바디
  body.innerHTML = '';
  const sCount2 = Math.max(serials.length, 1);
  results.forEach((item, ri) => {
    const tr   = document.createElement('tr');
    const inputType = inspTypeMap[item.label] || 'ok_ng';
    let cells  = `<td style="text-align:left;font-weight:600">${esc(item.label)}</td>`;

    if (isMasterSheet || inputType === 'text') {
      // 텍스트 입력 (LOT번호, 측정값 등)
      const v = Array.isArray(item.results) ? (item.results[0] || '') : (item.results || '');
      cells += `<td><input type="text" class="insp-text" data-ri="${ri}" value="${esc(v)}" style="width:100%;border:1px solid #E5E7EB;border-radius:5px;padding:3px 6px;font-size:.82rem;font-family:inherit"></td>`;
    } else {
      // OK/NG 선택 + 종합판정
      const vals = Array.isArray(item.results) ? item.results : Array(sCount2).fill(item.results || 'OK');
      for (let i=0; i<sCount2; i++) {
        const v = vals[i] || 'OK';
        cells += `<td><select onchange="updateJudgment(${ri})">
          <option value="OK" ${v.toUpperCase()==='OK'?'selected':''}>OK</option>
          <option value="NG" ${v.toUpperCase()==='NG'?'selected':''}>NG</option>
        </select></td>`;
      }
      const j   = item.judgment || 'OK';
      const jCls= j.toUpperCase()==='NG'?'cell-ng':'cell-ok';
      cells += `<td class="${jCls}" id="j_${ri}">${j}</td>`;
    }

    tr.innerHTML = cells;
    body.appendChild(tr);
  });
}

function rebuildTableHeaders() {
  const body = document.getElementById('resultBody');
  if (!body.rows.length) return;
  const head = document.getElementById('resultHead');
  const isMasterSheet = selectedTemplateData && selectedTemplateData.type === 'master_sheet';
  if (isMasterSheet) {
    head.innerHTML = '<tr><th style="min-width:200px">항목</th><th style="min-width:220px">값</th></tr>';
    return;
  }
  const serials = getSerials();
  const sCount  = Math.max(serials.length, 1);
  let hHtml     = '<tr><th style="min-width:140px">검사항목</th>';
  for (let i=0; i<sCount; i++) hHtml += `<th>${serials[i] ? `#${i+1}<br><span style="font-size:.68rem;opacity:.8">${serials[i].slice(-8)}</span>` : `#${i+1}`}</th>`;
  hHtml += '<th>종합판정</th></tr>';
  head.innerHTML = hHtml;
}

function updateJudgment(rowIdx) {
  const tr  = document.getElementById('resultBody').rows[rowIdx];
  const sel = [...tr.querySelectorAll('select')];
  const hasNG = sel.some(s => s.value === 'NG');
  const cell  = document.getElementById(`j_${rowIdx}`);
  cell.textContent = hasNG ? 'NG' : 'OK';
  cell.className   = hasNG ? 'cell-ng' : 'cell-ok';
}

// ── COA 생성 ───────────────────────────────────────────────
async function generateCOA() {
  setLoading(true, 'Excel 성적서를 생성하고 저장 중입니다...');

  const serials  = getSerials();
  const body     = document.getElementById('resultBody');
  const results  = [];
  const rowItems = document.querySelectorAll('#resultBody tr');
  const isMasterSheet = selectedTemplateData && selectedTemplateData.type === 'master_sheet';

  rowItems.forEach((tr, ri) => {
    const label = tr.cells[0].textContent;
    if (isMasterSheet || inspTypeMap[label] === 'text') {
      // 텍스트 입력값
      const inp = tr.querySelector('input.insp-text');
      const val = inp ? inp.value.trim() : '';
      results.push({ label, results: [val], judgment: '' });
    } else {
      // OK/NG 선택값
      const sels     = [...tr.querySelectorAll('select')].map(s => s.value);
      const jCell    = document.getElementById(`j_${ri}`);
      const judgment = jCell ? jCell.textContent : 'OK';
      results.push({ label, results: sels, judgment });
    }
  });

  const payload = {
    template_key: selectedTemplateKey,
    data: {
      작성일:   document.getElementById('f_작성일').value,
      측정일:   document.getElementById('f_측정일').value,
      시리얼번호: serials,
      검사결과: results
    }
  };

  try {
    const res  = await fetch('/api/generate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) return toast(json.error, 'err');

    document.getElementById('r_filename').textContent = '📄 ' + json.filename;
    document.getElementById('r_filepath').textContent = '📁 ' + json.filepath;
    showStep(4);
    toast('성적서가 저장되었습니다!', 'ok');
  } catch (err) {
    setLoading(false);
    toast('오류: ' + err.message, 'err');
  }
}

// ── 내비게이션 ─────────────────────────────────────────────
function showStep(n) {
  [1,2,3,4].forEach(i => {
    const el = document.getElementById(`step${i}`);
    if (el) el.style.display = (i===n) ? '' : 'none';
  });
  document.getElementById('loadingArea').style.display = 'none';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setLoading(on, msg='') {
  document.getElementById('loadingArea').style.display = on ? '' : 'none';
  if (msg) document.getElementById('loadingText').textContent = msg;
  [1,2,3,4].forEach(i => {
    const el = document.getElementById(`step${i}`);
    if (el) el.style.display = on ? 'none' : '';
  });
  if (!on) {
    // restore current step visibility
    if (extractedData) showStep(3);
    else if (selectedTemplateKey) showStep(2);
    else showStep(1);
  }
}

function goStep1() { showStep(1); }
function goStep2() { showStep(2); }

function resetAll() {
  selectedFiles = []; extractedData = null;
  renderPreviews();
  document.querySelectorAll('.tpl-card').forEach(c => c.classList.remove('active'));
  showStep(1);
}

// ── 폴더 열기 ──────────────────────────────────────────────
async function openFolder() {
  const r = await apiFetch('/api/open-folder', 'POST');
  if (r.error) toast(r.error, 'err');
}

// ── 설정 ───────────────────────────────────────────────────
async function openSettings() {
  const cfg = await apiFetch('/api/config');
  document.getElementById('s_api').value  = cfg.api_key   || '';
  document.getElementById('s_path').value = cfg.save_path || '';
  document.getElementById('settingsModal').style.display = 'flex';
}
function closeSettings() { document.getElementById('settingsModal').style.display = 'none'; }
function bgClose(e) { if (e.target === document.getElementById('settingsModal')) closeSettings(); }

async function saveSettings() {
  const api  = document.getElementById('s_api').value.trim();
  const path = document.getElementById('s_path').value.trim();
  if (!api)  return toast('API 키를 입력하세요', 'err');
  if (!path) return toast('저장 폴더를 입력하세요', 'err');
  const r = await apiFetch('/api/config', 'POST', { api_key: api, save_path: path });
  if (r.success) { closeSettings(); toast('설정 저장 완료', 'ok'); }
}

// ── 유틸 ───────────────────────────────────────────────────
async function apiFetch(url, method='GET', body=null) {
  const opts = { method, headers: {} };
  if (body) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  const res = await fetch(url, opts);
  return res.json();
}

function esc(v) {
  return String(v||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

let _toastTimer;
function toast(msg, type='') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className   = 'toast' + (type ? ' '+type : '');
  el.style.display = '';
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3500);
}
