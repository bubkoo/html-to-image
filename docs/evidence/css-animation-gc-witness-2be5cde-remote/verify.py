#!/usr/bin/env python3
"""Verify this evidence package using only Python's standard library; no JS execution."""
import argparse
import hashlib
import io
import json
import pathlib
import re
import tarfile
import zipfile

HERE = pathlib.Path(__file__).resolve().parent
HEAD = '2be5cdeca4c1187fc91bd6c85ebf545636d18348'
BASE = 'b4d8e74568791e76045f9f0542d3abd0bd2444c9'
MERGE = 'cd85442c807a201525553509f93d3d78944de77a'
ORIGINAL = 'f975f204199e40fcb5a7545b44b90ca4e365c1344825c0a2248d1556b35951a3'
PINNED = {
    'standard-job-144615826199.log': '4f10d6b860283f7ab12791160d4e4705b67b68edaa9a1608f887dbe304755ad6',
    'diagnostic-job-144615830440.log': '4b9a1575f5fa7bf0e1841e520bbe3c9a753b463379a1f394d17db1219b34a9e1',
    'standard-playwright-report.zip': '59275d4c4d47f30512c351fd74185dbf48740a7bf5f51cbd017a9859a492dc92',
    'css-animation-gc-reference-witness.zip': '6bec79c0453d9623c7fb1851ca40363881f4dff8e48f5c685db594ba292ce254',
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def verify(source_root=None):
    index = json.loads((HERE / 'index.json').read_text())
    summary_bytes = (HERE / 'summary.json').read_bytes()
    verifier_bytes = pathlib.Path(__file__).read_bytes()
    assert index['summary']['sha256'] == digest(summary_bytes)
    assert index['verifier']['sha256'] == digest(verifier_bytes)
    archive_bytes = (HERE / 'raw.tar.gz').read_bytes()
    assert index['archive']['bytes'] == len(archive_bytes)
    assert index['archive']['sha256'] == digest(archive_bytes)
    with tarfile.open(fileobj=io.BytesIO(archive_bytes), mode='r:gz') as tar:
        entries = tar.getmembers()
        assert all(x.isfile() and pathlib.PurePosixPath(x.name).name == x.name for x in entries)
        assert len(entries) == len({x.name for x in entries}) == len(index['members'])
        payload = {x.name: tar.extractfile(x).read() for x in entries}
    assert set(payload) == {x['path'] for x in index['members']}
    for member in index['members']:
        data = payload[member['path']]
        assert len(data) == member['bytes'] and digest(data) == member['sha256']
    for name, expected in PINNED.items():
        assert digest(payload[name]) == expected
    def j(name):
        return json.loads(payload[name])
    summary = json.loads(summary_bytes)
    pr, head, merge = j('pr-api.json'), j('head-commit-api.json'), j('merge-commit-api.json')
    assert pr['number'] == 663 and pr['head']['sha'] == head['sha'] == HEAD
    assert pr['base']['sha'] == BASE and pr['changed_files'] == 13
    assert merge['sha'] == MERGE
    assert [x['sha'] for x in merge['parents']] == [BASE, HEAD]
    assert [x['sha'] for x in head['parents']] == [BASE]
    assert merge['commit']['tree']['sha'] == head['commit']['tree']['sha'] == '7a49a10b2bed23646d16a0999a3f162e2e05e6f8'
    for prefix, run_id, job_id, conclusion in [
        ('standard', 47207558997, 144615826199, 'failure'),
        ('diagnostic', 47207559433, 144615830440, 'success'),
    ]:
        run = j(prefix + '-run-api.json')
        assert run['id'] == run_id and run['head_sha'] == HEAD and run['conclusion'] == conclusion
        jobs = j(prefix + '-jobs-api.json')['jobs']
        assert len(jobs) == 1 and jobs[0]['id'] == job_id and jobs[0]['conclusion'] == conclusion
        assert jobs[0]['head_sha'] == HEAD
    standard_steps = {x['name']: x['conclusion'] for x in j('standard-jobs-api.json')['jobs'][0]['steps']}
    assert next(v for k, v in standard_steps.items() if k.endswith('Test built package in browsers')) == 'skipped'
    assert next(v for k, v in standard_steps.items() if k.endswith('Coveralls')) == next(v for k, v in standard_steps.items() if k.endswith('Codecov')) == 'skipped'
    diagnostic_steps = j('diagnostic-jobs-api.json')['jobs'][0]['steps']
    assert not any(x['name'] == 'Test built package in browsers' for x in diagnostic_steps)
    for prefix, zip_name, expected_count in [
        ('standard', 'standard-playwright-report.zip', 8),
        ('diagnostic', 'css-animation-gc-reference-witness.zip', 30),
    ]:
        artifacts = j(prefix + '-artifacts-api.json')['artifacts']
        assert len(artifacts) == 1
        a = artifacts[0]
        assert a['workflow_run']['head_sha'] == HEAD
        assert a['size_in_bytes'] == len(payload[zip_name])
        assert a['digest'] == 'sha256:' + digest(payload[zip_name])
        owner_manifest = {x['path']: x for x in j(zip_name + '.members.json')}
        derived = next(x for x in j('artifact-verification.json') if x['file'] == zip_name)
        with zipfile.ZipFile(io.BytesIO(payload[zip_name])) as z:
            assert z.testzip() is None
            assert len(z.namelist()) == len(set(z.namelist())) == len(owner_manifest) == expected_count
            assert set(z.namelist()) == set(owner_manifest)
            assert len(derived['members']) == expected_count
            for member in derived['members']:
                data = z.read(member['path'])
                assert digest(data) == member['sha256'] == owner_manifest[member['path']]['sha256']
                assert len(data) == member['bytes'] == owner_manifest[member['path']]['bytes']
                assert f"{z.getinfo(member['path']).CRC:08x}" == member['crc32']
    with zipfile.ZipFile(io.BytesIO(payload['css-animation-gc-reference-witness.zip'])) as z:
        def zj(name):
            return json.loads(z.read('css-animation-gc-witness/' + name))
        identity = zj('input-identity.json')
        assert identity['testedHead'] == MERGE and identity['testedParents'] == [BASE, HEAD]
        assert identity['pullRequestHead'] == HEAD and identity['pullRequestBase'] == BASE
        assert identity['productionEqualsOriginal'] is True
        assert identity['productionSourceTree'] == '230372ca3d1a1f330e1b5eb0010aad26f2fed06e'
        assert z.read('css-animation-gc-witness/production-before.txt') == z.read('css-animation-gc-witness/production-after.txt')
        assert z.read('css-animation-gc-witness/test-exit-code.txt').strip() == b'0'
        install, restore = zj('installation/install.json'), zj('installation/restore.json')
        assert install['originalSHA256'] == restore['sha256'] == ORIGINAL
        assert restore['restored'] is True and restore['status'] == 'restored'
        for name in ['Runtime.js', 'Juggler.js', 'BrowserHandler.js']:
            expected = next(v for k, v in install['patchedSourceSHA256'].items() if k.endswith(name))
            assert digest(z.read('css-animation-gc-witness/installation/patched-' + name)) == expected
        primary_names = [n for n in z.namelist() if n.endswith('/primary.json')]
        assert len(primary_names) == 4
        for name in primary_names:
            assert json.loads(z.read(name)) == {'nativeCollected': True, 'capturedCollected': True}
            witness = json.loads(z.read(name.rsplit('/', 1)[0] + '/witness.json'))
            assert witness['primary'] == {'nativeCollected': True, 'capturedCollected': True}
            assert witness['status'] == 'primary-passed-no-heap-requested' and witness['attempts'] == []
            assert witness['observerLimits']['nativeOperationCancelled'] is False
        assert not any(n.endswith('.fxsnapshot') for n in z.namelist())
        assert z.read('css-animation-gc-witness/node-version.txt').strip() == b'v24.22.3'
        assert b'20261129.15.1' in z.read('css-animation-gc-witness/runner-image.txt')
        gutter = json.loads(z.read('scrollbar-box/chromium-gutter.json'))
        assert gutter['nativeDifferentChannels'] == 22 and gutter['libraryAuthoredDifferentChannels'] == 0
    clean = lambda b: re.sub(r'\x1b\[[0-9;]*m', '', b.decode())
    std = clean(payload['standard-job-144615826199.log'])
    diag = clean(payload['diagnostic-job-144615830440.log'])
    assert re.search(r'Tests\s+1394 passed\s*\|\s*6 skipped', std)
    assert re.search(r'Tests\s+2 failed\s*\|\s*1273 passed\s*\|\s*6 skipped', std)
    assert re.search(r'Tests\s+1394 passed\s*\|\s*6 skipped', diag)
    assert re.search(r'Tests\s+1275 passed\s*\|\s*6 skipped', diag)
    for test_name in [
        'a frozen CSS animation releases its source iframe before lazy rendering',
        'holding a disposed CSS animation capture releases its source iframe',
    ]:
        match = re.search(r' FAIL\s+firefox\s+test/browser-unit/css-animation-lifetime.test.ts > ' + re.escape(test_name) + r'\n[^\n]*AssertionError: (\{[^}]+\})', std)
        assert match and json.loads(match.group(1)) == {'nativeCollected': True, 'capturedCollected': False}
    assert 'Version: 20261122.9.1' in std and 'Version: 20261129.15.1' in diag
    assert 'node: v24.22.3' in std and 'node: v24.22.3' in diag
    cleanups = re.findall(r'CSS animation GC witness registry cleanup (\{[^\n]+\})', diag)
    assert len(cleanups) == 4
    assert all(json.loads(x)['registered'] is False and json.loads(x)['registryRemoved'] is True for x in cleanups)
    assert summary['productionRepair'] is False and summary['environmentComparison']['sameImageVersion'] is False
    assert summary['standard']['conclusion'] == 'failure' and summary['diagnostic']['conclusion'] == 'success'
    # Strong token/signature patterns, including uncompressed ZIP member bytes.
    scan = list(payload.items())
    for name in ['standard-playwright-report.zip', 'css-animation-gc-reference-witness.zip']:
        with zipfile.ZipFile(io.BytesIO(payload[name])) as z:
            scan.extend((name + '/' + n, z.read(n)) for n in z.namelist())
    patterns = [rb'gh[pousr]_[A-Za-z0-9]{20,}', rb'github_pat_[A-Za-z0-9_]{20,}', rb'(?i)(?:X-Amz-Signature|X-Goog-Signature|[?&]sig)=[A-Za-z0-9%/+]{16,}', rb'(?i)authorization\s*:\s*bearer\s+[A-Za-z0-9._~-]{20,}']
    for name, data in scan:
        assert not any(re.search(pattern, data) for pattern in patterns), 'secret/signature pattern in ' + name
    if source_root:
        source = pathlib.Path(source_root)
        for name in PINNED:
            assert (source / name).read_bytes() == payload[name]
        for name in ['standard-playwright-report.zip.members.json', 'css-animation-gc-reference-witness.zip.members.json']:
            assert json.loads((source / name).read_text()) == j(name)
    print(json.dumps({'verified': True, 'payloadMembers': len(payload), 'standardZIPMembers': 8, 'diagnosticZIPMembers': 30, 'diagnosticPrimaryPassed': 4, 'heapRequests': 0, 'standardSourceFailures': 2, 'sameRunnerImageVersion': False, 'sourceCompared': bool(source_root)}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-root', help='optional owner remote-2be5cde directory; no extraction or code execution')
    verify(parser.parse_args().source_root)
