"""Branch-only, reversible probe for the pinned Playwright Firefox on Linux.

No application objects are unwrapped: the method receives an existing WeakRef.
All inspection happens after the test cached its original failed primary result.
"""
from pathlib import Path
from zipfile import ZipFile
import argparse
import copy
import hashlib
import json
import os
import platform
import shutil
import subprocess

from firefox_gc_reference_sources import (
    REFERENCE_METHOD,
    REFERENCE_PARENT_METHOD,
    REFERENCE_SOURCE_DIGESTS,
    instrument_reference,
)


def sha(data):
    return hashlib.sha256(data).hexdigest()


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("action", choices=["install", "restore"])
parser.add_argument("--output", default=".vitest/attachments/gc-reference-probe")
parser.add_argument("--postfailure-only", action="store_true")
args = parser.parse_args()
output = Path(args.output)
output.mkdir(parents=True, exist_ok=True)
executable = Path(subprocess.check_output([
    "node", "-e", "process.stdout.write(require('playwright').firefox.executablePath())"
], text=True))
omni = executable.parent / "omni.ja"
state = executable.parent / ".codex-gc-reference"
backup = state / "original-omni.ja"
manifest_path = state / "manifest.json"
expected_omni = "f975f204199e40fcb5a7545b44b90ca4e365c1344825c0a2248d1556b35951a3"

if args.action == "restore":
    if not manifest_path.exists():
        # An install/preflight failure must not hide the original CI failure.
        receipt = {"status": "not installed", "restored": False}
    else:
        manifest = json.loads(manifest_path.read_text())
        assert sha(backup.read_bytes()) == expected_omni, "Original backup changed"
        current = sha(omni.read_bytes())
        assert current in [expected_omni, manifest["patchedSHA256"]], "Unknown browser bytes; refuse overwrite"
        temporary = state / "restore-omni.ja"
        shutil.copyfile(backup, temporary)
        os.replace(temporary, omni)
        receipt = {"status": "restored", "restored": True, "sha256": sha(omni.read_bytes())}
    (output / "restore.json").write_text(json.dumps(receipt, indent=2) + "\n")
    print(json.dumps(receipt))
    raise SystemExit(0)

assert platform.system() == "Linux", "This probe is pinned to Linux Firefox"
assert sha(omni.read_bytes()) == expected_omni, "Unexpected or already patched Firefox"
state.mkdir(exist_ok=True)
shutil.copyfile(omni, backup)
with ZipFile(backup) as original:
    original_bytes = {entry.filename: original.read(entry) for entry in original.infolist()}
    replacements = instrument_reference(original, postfailure_only=args.postfailure_only)
    patched = state / "patched-omni.ja"
    with ZipFile(patched, "w") as target:
        for entry in original.infolist():
            # ZipFile mutates ZipInfo.header_offset while writing. Keep the
            # source directory and its reads independent of the output archive.
            target.writestr(copy.copy(entry), replacements.get(entry.filename, original_bytes[entry.filename]))
    with ZipFile(patched) as target:
        assert target.testzip() is None
        for entry, data in original_bytes.items():
            assert target.read(entry) == replacements.get(entry, data)
    manifest = {
        "diagnosticVersion": 10,
        "postfailureOnly": args.postfailure_only,
        "postSnapshotGCAndCCRequested": False,
        "originalSHA256": expected_omni,
        "patchedSHA256": sha(patched.read_bytes()),
        "methodSHA256": sha(REFERENCE_METHOD.read_bytes()),
        "parentMethodSHA256": sha(REFERENCE_PARENT_METHOD.read_bytes()),
        "installerSHA256": sha(Path(__file__).read_bytes()),
        "originalSourceSHA256": REFERENCE_SOURCE_DIGESTS,
        "patchedSourceSHA256": {entry: sha(data) for entry, data in replacements.items()},
        "executable": str(executable), "platform": platform.platform(),
        "guard": "Official paired notifyDevToolsOpened/Closed; no security guard removed",
        "observation": "Existing WeakRef only, after cached failure; original three requests/assertions unchanged",
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
    (output / "install.json").write_text(json.dumps(manifest, indent=2) + "\n")
    for entry, data in replacements.items():
        (output / ("patched-" + Path(entry).name)).write_bytes(data)
    os.replace(patched, omni)
print(json.dumps({"status": "installed", "sha256": manifest["patchedSHA256"]}))
