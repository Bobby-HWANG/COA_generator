from pathlib import Path
from datetime import datetime
import openpyxl
from openpyxl.styles import (
    Font, Alignment, PatternFill, Border, Side, GradientFill
)
from openpyxl.utils import get_column_letter
from openpyxl.drawing.image import Image as XLImage


# 색상 팔레트
COLOR_HEADER_BG = "1B3A6B"    # 진한 남색
COLOR_HEADER_FG = "FFFFFF"    # 흰색
COLOR_SECTION_BG = "2E75B6"   # 파란색
COLOR_SECTION_FG = "FFFFFF"
COLOR_ROW_ODD = "EBF3FB"      # 연한 파란색
COLOR_ROW_EVEN = "FFFFFF"
COLOR_PASS = "C6EFCE"         # 연초록
COLOR_FAIL = "FFC7CE"         # 연빨강
COLOR_PASS_FG = "276221"
COLOR_FAIL_FG = "9C0006"
COLOR_BORDER = "B0C4DE"
COLOR_TITLE_BG = "0D2E5C"


def thin_border(color=COLOR_BORDER):
    s = Side(style='thin', color=color)
    return Border(left=s, right=s, top=s, bottom=s)


def medium_border():
    s = Side(style='medium', color='1B3A6B')
    return Border(left=s, right=s, top=s, bottom=s)


def set_cell(ws, row, col, value, bold=False, size=10, fg=None, bg=None,
             align='left', valign='center', wrap=False, border=None, italic=False):
    cell = ws.cell(row=row, column=col, value=value)
    font_kwargs = {'bold': bold, 'size': size, 'italic': italic}
    if fg:
        font_kwargs['color'] = fg
    cell.font = Font(**font_kwargs)

    h_map = {'left': 'left', 'center': 'center', 'right': 'right'}
    cell.alignment = Alignment(
        horizontal=h_map.get(align, 'left'),
        vertical=valign,
        wrap_text=wrap
    )

    if bg:
        cell.fill = PatternFill(fill_type='solid', fgColor=bg)

    cell.border = border if border else thin_border()
    return cell


def merge_set(ws, r1, c1, r2, c2, value='', bold=False, size=10, fg=None,
              bg=None, align='left', valign='center', wrap=False, border=None):
    ws.merge_cells(start_row=r1, start_column=c1, end_row=r2, end_column=c2)
    cell = set_cell(ws, r1, c1, value, bold=bold, size=size, fg=fg, bg=bg,
                    align=align, valign=valign, wrap=wrap, border=border)
    # 병합 범위 전체에 테두리 적용
    b = border if border else thin_border()
    for r in range(r1, r2 + 1):
        for c in range(c1, c2 + 1):
            ws.cell(row=r, column=c).border = b
    return cell


def generate_excel(data: dict, config: dict, output_path: str):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "COA 성적서"

    # 열 너비 설정 (A~L: 12열)
    col_widths = [4, 18, 22, 18, 22, 18, 22, 18, 22, 18, 18, 10]
    for i, w in enumerate(col_widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w

    # 행 높이
    for r in range(1, 80):
        ws.row_dimensions[r].height = 18

    company = config.get('company_name', '')
    company_addr = config.get('company_address', '')
    company_phone = config.get('company_phone', '')
    gen_date = datetime.now().strftime('%Y-%m-%d %H:%M')

    # ── 타이틀 블록 ──────────────────────────────────────────────
    ws.row_dimensions[1].height = 10
    ws.row_dimensions[2].height = 48
    ws.row_dimensions[3].height = 10

    merge_set(ws, 2, 1, 2, 12, "CERTIFICATE OF ANALYSIS  (성 적 서)",
              bold=True, size=20, fg=COLOR_HEADER_FG, bg=COLOR_TITLE_BG,
              align='center', valign='center', border=medium_border())

    # ── 회사 정보 / 발행 정보 ────────────────────────────────────
    ws.row_dimensions[4].height = 22
    ws.row_dimensions[5].height = 20
    ws.row_dimensions[6].height = 20
    ws.row_dimensions[7].height = 10

    set_cell(ws, 4, 1, '발행기관', bold=True, size=9, fg=COLOR_HEADER_FG,
             bg=COLOR_HEADER_BG, align='center')
    merge_set(ws, 4, 2, 4, 5, company, bold=True, size=10,
              bg=COLOR_ROW_ODD, align='left')
    set_cell(ws, 4, 6, '발행일', bold=True, size=9, fg=COLOR_HEADER_FG,
             bg=COLOR_HEADER_BG, align='center')
    merge_set(ws, 4, 7, 4, 9, gen_date, size=9, bg=COLOR_ROW_ODD)
    set_cell(ws, 4, 10, '문서번호', bold=True, size=9, fg=COLOR_HEADER_FG,
             bg=COLOR_HEADER_BG, align='center')
    merge_set(ws, 4, 11, 4, 12, '', size=9, bg=COLOR_ROW_ODD)

    set_cell(ws, 5, 1, '주소', bold=True, size=9, fg=COLOR_HEADER_FG,
             bg=COLOR_HEADER_BG, align='center')
    merge_set(ws, 5, 2, 5, 9, company_addr, size=9, bg=COLOR_ROW_ODD)
    set_cell(ws, 5, 10, '전화번호', bold=True, size=9, fg=COLOR_HEADER_FG,
             bg=COLOR_HEADER_BG, align='center')
    merge_set(ws, 5, 11, 5, 12, company_phone, size=9, bg=COLOR_ROW_ODD)

    # ── 제품 정보 섹션 ───────────────────────────────────────────
    r = 8
    ws.row_dimensions[r].height = 24
    merge_set(ws, r, 1, r, 12, '  ▌ 제품 정보',
              bold=True, size=11, fg=COLOR_SECTION_FG, bg=COLOR_SECTION_BG,
              align='left', valign='center')
    r += 1

    product_fields = [
        ('제품명', 'product_name', '제품코드', 'product_code'),
        ('Lot No.', 'lot_number', '수량/용량', 'quantity'),
        ('제조일자', 'manufacture_date', '유효기간', 'expiry_date'),
        ('공급업체', 'supplier', '원산지', 'origin'),
        ('보관조건', 'storage_condition', '비고', 'remarks'),
    ]

    for label1, key1, label2, key2 in product_fields:
        ws.row_dimensions[r].height = 22
        set_cell(ws, r, 1, label1, bold=True, size=9,
                 fg=COLOR_HEADER_FG, bg=COLOR_HEADER_BG, align='center')
        merge_set(ws, r, 2, r, 5, data.get(key1, ''), size=10,
                  bg=COLOR_ROW_EVEN if r % 2 == 0 else COLOR_ROW_ODD, wrap=True)
        set_cell(ws, r, 6, label2, bold=True, size=9,
                 fg=COLOR_HEADER_FG, bg=COLOR_HEADER_BG, align='center')
        merge_set(ws, r, 7, r, 12, data.get(key2, ''), size=10,
                  bg=COLOR_ROW_EVEN if r % 2 == 0 else COLOR_ROW_ODD, wrap=True)
        r += 1

    # ── 분석 정보 ────────────────────────────────────────────────
    r += 1
    ws.row_dimensions[r].height = 24
    merge_set(ws, r, 1, r, 12, '  ▌ 분석 정보',
              bold=True, size=11, fg=COLOR_SECTION_FG, bg=COLOR_SECTION_BG,
              align='left')
    r += 1

    ws.row_dimensions[r].height = 22
    set_cell(ws, r, 1, '분석자', bold=True, size=9,
             fg=COLOR_HEADER_FG, bg=COLOR_HEADER_BG, align='center')
    merge_set(ws, r, 2, r, 5, data.get('analyst', ''), size=10, bg=COLOR_ROW_ODD)
    set_cell(ws, r, 6, '분석일자', bold=True, size=9,
             fg=COLOR_HEADER_FG, bg=COLOR_HEADER_BG, align='center')
    merge_set(ws, r, 7, r, 12, data.get('analysis_date', ''), size=10, bg=COLOR_ROW_ODD)
    r += 2

    # ── 시험 결과 테이블 ─────────────────────────────────────────
    ws.row_dimensions[r].height = 24
    merge_set(ws, r, 1, r, 12, '  ▌ 시험 결과',
              bold=True, size=11, fg=COLOR_SECTION_FG, bg=COLOR_SECTION_BG,
              align='left')
    r += 1

    # 헤더
    ws.row_dimensions[r].height = 24
    headers = ['No.', '시험항목', '규격/기준', '시험결과', '단위', '판정']
    header_cols = [(1, 1), (2, 4), (5, 7), (8, 9), (10, 11), (12, 12)]
    for (c1, c2), hdr in zip(header_cols, headers):
        merge_set(ws, r, c1, r, c2, hdr,
                  bold=True, size=10, fg=COLOR_HEADER_FG, bg=COLOR_HEADER_BG,
                  align='center', border=medium_border())
    r += 1

    test_items = data.get('test_items', [])
    if not test_items:
        ws.row_dimensions[r].height = 30
        merge_set(ws, r, 1, r, 12,
                  '※ 시험항목 없음 (이미지에서 시험항목을 찾지 못했습니다)',
                  size=9, align='center', bg=COLOR_ROW_ODD)
        r += 1
    else:
        for idx, item in enumerate(test_items, 1):
            ws.row_dimensions[r].height = 22
            bg = COLOR_ROW_ODD if idx % 2 == 1 else COLOR_ROW_EVEN
            pf = (item.get('pass_fail') or '').upper().strip()
            pf_bg = COLOR_PASS if pf == 'PASS' else (COLOR_FAIL if pf == 'FAIL' else bg)
            pf_fg = COLOR_PASS_FG if pf == 'PASS' else (COLOR_FAIL_FG if pf == 'FAIL' else '000000')

            set_cell(ws, r, 1, idx, size=10, bg=bg, align='center')
            merge_set(ws, r, 2, r, 4, item.get('test_name', ''), size=10, bg=bg, wrap=True)
            merge_set(ws, r, 5, r, 7, item.get('specification', ''), size=10, bg=bg, align='center', wrap=True)
            merge_set(ws, r, 8, r, 9, item.get('result', ''), size=10, bg=bg, align='center', wrap=True)
            merge_set(ws, r, 10, r, 11, item.get('unit', ''), size=10, bg=bg, align='center')
            set_cell(ws, r, 12, pf or '-', bold=True, size=10,
                     fg=pf_fg, bg=pf_bg, align='center')
            r += 1

    # ── 종합 판정 ────────────────────────────────────────────────
    r += 1
    ws.row_dimensions[r].height = 28

    # 전체 합격 여부 계산
    all_results = [i.get('pass_fail', '').upper().strip() for i in test_items]
    has_fail = any(x == 'FAIL' for x in all_results)
    has_pass = any(x == 'PASS' for x in all_results)
    if not test_items:
        overall = '미기재'
        ov_bg = 'F0F0F0'
        ov_fg = '666666'
    elif has_fail:
        overall = '불합격 (FAIL)'
        ov_bg = COLOR_FAIL
        ov_fg = COLOR_FAIL_FG
    elif has_pass:
        overall = '합격 (PASS)'
        ov_bg = COLOR_PASS
        ov_fg = COLOR_PASS_FG
    else:
        overall = '판정 미기재'
        ov_bg = 'F0F0F0'
        ov_fg = '666666'

    set_cell(ws, r, 1, '종합 판정', bold=True, size=11,
             fg=COLOR_HEADER_FG, bg=COLOR_HEADER_BG, align='center', border=medium_border())
    merge_set(ws, r, 2, r, 12, overall,
              bold=True, size=14, fg=ov_fg, bg=ov_bg,
              align='center', border=medium_border())
    r += 2

    # ── 서명란 ───────────────────────────────────────────────────
    ws.row_dimensions[r].height = 24
    merge_set(ws, r, 1, r, 12, '  ▌ 확인 및 서명',
              bold=True, size=11, fg=COLOR_SECTION_FG, bg=COLOR_SECTION_BG,
              align='left')
    r += 1

    sig_labels = ['작성자', '검토자', '승인자']
    cols = [(1, 4), (5, 8), (9, 12)]
    for lbl, (c1, c2) in zip(sig_labels, cols):
        ws.row_dimensions[r].height = 22
        merge_set(ws, r, c1, r, c2, lbl, bold=True, size=10,
                  fg=COLOR_HEADER_FG, bg=COLOR_HEADER_BG, align='center')
    r += 1

    # 서명 공간 (3행)
    for _ in range(3):
        ws.row_dimensions[r].height = 24
        for c1, c2 in cols:
            merge_set(ws, r, c1, r, c2, '', bg='FFFFFF')
        r += 1

    # ── 하단 주석 ────────────────────────────────────────────────
    r += 1
    ws.row_dimensions[r].height = 16
    merge_set(ws, r, 1, r, 12,
              f'본 성적서는 {company}에서 {gen_date}에 발행되었습니다.',
              size=8, fg='666666', bg='F8F8F8', align='center', italic=True)

    # 인쇄 설정
    ws.page_setup.paperSize = 9  # A4
    ws.page_setup.orientation = 'portrait'
    ws.page_setup.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.print_area = f'A1:{get_column_letter(12)}{r}'
    ws.page_margins.left = 0.5
    ws.page_margins.right = 0.5
    ws.page_margins.top = 0.75
    ws.page_margins.bottom = 0.75

    # 창 고정 (헤더 행 고정)
    ws.freeze_panes = 'A9'

    wb.save(output_path)
    return output_path
