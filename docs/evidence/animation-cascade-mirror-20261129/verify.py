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


def sealed_inputs(root):
    expected = {"mirror": (232, "802b2ca01a2d12b19f022ed6602463096d3974175542ed76dd7fffcb8e20ad09"),
                "identity": (3, "c0a54a9d9f600cc921f6bb6b524160b43e0e3d9c5af874778c57a34847db1ce8")}
    for folder, (count, digest) in expected.items():
        path = root / folder / "sha256-index.json"
        assert sha(path.read_bytes()) == digest
        value = json.loads(path.read_text())
        assert len(value["payloadFiles"]) == count
        for item in value["payloadFiles"]:
            data = (root / folder / item["path"]).read_bytes()
            assert len(data) == item["bytes"] and sha(data) == item["sha256"]


def mechanism(root):
    # Adapted from the author's sealed stdlib verify.py. Its code is not run.
    from xml.etree import ElementTree as ET
    first = json.loads((root / "results.json").read_text())
    second = json.loads((root / "supplemental-important-delay/results.json").read_text())
    assert len(first["cases"]) == 42 and len(second["cases"]) == 3
    assert first["helperSHA256"] == second["helperSHA256"] == sha((root / "page-helper.js").read_bytes())
    assert first["setupSHA256"] == second["setupSHA256"] == sha((root / "setup-original.js").read_bytes())
    assert first["bundleSHA256"] == second["bundleSHA256"] == "9c090fc25401c32b55c80dce3acaa71c6a8e0dc538046b4abad67c584dccee1a"
    missing = [row for row in first["cases"] if not row.get("completed")]
    assert len(missing) == 3 and all(row["mode"] == "source-important-callback-delay" and not row["outputs"] for row in missing)
    assert all(row["completed"] for row in second["cases"])
    checked, outputs = [], 0
    for folder, report in [(root, first), (root / "supplemental-important-delay", second)]:
        for row in report["cases"]:
            assert row["pagesClosed"] and not row["http"] and not row["pageErrors"]
            assert row["DOMCleanup"] == [{"root": 0, "frames": 0, "helperGlobal": False}] * 2
            if not row.get("completed"):
                continue
            engine, mode = row["engine"], row["mode"]
            reference = png((folder / f"{engine}-{mode}-native.png").read_bytes(), True)
            assert reference[:2] == (40, 20)
            assert any(reference[2][i + 3] and reference[2][i:i + 3] != b"\xff\xff\xff" for i in range(0, len(reference[2]), 4))
            trees, values = {}, {}
            assert len(row["outputs"]) == 2
            for output in row["outputs"]:
                assert not output.get("error")
                variant = output["variant"]
                data = (folder / f"{engine}-{mode}-{variant}.svg").read_bytes()
                assert sha(data) == output["SVGSHA256"]
                trees[variant] = ET.fromstring(data)
                image = png((folder / f"{engine}-{mode}-{variant}.png").read_bytes(), True)
                assert image[:2] == reference[:2]
                values[variant] = different(image[2], reference[2])
                assert output["sourceUnchanged"] and output["URIUnchanged"] and output["drawCalls"] == 1
                assert output["linkHrefs"] == output["URIAfter"]
                if variant == "candidate":
                    assert values[variant] == 0, (engine, mode, values)
                    wrapper = list(trees[variant])[0]
                    assert wrapper.tag == "{http://www.w3.org/2000/svg}style" and wrapper.text == output["compiled"]["css"]
                    assert "@keyframes hti_mirror_effect_0" in wrapper.text
                outputs += 1
            def links(tree):
                return [(node.tag, node.get("href")) for node in tree.iter() if node.tag.endswith("link")]
            def styles(tree):
                return [node.text for parent in tree.iter() if parent.get("id") == "capture" for node in parent if node.tag.endswith("style")]
            assert links(trees["baseline"]) == links(trees["candidate"])
            assert styles(trees["baseline"]) == styles(trees["candidate"])
            if mode.startswith("native-duration-"):
                live = row["oracle"]["nativeLive"]
                assert live["sameAnimationObject"] and live["effectDuration"] == 2000 and live["progress"] == 0.25
                assert live["transform"] == "matrix(1, 0, 0, 1, 5, 0)" and live["sourceStyleTextUnchanged"]
                assert live["cssDuration"] == ("1s" if mode.endswith("same-css-rewrite") else "2s")
                assert values == {"baseline": 400, "candidate": 0}
            if mode == "source-important-callback-delay":
                live = row["oracle"]["nativeLive"]
                assert live["sameAnimationObject"] and live["effectDelay"] == -750 and live["progress"] == 0.75
                assert live["transform"] == "matrix(1, 0, 0, 1, 15, 0)" and values == {"baseline": 0, "candidate": 0}
            checked.append({"engine": engine, "mode": mode, "original": row["original33"], "channels": values})
        assert all(report["cleanup"][engine]["closed"] for engine in ("chromium", "firefox", "webkit"))
    assert len({(row["engine"], row["mode"]) for row in checked}) == len(checked) == 42
    original = [row for row in checked if row["original"]]
    assert len(original) == 33 and sum(not row["channels"]["baseline"] for row in original) == 12
    assert outputs == 84
    return {"original33": {"baselineExact": 12, "baselineFail": 21, "candidateExact": 33},
            "new9CandidateExact": 9, "successfulRasterOutputs": outputs,
            "firstAttempt": {"scheduled": 42, "completed": 39, "oracleHarnessErrors": 3},
            "supplementalOnlyMissingControls": 3, "sourceStylesLinksAndURIsUnchanged": True}


def identity(root):
    report = json.loads((root / "results.json").read_text())
    assert len(report["cases"]) == 3
    assert {row["engine"] for row in report["cases"]} == {"chromium", "firefox", "webkit"}
    for row in report["cases"]:
        assert not row["http"] and row["contextClosed"] and row["browserClosed"]
        result = row["result"]
        assert result["count"] == 3 and result["documentIdentityNotReturned"]
        assert result["imageCount"] == result["canvasCount"] == result["frames"] == 0
        assert row["cleanup"] == {"ownedDOM": 0, "images": 0, "canvases": 0, "frames": 0}
        assert [item["pseudo"] for item in result["rows"]] == [None, "::before", "::after"]
        for item in result["rows"]:
            assert item["name"] == "sameName" and not item["error"]
            assert item["targetGetterPresent"] and item["pseudoGetterPresent"] and item["nameGetterPresent"]
            assert item["targetIsSourceElement"]
    return {"engines": 3, "sameNameElementBeforeAfterPerEngine": 3, "framesImagesCanvasHTTP": 0, "browserGCClaimed": False}


def semantic_checks(root):
    sealed_inputs(root)
    return {"mechanism": mechanism(root / "mirror"), "identity": identity(root / "identity")}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--temp-root")
    args = parser.parse_args()
    folder = Path(__file__).resolve().parent
    index_bytes = (folder / "index.json").read_bytes()
    index, summary = json.loads(index_bytes), json.loads((folder / "summary.json").read_text())
    archive = (folder / "raw.tar.gz").read_bytes()
    assert sha(index_bytes) == summary["indexSHA256"] and sha(Path(__file__).read_bytes()) == index["verifierSHA256"]
    assert sha(archive) == index["archive"]["sha256"] and len(archive) == index["archive"]["size"]
    assert archive[4:8] == b"\0\0\0\0" and not archive[3] & 8
    tar_bytes = gzip.decompress(archive)
    assert sha(tar_bytes) == index["archive"]["tarSHA256"]
    entries = {entry["path"]: entry for entry in index["files"]}
    assert len(entries) == len(index["files"]) == 238
    assert index["sourcePayloadCount"] == 235 and index["sourceSealIndexCount"] == 2
    assert "repository-LICENSE" in entries and index["repositoryLicenseCount"] == 1
    assert sum(entry["size"] for entry in entries.values()) == index["totalBytes"]
    with tempfile.TemporaryDirectory(prefix="animation-cascade-public-verify-", dir=args.temp_root) as temporary:
        root = Path(temporary)
        with tarfile.open(fileobj=io.BytesIO(tar_bytes), mode="r:") as tar:
            members = tar.getmembers()
            assert [member.name for member in members] == sorted(entries)
            for member in members:
                path = PurePosixPath(member.name)
                assert not path.is_absolute() and all(part not in ("", ".", "..") for part in path.parts)
                assert "\\" not in member.name and ":" not in path.parts[0]
                assert member.isfile() and member.uid == member.gid == member.mtime == 0
                assert member.mode == 0o644 and not member.uname and not member.gname
                data = tar.extractfile(member).read()
                entry = entries[member.name]
                assert len(data) == member.size == entry["size"] and sha(data) == entry["sha256"]
                target = root.joinpath(*path.parts)
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
        for path in root.rglob("*.png"):
            png(path.read_bytes())
        checks = semantic_checks(root)
        assert checks == summary["independentChecks"]
        print(json.dumps({"verifiedMembers": len(entries), "archiveSHA256": sha(archive), "checks": checks}, sort_keys=True))


if __name__ == "__main__":
    main()



