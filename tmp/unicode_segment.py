# -*- coding: utf-8 -*-
from pathlib import Path
text = Path('constants.ts').read_text(encoding='utf-8')
segment = text[text.find('Voice:'):text.find('Voice:')+150]
for i, ch in enumerate(segment):
    if ord(ch) > 127:
        print(i, ord(ch), repr(ch))
