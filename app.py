import os
import json
import base64
import re
import uuid
from datetime import datetime
from pathlib import Path
from flask import Flask, request, jsonify, render_template, send_from_directory
import anthropic

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 20 * 1024 * 1024  # 20MB

BASE_DIR = Path(__file__).parent
UPLOAD_DIR = BASE_DIR / "uploads"
CONFIG_FILE = BASE_DIR / "config.json"

UPLOAD_DIR.mkdir(exist_ok=True)

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'tiff'}


def load_config():
    default = {
        "save_path": str(BASE_DIR / "output"),
        "company_name": "귀사명을 입력하세요",
        "company_address": "",
        "company_phone": "",
        "api_key": ""
    }
    if CONFIG_FILE.exists():
        with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
            saved = json.load(f)
        default.update(saved)
    return default


def save_config(data):
    with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def encode_image(path):
    with open(path, 'rb') as f:
        data = f.read()
    ext = Path(path).suffix.lower().lstrip('.')
    mime_map = {'jpg': 'image/jpeg', 'jpeg': 'image/jpeg',
                'png': 'image/png', 'gif': 'image/gif',
                'webp': 'image/webp', 'bmp': 'image/png',
                'tiff': 'image/png'}
    mime = mime_map.get(ext, 'image/png')
    return base64.standard_b64encode(data).decode('utf-8'), mime


def extract_coa_from_images(image_paths, api_key):
    client = anthropic.Anthropic(api_key=api_key)

    content = []

    for path in image_paths:
        b64, mime = encode_image(path)
        content.append({
            "type": "image",
            "source": {"type": "base64", "media_type": mime, "data": b64}
        })

    content.append({
        "type": "text",
        "text": """이 이미지들은 COA(성적서/Certificate of Analysis) 관련 문서, 라벨, 데이터 시트입니다.
이미지에서 다음 정보를 최대한 추출하여 정확히 JSON 형식으로 반환해주세요.

반환 형식 (JSON만 반환, 다른 텍스트 없이):
{
  "product_name": "제품명",
  "product_code": "제품코드/품번",
  "lot_number": "로트번호/배치번호",
  "manufacture_date": "제조일자 (YYYY-MM-DD 또는 원본 형식)",
  "expiry_date": "유효기간 (YYYY-MM-DD 또는 원본 형식)",
  "quantity": "수량/용량",
  "supplier": "공급업체/제조사",
  "origin": "원산지",
  "storage_condition": "보관조건",
  "analyst": "분석자/담당자",
  "analysis_date": "분석일자",
  "test_items": [
    {
      "test_name": "시험항목명",
      "specification": "규격/기준값",
      "result": "시험결과",
      "unit": "단위",
      "pass_fail": "PASS 또는 FAIL"
    }
  ],
  "remarks": "비고/특이사항",
  "raw_text": "이미지에서 읽은 전체 텍스트"
}

이미지에서 찾을 수 없는 필드는 빈 문자열("")로 두세요.
시험항목이 없으면 test_items를 빈 배열([])로 두세요.
JSON 외 다른 텍스트는 절대 포함하지 마세요."""
    })

    response = client.messages.create(
        model="claude-opus-4-7",
        max_tokens=4096,
        messages=[{"role": "user", "content": content}]
    )

    text = response.content[0].text.strip()
    # JSON 블록 추출
    match = re.search(r'\{[\s\S]*\}', text)
    if match:
        text = match.group(0)

    return json.loads(text)


@app.route('/')
def index():
    config = load_config()
    return render_template('index.html', config=config)


@app.route('/api/config', methods=['GET'])
def get_config():
    return jsonify(load_config())


@app.route('/api/config', methods=['POST'])
def update_config():
    data = request.json
    config = load_config()
    config.update(data)
    save_config(config)
    # 저장 폴더 생성
    Path(config['save_path']).mkdir(parents=True, exist_ok=True)
    return jsonify({'success': True, 'config': config})


@app.route('/api/upload', methods=['POST'])
def upload_images():
    config = load_config()
    if not config.get('api_key'):
        return jsonify({'error': 'API 키를 먼저 설정해주세요. 설정 버튼을 클릭하세요.'}), 400

    files = request.files.getlist('images')
    if not files or all(f.filename == '' for f in files):
        return jsonify({'error': '이미지를 선택해주세요.'}), 400

    saved_paths = []
    session_id = uuid.uuid4().hex[:8]

    for f in files:
        if f and allowed_file(f.filename):
            ext = f.filename.rsplit('.', 1)[1].lower()
            fname = f"{session_id}_{uuid.uuid4().hex[:6]}.{ext}"
            fpath = UPLOAD_DIR / fname
            f.save(str(fpath))
            saved_paths.append(str(fpath))

    if not saved_paths:
        return jsonify({'error': '지원하지 않는 파일 형식입니다. PNG, JPG, GIF, BMP, WEBP 가능'}), 400

    try:
        extracted = extract_coa_from_images(saved_paths, config['api_key'])
        extracted['_session_id'] = session_id
        extracted['_image_count'] = len(saved_paths)
    except json.JSONDecodeError as e:
        return jsonify({'error': f'AI 응답 파싱 오류: {str(e)}'}), 500
    except Exception as e:
        return jsonify({'error': f'이미지 분석 오류: {str(e)}'}), 500
    finally:
        # 임시 파일 정리
        for p in saved_paths:
            try:
                os.remove(p)
            except Exception:
                pass

    return jsonify({'success': True, 'data': extracted})


@app.route('/api/generate', methods=['POST'])
def generate_coa():
    from coa_generator import generate_excel

    config = load_config()
    coa_data = request.json

    if not coa_data:
        return jsonify({'error': '데이터가 없습니다.'}), 400

    save_path = Path(config['save_path'])
    save_path.mkdir(parents=True, exist_ok=True)

    # 파일명 생성
    product = re.sub(r'[\\/*?:"<>|]', '_', coa_data.get('product_name', 'COA') or 'COA')
    lot = re.sub(r'[\\/*?:"<>|]', '_', coa_data.get('lot_number', '') or '')
    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    filename = f"COA_{product}"
    if lot:
        filename += f"_LOT{lot}"
    filename += f"_{timestamp}.xlsx"

    filepath = save_path / filename

    try:
        generate_excel(coa_data, config, str(filepath))
    except Exception as e:
        return jsonify({'error': f'Excel 생성 오류: {str(e)}'}), 500

    return jsonify({
        'success': True,
        'filename': filename,
        'filepath': str(filepath)
    })


@app.route('/api/open-folder', methods=['POST'])
def open_folder():
    config = load_config()
    folder = config.get('save_path', '')
    if folder and Path(folder).exists():
        os.startfile(folder)
        return jsonify({'success': True})
    return jsonify({'error': '폴더를 찾을 수 없습니다.'}), 404


if __name__ == '__main__':
    config = load_config()
    Path(config['save_path']).mkdir(parents=True, exist_ok=True)
    print("=" * 50)
    print("  COA 자동 작성 시스템 시작")
    print("  브라우저에서 http://localhost:5000 접속")
    print("=" * 50)
    app.run(debug=False, host='127.0.0.1', port=5000)
