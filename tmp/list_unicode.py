# -*- coding: utf-8 -*-
from pathlib import Path
text = Path('constants.ts').read_text(encoding='utf-8')
for idx, ch in enumerate(text):
    if ord(ch) > 127:
        print(idx, ord(ch), repr(ch))
