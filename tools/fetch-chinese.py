"""Downloads what tools/build-snacks.mjs needs into .cache/chinese/.

1. rows.ndjson: every product in Open Food Facts whose barcode was given out in
   mainland China (690 to 699), Hong Kong (489), Macau (958) or Taiwan (471).
2. ocr-*.ndjson: the machine-read text of their pack photos, from the public
   archive openfoodfacts-images on AWS.

Needs Python with pyarrow and requests. Takes about ten minutes.
Data: Open Food Facts, Open Database Licence.
"""
import gzip
import io
import json
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pyarrow.compute as pc
import pyarrow.parquet as pq
import requests

TABLE = 'https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/food.parquet'
PHOTOS = 'https://openfoodfacts-images.s3.eu-west-3.amazonaws.com/'
CODES = r'^(69[0-9]|489|471|958)[0-9]{10}$'
COLUMNS = ['code', 'lang', 'product_name', 'brands', 'ingredients_text', 'categories_tags', 'labels_tags', 'countries_tags', 'nutriments']
TARGET = Path(__file__).parent.parent / '.cache/chinese'
local, lock = threading.local(), threading.Lock()


def session():
    if not hasattr(local, 'session'):
        local.session = requests.Session()
    return local.session


def again(work, tries=5):
    for attempt in range(tries):
        try:
            return work()
        except Exception:
            if attempt == tries - 1:
                raise
            time.sleep(1 + attempt * 2)


class Remote(io.RawIOBase):
    """A file on the web, read in pieces."""

    def __init__(self, url, size=None):
        head = None if size else requests.head(url, allow_redirects=True, timeout=30)
        self.url, self.size, self.at = head.url if head else url, size or int(head.headers['Content-Length']), 0

    seekable = readable = lambda self: True
    tell = lambda self: self.at

    def seek(self, offset, whence=0):
        self.at = [offset, self.at + offset, self.size + offset][whence]
        return self.at

    def read(self, count=-1):
        count = self.size - self.at if count < 0 else count
        if not count:
            return b''
        reply = session().get(self.url, headers={'Range': f'bytes={self.at}-{self.at + count - 1}'}, timeout=120)
        reply.raise_for_status()
        self.at += len(reply.content)
        return reply.content


def rows():
    first = Remote(TABLE)
    meta = pq.ParquetFile(first).metadata

    def table(group, columns):
        if not hasattr(local, 'file'):
            local.file = pq.ParquetFile(Remote(first.url, first.size), metadata=meta, pre_buffer=False)
        found = again(lambda: local.file.read_row_group(group, columns=columns))
        return found.filter(pc.match_substring_regex(found.column('code'), CODES))

    texts = lambda list_: {item['lang']: item['text'] for item in list_ or [] if item and item.get('text')}

    def one(group):
        if not len(table(group, ['code'])):
            return []
        out = []
        for row in table(group, COLUMNS).to_pylist():
            alcohol = next((n.get('value') if n.get('value') is not None else n.get('100g') for n in row['nutriments'] or [] if n and n.get('name') == 'alcohol'), None)
            out.append({'code': row['code'], 'lang': row['lang'], 'names': texts(row['product_name']), 'brands': row['brands'] or '', 'text': texts(row['ingredients_text']),
                        'cats': row['categories_tags'] or [], 'labels': row['labels_tags'] or [], 'countries': row['countries_tags'] or [], 'alcohol': alcohol})
        return out

    with ThreadPoolExecutor(32) as pool:
        return [row for part in pool.map(one, range(meta.num_row_groups)) for row in part]


def lines(text):
    """Words into printed lines: [text, [four corners]]."""
    out = []
    corner = lambda point: [point.get('x', 0), point.get('y', 0)]
    for page in text.get('pages', []):
        for paragraph in (p for block in page.get('blocks', []) for p in block.get('paragraphs', [])):
            boxes, words = [], ''

            def end():
                nonlocal boxes, words
                if words.strip() and boxes:
                    out.append([words.strip(), [corner(boxes[0][0]), corner(boxes[-1][1]), corner(boxes[-1][2]), corner(boxes[0][3])]])
                boxes, words = [], ''

            for word in paragraph.get('words', []):
                box = word.get('boundingBox', {}).get('vertices', [])
                if len(box) == 4:
                    boxes.append(box)
                for symbol in word.get('symbols', []):
                    words += symbol.get('text', '')
                    stop = symbol.get('property', {}).get('detectedBreak', {}).get('type', '')
                    if stop in ('SPACE', 'SURE_SPACE'):
                        words += ' '
                    elif stop:
                        end()
            end()
        return {'w': page.get('width'), 'h': page.get('height'), 'l': out}
    return None


def photos(code):
    folder = f'data/{code[:3]}/{code[3:6]}/{code[6:9]}/{code[9:]}/'
    listing = again(lambda: session().get(f'{PHOTOS}?list-type=2&prefix={folder}&max-keys=200', timeout=20)).text
    pages = []
    for key, number in sorted(re.findall(r'<Key>([^<]+/(\d+)\.json(?:\.gz)?)</Key>', listing), key=lambda item: int(item[1]))[:12]:
        raw = again(lambda: session().get(PHOTOS + key, timeout=20)).content
        try:
            read = json.loads(gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw)
            page = lines((read.get('responses') or [{}])[0].get('fullTextAnnotation') or {})
        except (ValueError, OSError):
            continue
        if page:
            pages.append({**page, 'n': int(number)})
    return {'code': code, 'pages': pages}


if __name__ == '__main__':
    TARGET.mkdir(parents=True, exist_ok=True)
    found = rows()
    (TARGET / 'rows.ndjson').write_text('\n'.join(json.dumps(row, ensure_ascii=False) for row in found) + '\n')
    print(len(found), 'products')
    with ThreadPoolExecutor(96) as pool, open(TARGET / 'ocr-0.ndjson', 'w') as out:
        for pack in pool.map(photos, sorted({row['code'] for row in found})):
            if pack['pages']:
                out.write(json.dumps(pack, ensure_ascii=False) + '\n')
