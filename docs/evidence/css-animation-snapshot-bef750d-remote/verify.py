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


def semantic_checks(root):
    import zipfile
    read = lambda name: json.loads((root / name).read_text())
    head = 'bef750d516b88e16859750cc00fa3389cc27c8eb'
    base = '877c476888bbc2146a15d3c673f7a3385f3b9ddb'
    merge = 'c7095950205d6de5ffb2315371a17dc5ec776458'
    tree = 'bbc5583e515ed0f1cb329bd80bc7b717ff346fcc'
    for phase in ['initial', 'final']:
        pr = read(phase + '/pr.json')
        assert pr['number'] == 661 and pr['draft'] and not pr['merged'] and pr['changed_files'] == 11
        assert pr['head']['sha'] == head and pr['base']['sha'] == base
        h, m = read(phase + '/head.json'), read(phase + '/merge.json')
        assert h['sha'] == head and h['tree']['sha'] == tree
        assert [x['sha'] for x in h['parents']] == [base]
        assert m['sha'] == merge and m['tree']['sha'] == tree
        assert [x['sha'] for x in m['parents']] == [base, head]
    run = read('final/run.json')
    assert run['id'] == 46264098844 and run['head_sha'] == head
    assert run['event'] == 'pull_request' and run['run_attempt'] == 1
    assert run['status'] == 'completed' and run['conclusion'] == 'success'
    jobs = read('final/jobs.json')['jobs']
    assert len(jobs) == 1 and jobs[0]['id'] == 141350065439 and jobs[0]['conclusion'] == 'success'
    steps = {s['number']: s for s in jobs[0]['steps']}
    assert all(steps[n]['conclusion'] == 'success' for n in range(7, 15))
    assert steps[15]['conclusion'] == steps[16]['conclusion'] == 'skipped'
    assert steps[17]['conclusion'] == 'success'
    log = (root / 'job.log').read_text().replace('\\u001b', '\x1b')
    log = re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', log)
    assert 'Tested checkout: ' + merge in log and 'PR head in tested merge: ' + head in log
    assert re.findall(r'Tests\s+(\d+) passed\s*\|\s*(\d+) skipped', log) == [('1358', '6'), ('1239', '6')]
    assert re.search(r'\b168 passed \(5\.0m\)', log)
    assert len([line for line in log.splitlines() if 'webkit' in line and 'css-animation-lifetime.test.ts (2 tests | 2 skipped)' in line]) == 2
    assert 'Your upload is now queued for processing' in log
    checks = read('final/checks.json')['check_runs']
    assert not any('codeql' in c['name'].lower() for c in checks)
    verdicts = {c['name']: c for c in checks if c['name'].startswith('codecov/')}
    assert set(verdicts) == {'codecov/patch', 'codecov/project'}
    assert verdicts['codecov/patch']['id'] == 141352685008
    assert verdicts['codecov/project']['id'] == 141352682856
    assert all(c['head_sha'] == head and c['conclusion'] == 'failure' for c in verdicts.values())
    assert verdicts['codecov/patch']['output']['title'] == '75.55% of diff hit (target 88.59%)'
    assert verdicts['codecov/project']['output']['title'] == '86.30% (-2.29%) compared to 877c476'
    policy = (root / 'codeql-policy-at-head.yml').read_text()
    assert len(re.findall(r'branches:\s*\[\s*["\x27]master["\x27]\s*\]', policy)) == 2 and 'pull_request:' in policy
    assert read('final/pr.json')['base']['ref'] != 'master'
    artifacts = read('final/artifacts.json')['artifacts']
    assert len(artifacts) == 1
    artifact = artifacts[0]
    blob = (root / 'playwright-report.zip').read_bytes()
    assert artifact['id'] == 15311259334 and artifact['workflow_run']['head_sha'] == head
    assert len(blob) == artifact['size_in_bytes'] == 272512
    assert artifact['digest'] == 'sha256:' + sha(blob) == 'sha256:1170d0f29599f8f06fda3c2f06bc686bdd64d4688725653438b7e4e9b954c9d7'
    members = []
    gutter = None
    with zipfile.ZipFile(io.BytesIO(blob)) as zip:
        assert zip.testzip() is None
        assert len(zip.infolist()) == 8
        for item in zip.infolist():
            path = PurePosixPath(item.filename)
            assert not path.is_absolute() and '..' not in path.parts and '\\' not in item.filename
            assert not item.is_dir() and not ((item.external_attr >> 16) & 0o170000) == 0o120000
            content = zip.read(item)
            assert len(content) == item.file_size and binascii.crc32(content) & 0xffffffff == item.CRC
            members.append({'path': item.filename, 'bytes': len(content), 'crc32': f'{item.CRC:08x}', 'sha256': sha(content)})
            if item.filename.endswith('.png'):
                png(content)
        assert members == read('zip-members.json')
        stem = '.vitest/attachments/scrollbar-box/chromium-gutter'
        native = png(zip.read(stem + '-native.png'), True)
        actual = png(zip.read(stem + '-capture.png'), True)
        assert native[:2] == actual[:2]
        gutter = different(native[2], actual[2])
        assert gutter == json.loads(zip.read(stem + '.json'))['nativeDifferentChannels']
    return {'head': head, 'base': base, 'merge': merge, 'tree': tree, 'CI': 'success',
            'coverage': {'passed': 1358, 'skipped': 6}, 'source': {'passed': 1239, 'skipped': 6},
            'packagePassed': 168, 'skipBoundary': {'existing': 4, 'newWebKitGC': 2},
            'CodecovUpload': 'queued/step17success', 'CodecovExternal': {'patch': 'failure', 'project': 'failure'},
            'CodeQL': 'not scheduled for non-master base; no success claimed',
            'zipMembers': len(members), 'retainedGutterChannels': gutter}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--temp-root')
    args = parser.parse_args()
    folder = Path(__file__).resolve().parent
    raw_index = (folder / 'index.json').read_bytes()
    index, summary = json.loads(raw_index), json.loads((folder / 'summary.json').read_text())
    archive = (folder / 'raw.tar.gz').read_bytes()
    assert sha(raw_index) == summary['indexSHA256'] and sha(Path(__file__).read_bytes()) == index['verifierSHA256']
    assert sha(archive) == index['archive']['sha256'] and len(archive) == index['archive']['size']
    assert archive[4:8] == b'\0\0\0\0' and not archive[3] & 8
    tar_bytes = gzip.decompress(archive)
    assert sha(tar_bytes) == index['archive']['tarSHA256']
    entries = {e['path']: e for e in index['files']}
    assert len(entries) == len(index['files']) == 20
    assert sum(e['size'] for e in entries.values()) == index['totalBytes']
    with tempfile.TemporaryDirectory(prefix='animation-bef-remote-verify-', dir=args.temp_root) as temporary:
        root = Path(temporary)
        with tarfile.open(fileobj=io.BytesIO(tar_bytes), mode='r:') as tar:
            members = tar.getmembers()
            assert [m.name for m in members] == sorted(entries)
            for member in members:
                path = PurePosixPath(member.name)
                assert not path.is_absolute() and all(x not in ('', '.', '..') for x in path.parts)
                assert '\\' not in member.name and ':' not in path.parts[0]
                assert member.isfile() and member.uid == member.gid == member.mtime == 0
                assert member.mode == 0o644 and not member.uname and not member.gname
                data = tar.extractfile(member).read()
                assert len(data) == member.size == entries[member.name]['size'] and sha(data) == entries[member.name]['sha256']
                target = root.joinpath(*path.parts)
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
        checks = semantic_checks(root)
        assert checks == summary['independentChecks']
        print(json.dumps({'verifiedMembers': len(entries), 'archiveSHA256': sha(archive), 'checks': checks}, sort_keys=True))


if __name__ == '__main__':
    main()
