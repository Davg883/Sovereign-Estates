# -*- coding: utf-8 -*-
from pathlib import Path
text = Path('constants.ts').read_text(encoding='utf-8')
start = text.find('export const SYSTEM_INSTRUCTION')
print(text[start:start+600])
