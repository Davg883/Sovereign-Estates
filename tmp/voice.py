# -*- coding: utf-8 -*-
from pathlib import Path
text = Path('constants.ts').read_text(encoding='utf-8')
segment = text[text.find('Voice:'):text.find('Voice:')+150]
print(segment)
