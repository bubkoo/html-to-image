#!/usr/bin/env python3
"""Portable evidence verification only; no saved JS/Python probe is executed."""
import argparse
import hashlib
import gzip
import io
import json
import pathlib
import re
import tarfile
import zipfile

HERE = pathlib.Path(__file__).resolve().parent
BE9 = 'be9e2fc42d03680718a64c7cc9afcc6b08efba38'
NINE = '9eb1784a5ef2672271b6a6275a2c84a43f807818'
BASE = 'b4d8e74568791e76045f9f0542d3abd0bd2444c9'
BE9_ZIP = '3549d90db1095cd292f5e868c0312ce300179d66ee16c34d9259b2e733d6a000'


def sha(data):
    return hashlib.sha256(data).hexdigest()


def clean(data):
    return re.sub(r'\x1b\[[0-9;]*m', '', data.decode('utf-8-sig'))


def verify():
    index = json.loads((HERE / 'index.json').read_text())
    for key in ['summary', 'verifier', 'archive']:
        record = index[key]
        data = (HERE / record['path']).read_bytes()
        assert len(data) == record['bytes'] and sha(data) == record['sha256'], key
    with tarfile.open(fileobj=io.BytesIO(gzip.decompress((HERE / 'raw.tar.gz').read_bytes())), mode='r:') as tar:
        members = tar.getmembers()
        assert len(members) == len({x.name for x in members}) == len(index['members'])
        assert all(x.isfile() and not pathlib.PurePosixPath(x.name).is_absolute() and '..' not in pathlib.PurePosixPath(x.name).parts for x in members)
        payload = {x.name: tar.extractfile(x).read() for x in members}
    assert set(payload) == {x['path'] for x in index['members']}
    for record in index['members']:
        data = payload[record['path']]
        assert len(data) == record['bytes'] and sha(data) == record['sha256'], record['path']
    def j(name):
        return json.loads(payload[name])
    summary = json.loads((HERE / 'summary.json').read_text())
    assert summary['status'] == 'sealed'
    assert summary['productionRepair'] is False
    # Historical run and tested merge identity, without borrowing any later head.
    for tag, head, merge in [('be9', BE9, '812598740e06308a3ca4db2f68f0f532f5185c06'), ('9eb', NINE, 'a8d51a42c7b5b385881b679b4ca1e8bb61b384d0')]:
        h, m = j(tag + '/head-commit-api.json'), j(tag + '/merge-commit-api.json')
        assert h['sha'] == head and m['sha'] == merge
        assert [x['sha'] for x in m['parents']] == [BASE, head]
        assert h['commit']['tree']['sha'] == m['commit']['tree']['sha']
    binding = j('git-source-binding.json')
    assert binding['sourceTreesEqual'] is True and binding['originalB4StandardModuleInputsEqual9eb'] is False
    assert len({x['sourceTree'] for x in binding['heads'].values()}) == 1
    # Original aborted harness ran zero pnpm test invocations and never installed observer.
    assert sha(payload['be9/onehost.zip']) == BE9_ZIP and len(payload['be9/onehost.zip']) == 35819
    with zipfile.ZipFile(io.BytesIO(payload['be9/onehost.zip'])) as z:
        assert len(z.namelist()) == 9 and z.testzip() is None
        manifest = j('be9/onehost-members.json')
        assert {x['path'] for x in manifest} == set(z.namelist())
        for record in manifest:
            data = z.read(record['path'])
            assert len(data) == record['bytes'] and sha(data) == record['sha256']
            assert f"{z.getinfo(record['path']).CRC:08x}" == record['crc32']
        s = json.loads(z.read('css-animation-gc-onehost/summary.json'))
        assert s['harnessComplete'] is False and s['exitCode'] == 2 and len(s['cases']) == 1
        case = s['cases'][0]
        assert case['testInvocations'] == 0 and case['testExitCode'] is None and case['observerInstallStarted'] is False
        assert all(v['started'] is False for v in case['stages'].values())
        assert any("Name(id='runtime_entry'" in x for x in case['harnessErrors'])
        assert case['primaryRecords'] == []
        before = json.loads(z.read('css-animation-gc-onehost/input-identity-before.json'))
        after = json.loads(z.read('css-animation-gc-onehost/input-identity-after.json'))
        assert before == after and before['pullRequestHead'] == BE9 and before['productionEqualsOriginal'] is True
    # Exact 9eb four-factor run completed, with all four original source failures retained.
    raw = payload['9eb/diagnostic/onehost.zip']
    assert len(raw) == 370938 and sha(raw) == '035324f54daad764e3b00c1673c82cd597991be337db6c498ea7272b29720bfc'
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        assert z.testzip() is None and len(z.namelist()) == 126
        owner = {x['path']: x for x in j('9eb/diagnostic/zip-index.json')}
        assert set(owner) == set(z.namelist())
        for name in z.namelist():
            data = z.read(name)
            assert len(data) == owner[name]['bytes'] and sha(data) == owner[name]['sha256']
        prefix = 'css-animation-gc-onehost/'
        sequence = json.loads(z.read(prefix + 'summary.json'))
        assert sequence['harnessComplete'] is True and sequence['exitCode'] == 1 and len(sequence['cases']) == 4
        baseline = json.loads(z.read(prefix + 'baseline-inputs.json'))
        assert len(baseline) == 308
        witnesses = []
        cleanup_records = []
        for i, case in enumerate(sequence['cases']):
            path = prefix + case['case'] + '/'
            assert case['testInvocations'] == 1 and case['testExitCode'] == 1 and case['harnessErrors'] == []
            assert case['inputsUnchanged'] is True
            assert json.loads(z.read(path + 'inputs-before.json')) == json.loads(z.read(path + 'inputs-after.json')) == baseline
            before = json.loads(z.read(path + 'firefox-original-before.json'))
            after = json.loads(z.read(path + 'firefox-original-after.json'))
            assert before['matches'] is True and after['matches'] is True
            assert {k: v for k, v in before.items() if k != 'UTC'} == {k: v for k, v in after.items() if k != 'UTC'}
            assert case['stages']['coverage']['terminalTestsLine'] == '1394 passed | 6 skipped (1400)'
            expected = '3 failed | 1272 passed | 6 skipped (1281)' if i == 1 else '2 failed | 1273 passed | 6 skipped (1281)'
            assert case['stages']['browser:source']['terminalTestsLine'] == expected
            log = clean(z.read(path + 'test.log'))
            cleanup_records.extend(json.loads(x) for x in re.findall(r'CSS animation GC witness registry cleanup (\{[^\n]+\})', log))
            for name in ['a frozen CSS animation releases its source iframe before lazy rendering', 'holding a disposed CSS animation capture releases its source iframe']:
                match = re.search(r' FAIL\s+firefox\s+test/browser-unit/css-animation-lifetime.test.ts > ' + re.escape(name) + r'\n[^\n]*AssertionError: (\{[^}]+\})', log)
                assert match and json.loads(match.group(1)) == {'nativeCollected': True, 'capturedCollected': False}
            if i == 1:
                assert re.search(r' FAIL\s+firefox\s+test/browser-unit/svg-fragment-lifetime.test.ts', log)
            if case['observerInstalled'] == '1':
                restore = json.loads(z.read(path + 'installation/restore.json'))
                assert restore['restored'] is True and restore['sha256'] == 'f975f204199e40fcb5a7545b44b90ca4e365c1344825c0a2248d1556b35951a3'
            for name in z.namelist():
                if name.startswith(path) and name.endswith('/witness.json'):
                    witnesses.append(json.loads(z.read(name)))
        assert len(witnesses) == 8
        assert len(cleanup_records) == 8 and all(x['registryRemoved'] is True for x in cleanup_records)
        assert sum(x['registered'] is True for x in cleanup_records) == 4
        assert sum(w['primary'] == {'nativeCollected': True, 'capturedCollected': True} for w in witnesses) == 4
        assert sum(w['primary'] == {'nativeCollected': True, 'capturedCollected': False} for w in witnesses) == 4
        requested = [w for w in witnesses if w.get('heapRequested')]
        assert len(requested) == 2 and all(w['status'] == 'no-witness' and 'budget exhausted' in w['attempts'][0]['error'] for w in requested)
        assert not any(n.endswith('.fxsnapshot') for n in z.namelist())
        restore = json.loads(z.read(prefix + 'final-restore/restore.json'))
        assert restore['restored'] is True and restore['sha256'] == 'f975f204199e40fcb5a7545b44b90ca4e365c1344825c0a2248d1556b35951a3'
    checks = {x['name']: x for x in j('9eb/check-runs-terminal-api.json')['check_runs']}
    assert checks['ci']['conclusion'] == 'success' and checks['linux-firefox-witness']['conclusion'] == 'failure'
    assert checks['codecov/patch']['conclusion'] == checks['codecov/project']['conclusion'] == 'success'
    assert 'No report found to compare against' in checks['codecov/project']['output']['summary']
    # Full standard be9 run remains red, independently named primary failure blocks.
    std = clean(payload['be9/standard-job-144639648791.log'])
    assert re.search(r'Tests\s+1394 passed\s*\|\s*6 skipped', std)
    assert re.search(r'Tests\s+2 failed\s*\|\s*1273 passed\s*\|\s*6 skipped', std)
    for name in ['a frozen CSS animation releases its source iframe before lazy rendering', 'holding a disposed CSS animation capture releases its source iframe']:
        m = re.search(r' FAIL\s+firefox\s+test/browser-unit/css-animation-lifetime.test.ts > ' + re.escape(name) + r'\n[^\n]*AssertionError: (\{[^}]+\})', std)
        assert m and json.loads(m.group(1)) == {'nativeCollected': True, 'capturedCollected': False}
    # Preserve exact six local hot-probe payloads; they are not original full-run topology.
    hot = j('hot-probe/index.json')
    assert len(hot) == 6
    for record in hot:
        data = payload['hot-probe/' + record['path']]
        assert len(data) == record['bytes'] and sha(data) == record['sha256']
    assert sha(payload['hot-probe/css-animation-hot-lifetime-probe.test.ts.txt']) == 'f2f6252809a2d74ff6cc117b516c0e495452239c6869677a45185340f7d60670'
    receipt = j('hot-probe/hot-probe-first-receipt.json')
    assert receipt['exit'] == 0 and receipt['inputUnchanged'] is True and receipt['inputCount'] == 295
    for path in payload:
        if path.startswith('hot-probe/firefox-'):
            result = j(path)
            assert result['nativeCollected'] is True and result['capturedCollected'] is True and result['warmupCount'] == 64 and result['warmupAliveCount'] == 0
    # Offline fix receipts are kept as history and do not count as real browser controls.
    origin = j('fix-static/origin.json')
    for record in origin['files']:
        data = payload['fix-static/' + record['path']]
        assert len(data) == record['bytes'] and sha(data) == record['sha256']
    # All remote ZIPs retain original bytes. Check each included member without extracting.
    zip_members = 0
    for path, raw in payload.items():
        if path.endswith('.zip'):
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                assert z.testzip() is None
                assert len(z.namelist()) == len(set(z.namelist()))
                zip_members += len(z.namelist())
    # Source terminal expectations are literal counts derived from each run, never all-green inference.
    for tag, info in summary['standardResults'].items():
        log = clean(payload[info['log']])
        for expectation in info['terminalTestLines']:
            assert expectation in log, (tag, expectation)
        run = j(info['runAPI'])
        assert run['id'] == info['run'] and run['head_sha'] == info['head'] and run['conclusion'] == info['conclusion']
        jobs = j(info['jobsAPI'])['jobs']
        assert len(jobs) == 1 and jobs[0]['id'] == info['job'] and jobs[0]['conclusion'] == info['conclusion']
    # Strong credential/signed-URL scanning includes decompressed original ZIP contents.
    scan = list(payload.items())
    for path, raw in payload.items():
        if path.endswith('.zip'):
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                scan.extend((path + '/' + n, z.read(n)) for n in z.namelist())
    patterns = [rb'gh[pousr]_[A-Za-z0-9]{20,}', rb'github_pat_[A-Za-z0-9_]{20,}', rb'(?i)(?:X-Amz-Signature|X-Goog-Signature|[?&]sig)=[A-Za-z0-9%/+]{16,}', rb'(?i)authorization\s*:\s*bearer\s+[A-Za-z0-9._~-]{20,}']
    for path, raw in scan:
        assert not any(re.search(p, raw) for p in patterns), 'secret/signature in ' + path
    print(json.dumps({'verified': True, 'payloadMembers': len(payload), 'ZIPMembersChecked': zip_members, 'be9TestInvocations': 0, 'localHotProbePassed': 2, 'productionRepair': False}))


if __name__ == '__main__':
    argparse.ArgumentParser(description=__doc__).parse_args()
    verify()
