# -*- coding: utf-8 -*-
from pathlib import Path
path = Path('constants.ts')
text = path.read_text(encoding='utf-8')
text = text.replace('precise�?"engineer', 'precise—engineer')
text = text.replace('precise�?"', 'precise—')
text = text.replace('Archivist�?"', 'Archivist—')
text = text.replace('Archivist�?"here', 'Archivist—here')
text = text.replace('Archivist�?"', 'Archivist—')
path.write_text(text, encoding='utf-8')
