# -*- coding: utf-8 -*-
from pathlib import Path
text = Path('constants.ts').read_text(encoding='utf-8')
start = text.find('SYSTEM_INSTRUCTION')
segment = text[start:start+400]
print(segment)
print('--- Non ASCII ---')
for i, ch in enumerate(segment):
    if ord(ch) > 127:
        print(i, ord(ch), repr(ch))
