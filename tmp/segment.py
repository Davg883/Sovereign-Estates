# -*- coding: utf-8 -*-
from pathlib import Path
text = Path('constants.ts').read_text(encoding='utf-8')
segment = text[text.find('SYSTEM_INSTRUCTION'):text.find('SYSTEM_INSTRUCTION')+400]
print(segment)
