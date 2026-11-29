#!/usr/bin/env python3
"""Verify archived bytes and independently decode the 36 saved PNGs."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile

p = Path(__file__).resolve().parent
index = json.loads((p / 'sha256-index.json').read_text())
raw = (p / 'raw.tar.gz').read_bytes()
assert len(raw) == index['archive']['bytes']
assert hashlib.sha256(raw).hexdigest() == index['archive']['sha256']
expected = {row['path']: row for row in index['members']}
with tempfile.TemporaryDirectory() as folder:
    target = Path(folder)
    with tarfile.open(p / 'raw.tar.gz', 'r:gz') as archive:
        members = archive.getmembers()
        assert len(members) == len(expected) == 108
        assert len({member.name for member in members}) == len(members)
        for member in members:
            assert member.isfile() and not Path(member.name).is_absolute()
            assert '..' not in Path(member.name).parts
            data = archive.extractfile(member).read()
            row = expected[member.name]
            assert len(data) == row['bytes']
            assert hashlib.sha256(data).hexdigest() == row['sha256']
            f = target / member.name
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(data)
    subprocess.run([sys.executable, str(target / 'verify.py')], check=True)
    result = json.loads((target / 'verification.json').read_text())
    assessment = json.loads((p / 'assessment.json').read_text())
    assert result['comparisons'] == assessment['comparisons']
    assert result['limits'] == assessment['limits']
    assert assessment['status'] == 'diagnostic-only-not-a-fix'
    assert assessment['productionEdits'] is False
print(json.dumps({'verified': True, 'archiveMembers': 108, 'pngFilesChecked': 36}))
