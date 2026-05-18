// ── COA 템플릿별 셀 매핑 설정 ─────────────────────────────
// 각 템플릿의 "변수 입력 셀" 위치를 정의합니다.
// 고정 내용(검사항목, 규격 등)은 수정하지 않고,
// 날짜·시리얼번호·측정결과만 해당 셀에 삽입합니다.

const BASE = 'C:\\황_DOWNLOAD\\X-BLE SHOULDER COA작성';

const TEMPLATES = {

  // ── 단품: WAIST CLIP ASSY 출하검사 ────────────────────
  waist_clip: {
    label: '단품 - WAIST CLIP ASSY (출하검사)',
    file: `${BASE}\\단품\\(R2100-RO000 RH, R2104-RO000 LH) WAIST CLIP ASSY_단품 출하 검사성적서_착용부_Rev.0_262318_현대모터스튜디오.xlsx`,
    maxSamples: 10,
    sheets: {
      '검사 성적서 갑': {
        // 날짜 정보
        작성일:  { cell: 'AB4', format: '작성일 : {YYYY}년   {MM}월   {DD}일' },
        측정일:  { cell: 'N5',  format: '측정일 : {YYYY}. {MM}. {DD}.' },
        // 시리얼 번호 (최대 10개, T11~AC11)
        serials: { startCell: 'T11', cols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], row: 11 },
        // 검사 항목별 결과 (갑지 갱신 셀)
        // 각 row: {sampleCols: [...], judgmentCol: 'AH'}
        inspections: [
          { row: 12, label: '외관-스크래치',       sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 13, label: '외관-Print',           sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 14, label: '소켓스프링 삽입상태',  sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 15, label: '허리클립 체결상태',    sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 16, label: '나사도포제(외관)',      sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 17, label: '스냅버튼 압입상태',    sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 18, label: 'UDI 라벨 리딩',        sampleCols: [], judgmentCol: 'AH', refSheet: true },
          { row: 19, label: '포장검사',              sampleCols: [], judgmentCol: 'AH', refSheet: true },
        ]
      },
      '검사 성적서 을_부착검사': {
        측정일: { cell: 'N5', format: '측정일 : {YYYY}. {MM}. {DD}.' },
        inspections: [
          { row: 8, label: '스냅버튼 이탈', sampleCols: ['N'], judgmentCol: null },
        ]
      }
    }
  },

  // ── 단품: VEST 출하검사 ────────────────────────────────
  vest: {
    label: '단품 - VEST (출하검사)',
    file: `${BASE}\\단품\\(R2401-RO000,R2402-RO000,R2406-RO000) VEST_단품 출하 검사성적서_착용부_Rev.0_260318_헌대모터스튜디오.xlsx`,
    maxSamples: 10,
    sheets: {
      '검사 성적서 갑': {
        작성일:  { cell: 'AB4', format: '작성일 : {YYYY}년   {MM}월   {DD}일' },
        측정일:  { cell: 'N5',  format: '측정일 : {YYYY}. {MM}. {DD}.' },
        serials: { startCell: 'T11', cols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], row: 11 },
        inspections: [
          { row: 12, label: '외관-조끼',              sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 13, label: '조끼 칼라 및 광택도',    sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 14, label: 'UDI 라벨 리딩',          sampleCols: [], judgmentCol: 'AH', refSheet: true },
          { row: 15, label: '포장검사',                sampleCols: [], judgmentCol: 'AH', refSheet: true },
        ]
      },
      '검사 성적서 을_외관검사': {
        측정일: { cell: 'M4', format: '측정일 : {YYYY}. {MM}. {DD}.' },
        inspections: [
          { row: 7,  label: '조끼 외관(로고)',         sampleCols: ['M','N','O','P','Q','R','S','T','U','V'], judgmentCol: 'W' },
          { row: 8,  label: '이염/비침/찢어짐',        sampleCols: ['M','N','O','P','Q','R','S','T','U','V'], judgmentCol: 'W' },
          { row: 9,  label: '지퍼 작동',               sampleCols: ['M','N','O','P','Q','R','S','T','U','V'], judgmentCol: 'W' },
          { row: 10, label: '스냅 작동',               sampleCols: ['M','N','O','P','Q','R','S','T','U','V'], judgmentCol: 'W' },
          { row: 11, label: '봉제선 정렬',             sampleCols: ['M','N','O','P','Q','R','S','T','U','V'], judgmentCol: 'W' },
          { row: 12, label: '봉제 들뜸/실풀림',        sampleCols: ['M','N','O','P','Q','R','S','T','U','V'], judgmentCol: 'W' },
          { row: 13, label: '탄력/조임',               sampleCols: ['M','N','O','P','Q','R','S','T','U','V'], judgmentCol: 'W' },
          { row: 14, label: 'TAG/내용물',              sampleCols: ['M','N','O','P','Q','R','S','T','U','V'], judgmentCol: 'W' },
        ]
      }
    }
  },

  // ── 조절형: 기능검사 ────────────────────────────────────
  adj_function: {
    label: '조절형 - SHOULDER-ADJ-LV1 (기능검사)',
    file: `${BASE}\\조절형\\(R2A03-RO110) SHOULDER-ADJ-LV1, ARM , VEST  ASSY_기능검사 성적서_Rev.1_LOT 260414M100A2000005.xlsx`,
    maxSamples: 10,
    sheets: {
      '검사 성적서 갑': {
        작성일:  { cell: 'AB4', format: '작성일 : {YYYY}년   {MM}월   {DD}일' },
        측정일:  { cell: 'N5',  format: '측정일 : {YYYY}. {MM}. {DD}.' },
        serials: { startCell: 'T11', cols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], row: 11 },
        inspections: [] // 기능검사는 을지가 메인
      }
    }
  },

  // ── 조절형: 출하검사 ────────────────────────────────────
  adj_shipment: {
    label: '조절형 - SHOULDER-ADJ-LV1 (출하검사)',
    file: `${BASE}\\조절형\\(R2A03-RO110) SHOULDER-ADJ-LV1, ARM , VEST  ASSY_출하검사 성적서_Rev.2_260414M100A2000005.xlsx`,
    maxSamples: 10,
    sheets: {
      '검사 성적서 갑': {
        작성일:  { cell: 'AB4', format: '작성일 : {YYYY}년   {MM}월   {DD}일' },
        측정일:  { cell: 'N5',  format: '측정일 : {YYYY}. {MM}. {DD}.' },
        serials: { startCell: 'T11', cols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], row: 11 },
        inspections: [
          { row: 12, label: '외관',           sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 13, label: '칼라 및 광택도', sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 14, label: 'UDI 라벨 리딩', sampleCols: [], judgmentCol: 'AH', refSheet: true },
          { row: 15, label: '포장검사',       sampleCols: [], judgmentCol: 'AH', refSheet: true },
        ]
      }
    }
  },

  // ── 기본형: 기능검사 (Master Sheet 방식) ───────────────────
  basic_function: {
    label: '기본형 - SHOULDER-BASIC-LV1 (기능검사)',
    file: `${BASE}\\기본형\\(R2A00-RO000) SHOULDER-BASIC-LV1, ARM , VEST  ASSY_기능검사 성적서_Rev.1_LOT 260417M100A1000009.xlsx`,
    type: 'master_sheet',
    maxSamples: 1,
    masterSheetName: 'Master Sheet',
    // 작성일 → Master Sheet B3
    작성일: { masterCell: 'B3', format: '작성일   :   {YYYY}년   {MM}월   {DD}일' },
    // 측정일 → Master Sheet C8~N8 (모든 부품 동일)
    측정일: {
      masterCells: ['C8','D8','E8','F8','G8','H8','I8','J8','K8','L8','M8','N8'],
      format: '측정일 : {YYYY}.{MM}.{DD}.'
    },
    // 완제품 LOT → Master Sheet C10 (시리얼번호로 입력)
    완제품lot: { masterCell: 'C10' },
    // 부품별 LOT(row 6) + 기능값(row 7) → 검사결과 항목으로 입력
    masterInspections: [
      { label: 'LH 링크① LOT',        masterCell: 'C6', inputType: 'text' },
      { label: 'LH 링크② LOT',        masterCell: 'D6', inputType: 'text' },
      { label: 'LH 토크① LOT',        masterCell: 'E6', inputType: 'text' },
      { label: 'LH 토크② LOT',        masterCell: 'F6', inputType: 'text' },
      { label: 'LH 모듈토크 LOT',     masterCell: 'G6', inputType: 'text' },
      { label: 'LH 지지대 LOT',       masterCell: 'H6', inputType: 'text' },
      { label: 'RH 링크① LOT',        masterCell: 'I6', inputType: 'text' },
      { label: 'RH 링크② LOT',        masterCell: 'J6', inputType: 'text' },
      { label: 'RH 토크① LOT',        masterCell: 'K6', inputType: 'text' },
      { label: 'RH 토크② LOT',        masterCell: 'L6', inputType: 'text' },
      { label: 'RH 모듈토크 LOT',     masterCell: 'M6', inputType: 'text' },
      { label: 'RH 지지대 LOT',       masterCell: 'N6', inputType: 'text' },
      { label: 'LH 링크① 기능값',     masterCell: 'C7', inputType: 'text' },
      { label: 'LH 링크② 기능값',     masterCell: 'D7', inputType: 'text' },
      { label: 'LH 토크① 기능값(N·m)',masterCell: 'E7', inputType: 'text' },
      { label: 'LH 토크② 기능값(N·m)',masterCell: 'F7', inputType: 'text' },
      { label: 'LH 모듈토크 기능값',  masterCell: 'G7', inputType: 'text' },
      { label: 'LH 지지대 기능값(N)', masterCell: 'H7', inputType: 'text' },
      { label: 'RH 링크① 기능값',     masterCell: 'I7', inputType: 'text' },
      { label: 'RH 링크② 기능값',     masterCell: 'J7', inputType: 'text' },
      { label: 'RH 토크① 기능값(N·m)',masterCell: 'K7', inputType: 'text' },
      { label: 'RH 토크② 기능값(N·m)',masterCell: 'L7', inputType: 'text' },
      { label: 'RH 모듈토크 기능값',  masterCell: 'M7', inputType: 'text' },
      { label: 'RH 지지대 기능값(N)', masterCell: 'N7', inputType: 'text' },
    ],
    sheets: {} // 직접 시트 쓰기 없음 (Master Sheet만 사용)
  },

  // ── 기본형: 출하검사 ────────────────────────────────────
  basic_shipment: {
    label: '기본형 - SHOULDER-BASIC-LV1 (출하검사)',
    file: `${BASE}\\기본형\\(R2A00-RO000) SHOULDER-BASIC-LV1, ARM , VEST  ASSY_출하검사 성적서_Rev.1_LOT 260417M100A1000009.xlsx`,
    maxSamples: 10,
    sheets: {
      '검사 성적서 갑 ': {
        작성일:  { cell: 'AB4', format: '작성일   :   {YYYY}년   {MM}월   {DD}일' },
        측정일:  { cell: 'N5',  format: '측정일 : {YYYY}.{MM}.{DD}.' },
        serials: { cols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], row: 11 },
        inspections: [
          { row: 12, label: '외관 커버',             sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 13, label: '외관 조립상태',          sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 14, label: '외관 봉제상태',          sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 15, label: '외관 칼라 및 엠보',      sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 16, label: '외관 커버 도장',         sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 17, label: '광택도',                 sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 18, label: '외관 알루미늄 아노다이징',sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 19, label: '외관 CFRP',             sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 20, label: '조끼 외관',             sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 21, label: '조끼 칼라 및 광택도',   sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 22, label: '동작검사',              sampleCols: [], judgmentCol: 'AH', refSheet: true },
          { row: 23, label: '폴딩 동작검사',         sampleCols: ['T','U','V','W','X','Y','Z','AA','AB','AC'], judgmentCol: 'AH' },
          { row: 24, label: 'UDI 라벨 리딩',        sampleCols: [], judgmentCol: 'AH', refSheet: true },
          { row: 25, label: '포장검사',              sampleCols: [], judgmentCol: 'AH', refSheet: true },
        ]
      }
    }
  }
};

module.exports = { TEMPLATES };
