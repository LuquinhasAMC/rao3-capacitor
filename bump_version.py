#!/usr/bin/env python3
from pathlib import Path
import json

pkg = Path('package.json')
p = json.loads(pkg.read_text())
p['version'] = '0.2.2'
pkg.write_text(json.dumps(p, indent=2, ensure_ascii=False) + '\n')
print('bumped package.json to', p['version'])
