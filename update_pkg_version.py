#!/usr/bin/env python3
import json
from pathlib import Path

pkg = Path('package.json')
p = json.loads(pkg.read_text())
p['version'] = '0.2.2'
pkg.write_text(json.dumps(p, indent=2, ensure_ascii=False) + '\n')
print('updated package.json to', p['version'])
