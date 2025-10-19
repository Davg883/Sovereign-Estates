import json, html
from pathlib import Path
from bs4 import BeautifulSoup
html_text = Path('tmp/quarr.html').read_text(encoding='utf-8')
soup = BeautifulSoup(html_text, 'html.parser')
price = html.unescape(soup.select_one('div.price').get_text(strip=True))
title = html.unescape(soup.select_one('h1.listing-title').get_text(strip=True))
hero = html.unescape(soup.select_one('#tab-content-details .the-post h3').get_text(strip=True))
content_div = soup.select_one('#tab-content-details .the-post')
raw_sections = []
if content_div:
    for child in content_div.find_all(['h2','h3','h4','p','ul','ol']):
        text = html.unescape(child.get_text('\n', strip=True))
        if text:
            raw_sections.append(text.strip())
raw_description = '\n\n'.join(raw_sections)
features = []
for label in soup.select('ul.features-list li .label'):
    txt = html.unescape(label.get_text(' ', strip=True))
    if txt and txt not in features:
        features.append(txt)
map_div = soup.select_one('#acf-map')
lat = map_div.get('data-lat') if map_div else None
lng = map_div.get('data-long') if map_div else None
image_urls = []
for a in soup.select('.listing-gallery .gallery-item a'):
    href = (a.get('href') or '').strip()
    if href and href not in image_urls:
        image_urls.append(href)
metadata = {
    'title': title,
    'hero': hero,
    'price': price,
    'features': features,
    'lat': lat,
    'lng': lng,
    'image_urls': image_urls,
    'raw_description': raw_description,
}
Path('tmp/structured_extracted.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding='utf-8')
print('done')
