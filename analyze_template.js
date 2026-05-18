const ExcelJS = require('exceljs');
const path = require('path');

async function analyzeFile(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);

  console.log('\n' + '='.repeat(90));
  console.log('파일:', path.basename(filePath));
  console.log('시트 수:', wb.worksheets.length);
  console.log('='.repeat(90));

  wb.eachSheet((ws, sheetId) => {
    console.log(`\n[시트 ${sheetId}: "${ws.name}"]  행수:${ws.rowCount} 열수:${ws.columnCount}`);
    ws.eachRow({ includeEmpty: false }, (row, rowNum) => {
      row.eachCell({ includeEmpty: false }, (cell) => {
        let val = cell.value;
        if (val && typeof val === 'object' && val.richText) val = val.richText.map(r => r.text).join('');
        if (val && typeof val === 'object' && val.formula) val = `[수식:${val.formula}]=${val.result}`;
        const str = String(val ?? '').trim();
        if (str !== '' && str !== 'null') {
          console.log(`  ${cell.address.padEnd(6)} | ${str.substring(0, 120)}`);
        }
      });
    });
  });
}

async function main() {
  const files = [
    'C:\\황_DOWNLOAD\\X-BLE SHOULDER COA작성\\기본형\\(R2A00-RO000) SHOULDER-BASIC-LV1, ARM , VEST  ASSY_기능검사 성적서_Rev.1_LOT 260417M100A1000009.xlsx',
    'C:\\황_DOWNLOAD\\X-BLE SHOULDER COA작성\\기본형\\(R2A00-RO000) SHOULDER-BASIC-LV1, ARM , VEST  ASSY_출하검사 성적서_Rev.1_LOT 260417M100A1000009.xlsx',
  ];
  for (const f of files) {
    try { await analyzeFile(f); }
    catch(e) { console.log(`\n[오류] ${path.basename(f)}: ${e.message}`); }
  }
}
main();
