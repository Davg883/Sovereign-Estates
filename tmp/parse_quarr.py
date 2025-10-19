import json
import html
from pathlib import Path
from bs4 import BeautifulSoup
html_text = Path('tmp/quarr.html').read_text(encoding='utf-8')
soup = BeautifulSoup(html_text, 'html.parser')

def clean_text(value):
    if value is None:
        return None
    value = html.unescape(value)
    return ' '.join(value.split())

h1 = soup.select_one('h1.listing-title')
price_el = soup.select_one('div.price')
hero_heading = soup.select_one('#tab-content-details .the-post h3')
price = clean_text(price_el.get_text()) if price_el else None
title = clean_text(h1.get_text()) if h1 else None
hero = clean_text(hero_heading.get_text()) if hero_heading else None

content_div = soup.select_one('#tab-content-details .the-post')
raw_sections = []
if content_div:
    for child in content_div.find_all(['h2','h3','h4','p','ul','ol']):
        text = html.unescape(child.get_text('\n', strip=True))
        if text:
            raw_sections.append(text.strip())
raw_description = '\n\n'.join(raw_sections)

key_features = []
if content_div:
    for ul in content_div.find_all('ul'):
        for li in ul.find_all('li'):
            text = clean_text(li.get_text(' ', strip=True))
            if text and text not in key_features:
                key_features.append(text)
for label in soup.select('ul.features-list li .label'):
    text = clean_text(label.get_text(' ', strip=True))
    if text and text not in key_features:
        key_features.append(text)

image_urls = []
for a in soup.select('.listing-gallery .gallery-item a'):
    href = a.get('href')
    if href:
        href = href.strip()
        if href and href not in image_urls:
            image_urls.append(href)
for img in soup.select('.listing-gallery img'):
    src = img.get('src')
    if src:
        src = src.strip()
        if src and src not in image_urls:
            image_urls.append(src)

map_div = soup.select_one('#acf-map')
lat = map_div.get('data-lat') if map_div else None
lng = map_div.get('data-long') if map_div else None

meta_desc = soup.select_one('meta[name="description"]')
meta_title = soup.select_one('meta[property="og:title"]')
category = soup.select_one('.listing-quote p')
category_text = clean_text(category.get_text()) if category else None
meta_desc_text = meta_desc.get('content').strip() if meta_desc else None
meta_title_text = meta_title.get('content').strip() if meta_title else None

output = {
    'title': title,
    'hero_heading': hero,
    'price': price,
    'raw_description': raw_description,
    'key_features': key_features,
    'image_urls': image_urls,
    'lat': lat,
    'lng': lng,
    'meta_description': meta_desc_text,
    'meta_title': meta_title_text,
    'tagline': category_text,
}
print(json.dumps(output, ensure_ascii=False, indent=2))
