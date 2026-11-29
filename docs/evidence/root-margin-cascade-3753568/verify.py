#!/usr/bin/env python3
"""Verify inert evidence only; never execute an archived script or fetch URLs."""
import argparse
import base64
import binascii
import collections
import gzip
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import re
import struct
import tarfile
import tempfile
import zlib


def sha(data):
    return hashlib.sha256(data).hexdigest()


def png(data, pixels=False):
    assert data[:8] == b"\x89PNG\r\n\x1a\n", "PNG signature"
    pos, compressed, header, ended = 8, bytearray(), None, False
    while pos < len(data):
        size = int.from_bytes(data[pos:pos + 4], "big")
        kind = data[pos + 4:pos + 8]
        payload = data[pos + 8:pos + 8 + size]
        crc = data[pos + 8 + size:pos + 12 + size]
        assert len(payload) == size and len(crc) == 4
        assert binascii.crc32(kind + payload) & 0xffffffff == int.from_bytes(crc, "big")
        if kind == b"IHDR":
            header = struct.unpack(">IIBBBBB", payload)
        if kind == b"IDAT":
            compressed.extend(payload)
        pos += size + 12
        if kind == b"IEND":
            ended = True
            break
    assert ended and pos == len(data) and header
    width, height, depth, color, compression, filtering, interlace = header
    assert depth == 8 and color in (2, 6) and not (compression or filtering or interlace)
    assert 0 < width * height <= 64_000_000
    bpp = 3 if color == 2 else 4
    stride = width * bpp
    limit = (stride + 1) * height
    stream = zlib.decompressobj()
    raw = stream.decompress(bytes(compressed), limit + 1)
    assert len(raw) == limit and stream.eof and not stream.unused_data
    if not pixels:
        return width, height
    prior, result, at = bytearray(stride), bytearray(), 0
    for _ in range(height):
        flag = raw[at]
        row = bytearray(raw[at + 1:at + 1 + stride])
        assert flag in range(5)
        at += stride + 1
        for x in range(stride):
            a = row[x - bpp] if x >= bpp else 0
            b = prior[x]
            c = prior[x - bpp] if x >= bpp else 0
            if flag == 1:
                value = a
            elif flag == 2:
                value = b
            elif flag == 3:
                value = (a + b) // 2
            elif flag == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                value = a if pa <= pb and pa <= pc else b if pb <= pc else c
            else:
                value = 0
            row[x] = (row[x] + value) & 255
        if bpp == 4:
            result.extend(row)
        else:
            for x in range(0, stride, 3):
                result.extend(row[x:x + 3])
                result.append(255)
        prior = row
    return width, height, bytes(result)


def white(rgba):
    result = bytearray(len(rgba))
    for i in range(0, len(rgba), 4):
        a = rgba[i + 3]
        for channel in range(3):
            result[i + channel] = (rgba[i + channel] * a + 255 * (255 - a) + 127) // 255
        result[i + 3] = 255
    return result


def different(a, b):
    assert len(a) == len(b)
    return sum(x != y for x, y in zip(a, b))


def case_name(record):
    return re.sub(r"-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$", "", record["kind"])


def alpha_count(width, height, actual, kind, cascade, prior=False):
    margin16 = {"loser-winner", "equal-loser-winner", "new-rule16", "inline16",
                "style-text16", "normal-loser-winner", "selected-margin",
                "selected-no-margin", "initially-unmatched"}
    count = 0
    for y in range(height):
        for x in range(width):
            if cascade:
                margin = 24 if prior or kind == "inline24" else 16 if kind in margin16 else 0
                transparent = x < margin or y < margin
            elif kind.endswith("-zero") or kind == "transform-scale(2)":
                transparent = False
            elif kind == "transform-scale(0.5)":
                transparent = x < 40 or x >= 120 or y < 20 or y >= 60
            elif kind == "transform-translateX(8px)":
                transparent = x < 8
            elif kind == "border-dimensions":
                transparent = x < 24 or y < 16
            elif kind == "clone-physical-important":
                transparent = x < 16
            elif kind.startswith("child-"):
                transparent = y < 16
            else:
                transparent = x < 16 or y < 16
            count += actual[4 * (y * width + x) + 3] != (0 if transparent else 255)
    return count


def paired_pixels(root):
    phases = {}
    for path in sorted(root.rglob("*.json")):
        record = json.loads(path.read_text())
        if not isinstance(record, dict) or record.get("engine") not in ("root-layout", "root-cascade"):
            continue
        native_path = path.with_name(path.stem + "-native.png")
        actual_path = path.with_name(path.stem + "-capture.png")
        if path.relative_to(root).parts[0] == "named-form-phase-originals":
            # These three are explicitly JSON-only source-HTML diagnostics.
            assert not native_path.exists() and not actual_path.exists()
            continue
        assert native_path.is_file() and actual_path.is_file()
        w, h, native = png(native_path.read_bytes(), True)
        aw, ah, actual = png(actual_path.read_bytes(), True)
        assert (w, h) == (aw, ah)
        metric = record.get("differentChannels", record.get("nativeDifferentChannels"))
        assert metric == different(native, white(actual)), (str(path), "white RGB")
        kind = case_name(record)
        cascade = record["engine"] == "root-cascade"
        alpha = alpha_count(w, h, actual, kind, cascade)
        assert alpha == record["alphaDifferentPixels"], (str(path), "raw alpha", alpha)
        phase = path.relative_to(root).parts[0]
        counts = phases.setdefault(phase, collections.Counter())
        counts["pairs"] += 1
        counts["cascade" if cascade else "intent"] += 1
        counts["rgbZero" if not metric else "rgbNonzero"] += 1
        counts["alphaZero" if not alpha else "alphaNonzero"] += 1
        if record.get("unsupported"):
            assert not record["hasPrivateMath"]
            assert metric > 0 and alpha > 0
            assert alpha_count(w, h, actual, kind, True, True) == record["priorAlphaDifferentPixels"] == 0
            translated = bytearray([255]) * len(native)
            for y in range(24, h):
                for x in range(24, w):
                    i, j = 4 * (y * w + x), 4 * ((y - 24) * w + x - 24)
                    translated[i:i + 4] = native[j:j + 4]
            assert different(translated, white(actual)) == record["priorDifferentChannels"] == 0
            counts["unknownPriorOnly"] += 1
    return {name: dict(value) for name, value in phases.items()}


def report(root, name, expected):
    value = json.loads((root / name).read_text())
    actual = collections.Counter(a["status"] for s in value["testResults"] for a in s["assertionResults"])
    assert [actual["passed"], actual["failed"], actual["skipped"]] == expected, (name, actual)
    assert value["numTotalTests"] == sum(expected)
    assert [value["numPassedTests"], value["numFailedTests"], value["numPendingTests"]] == expected
    return actual


def package(root, name, count):
    value = json.loads((root / name).read_text())
    results, attachments = [], []
    def visit(suite):
        for spec in suite.get("specs", []):
            for test in spec["tests"]:
                assert test["expectedStatus"] == "passed" and len(test["results"]) == 1
                result = test["results"][0]
                assert result["status"] == "passed"
                results.append(result)
                attachments.extend(result.get("attachments", []))
        for child in suite.get("suites", []):
            visit(child)
    for suite in value["suites"]:
        visit(suite)
    assert len(results) == value["stats"]["expected"] == count
    assert not any(value["stats"][k] for k in ("unexpected", "skipped", "flaky"))
    natives = 0
    for attachment in attachments:
        assert "body" in attachment and "path" not in attachment
        data = base64.b64decode(attachment["body"], validate=True)
        if attachment["contentType"] == "image/png":
            png(data)
            natives += 1
        elif attachment["name"] == "root-margin-result.json":
            record = json.loads(data)
            assert record["result"]["sourceUnchanged"]
            assert record["result"]["differentChannels"] == 0
            if "alphaDifferentPixels" in record["result"]:
                assert record["result"]["alphaDifferentPixels"] == 0
            assert not any("/src/" in url for url in record["requests"])
    return {"passed": count, "embeddedNativePNGs": natives}


def semantic_checks(root):
    stages = {"before-results.json": [63, 78, 0], "after-initial-results.json": [140, 1, 0],
              "expanded-before-no-auto-screenshot-results.json": [84, 111, 0],
              "expanded-after-results.json": [191, 4, 0],
              "named-form-phase-results.json": [0, 3, 192],
              "expanded-after-caret-fixed-results.json": [194, 1, 0],
              "root-and-lifetime-results.json": [206, 3, 1],
              "final-source-results.json": [1435, 1, 4],
              "final-coverage-results.json": [1554, 1, 4]}
    for name, counts in stages.items():
        report(root, name, counts)
    assert not (root / "expanded-before-results.json").exists()
    incomplete = json.loads((root / "expanded-before-incomplete-receipt.json").read_text())
    assert incomplete
    pr = json.loads((root / "pr659-readback.json").read_text())
    assert pr["draft"] and pr["head_sha"] == "3753568ad2a7b8fba9e90f00bf13c1f2ba30962b"
    assert pr["base_sha"] == "ea167089b69932f00c78c9a9d7cded5309846d6c"
    assert pr["base"] == "codex/fragmented-block-size" and pr["changed_files"] == 10
    commit = json.loads((root / "commit-receipt.json").read_text())
    assert commit["head"] == pr["head_sha"] and commit["parent"] == pr["base_sha"]
    assert commit["tree"] == commit["preHookTree"] == "151cec78b07d5ed79d3a4b60d6166f36c4049f4e"
    assert commit["treeSame"] and all(not v for v in commit["changes"].values())
    hook = (root / "commit-with-hooks.log").read_bytes()
    assert all(value in hook for value in (b"Running tasks for staged files", b"eslint --fix", b"prettier --write"))
    snapshots = list((root / "named-form-phase-originals").glob("*.json"))
    assert len(snapshots) == 3
    for path in snapshots:
        record = json.loads(path.read_text())
        phases = record["sourcePhases"]
        assert phases["beforeNativeHTML"] != phases["afterNativeHTML"]
        assert phases["beforeCaptureHTML"] == phases["afterCaptureHTML"]
        assert phases["afterNativeHTML"].replace(' style=""', '') == phases["beforeNativeHTML"]
    return {"reportStages": len(stages), "historicalPackage": package(root, "package-results.json", 228),
            "finalPackage": package(root, "final-package-results.json", 36), "pngPairs": paired_pixels(root)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--temp-root")
    args = parser.parse_args()
    folder = Path(__file__).resolve().parent
    index_bytes = (folder / "index.json").read_bytes()
    index = json.loads(index_bytes)
    summary = json.loads((folder / "summary.json").read_text())
    archive = (folder / "raw.tar.gz").read_bytes()
    assert sha(index_bytes) == summary["indexSHA256"]
    assert sha(Path(__file__).read_bytes()) == index["verifierSHA256"]
    assert sha(archive) == index["archive"]["sha256"] and len(archive) == index["archive"]["size"]
    assert archive[4:8] == b"\0\0\0\0" and not archive[3] & 8
    tar_bytes = gzip.decompress(archive)
    assert sha(tar_bytes) == index["archive"]["tarSHA256"]
    entries = {entry["path"]: entry for entry in index["files"]}
    assert len(entries) == len(index["files"]) == 990
    assert index["originalFileCount"] == 989
    assert sum(entry["size"] for entry in entries.values()) == index["totalBytes"]
    with tempfile.TemporaryDirectory(prefix="root-margin-659-verify-", dir=args.temp_root) as temporary:
        root = Path(temporary)
        with tarfile.open(fileobj=io.BytesIO(tar_bytes), mode="r:") as tar:
            members = tar.getmembers()
            assert [m.name for m in members] == sorted(entries)
            for member in members:
                path = PurePosixPath(member.name)
                assert not path.is_absolute() and all(p not in ("", ".", "..") for p in path.parts)
                assert "\\" not in member.name and ":" not in path.parts[0]
                assert member.isfile() and member.uid == member.gid == member.mtime == 0
                assert member.mode == 0o644 and not member.uname and not member.gname
                data = tar.extractfile(member).read()
                expected = entries[member.name]
                assert member.size == len(data) == expected["size"] and sha(data) == expected["sha256"]
                target = root.joinpath(*path.parts)
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
        png_files = list(root.rglob("*.png"))
        for path in png_files:
            png(path.read_bytes())
        checks = semantic_checks(root)
        assert checks == summary["independentChecks"]
        print(json.dumps({"verifiedMembers": len(entries), "originals": 989,
                          "bytes": index["totalBytes"], "filePNGs": len(png_files),
                          "checks": checks, "archiveSHA256": sha(archive)}, sort_keys=True))


if __name__ == "__main__":
    main()
