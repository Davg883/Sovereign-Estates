# -*- coding: utf-8 -*-
from pathlib import Path
path = Path('constants.ts')
text = path.read_text(encoding='utf-8')
text = text.replace('�?', '—')
path.write_text(text, encoding='utf-8')
