#!/usr/bin/env python3
"""Verify every archived raw member using only the Python standard library."""
from pathlib import Path
import hashlib, json, tarfile
p = Path(__file__).resolve().parent
index = json.loads((p / "sha256-index.json").read_text())
expected = {row["path"]: row for row in index["files"]}
with tarfile.open(p / "raw.tar.gz", "r:gz") as archive:
    members = archive.getmembers()
    assert all(member.isfile() and not member.name.startswith("/") and ".." not in Path(member.name).parts for member in members)
    assert len(members) == len(expected) == len({member.name for member in members})
    for member in members:
        data = archive.extractfile(member).read()
        row = expected[member.name]
        assert len(data) == row["bytes"]
        assert hashlib.sha256(data).hexdigest() == row["sha256"]
print(json.dumps({"verifiedFiles": len(expected), "rawSHA256": hashlib.sha256((p / "raw.tar.gz").read_bytes()).hexdigest(), "status": "verified"}))
