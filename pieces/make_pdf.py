"""조각표 페이지 → A3 PDF.  저장소 폴더에서: python -m http.server 8821  켜고  python -X utf8 pieces/make_pdf.py"""
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True)
    for v in ('1-8', '1-10', '1-12', '18T', '9T'):
        g = b.new_page(viewport={'width': 1520, 'height': 1000}); g.goto(f'http://127.0.0.1:8821/pieces/#{v}'); g.wait_for_selector(f'body[data-ready="{v}"]'); g.wait_for_load_state('networkidle')
        g.pdf(path=str(Path(__file__).parent / f'pdf/pieces-{v}.pdf'), prefer_css_page_size=True, print_background=True); g.close()
    b.close()
