import html
from pathlib import Path
from bs4 import BeautifulSoup
html_text = Path('tmp/quarr.html').read_text(encoding='utf-8')
soup = BeautifulSoup(html_text, 'html.parser')
content_div = soup.select_one('#tab-content-details .the-post')
parts = []
if content_div:
    for child in content_div.find_all(['h2','h3','h4','p','ul','ol']):
        text = html.unescape(child.get_text('\n', strip=True))
        if text:
            parts.append(text.strip())
raw = '\n\n'.join(parts)
Path('tmp/raw_description.txt').write_text(raw, encoding='utf-8')
print('chars', len(raw))
