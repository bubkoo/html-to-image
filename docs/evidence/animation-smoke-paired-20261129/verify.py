#!/usr/bin/env python3
"""Portable stdlib verifier. Verifies captured evidence, never reruns a browser."""
import argparse
import collections
import gzip
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import re
import tarfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--source-root', type=Path, help='Optional original paired diagnostic directory, to recheck its185 source files')
args = parser.parse_args()
root = Path(__file__).resolve().parent
index = json.loads((root/'index.json').read_text())
summary = json.loads((root/'summary.json').read_text())
archive = root/index['archive']['file']
sha = lambda data: hashlib.sha256(data).hexdigest()
raw = archive.read_bytes()
assert len(raw) == index['archive']['bytes'] and sha(raw) == index['archive']['sha256']
# Fully read gzip first, including CRC/trailer validation.
payload = gzip.decompress(raw)
expected = {entry['path']: entry for entry in index['files']}
assert len(expected) == len(index['files']) == index['memberCount'] == 187
members = {}
with tarfile.open(fileobj=io.BytesIO(payload), mode='r:') as tf:
    for entry in tf.getmembers():
        path = PurePosixPath(entry.name)
        assert not path.is_absolute() and '..' not in path.parts
        assert entry.isfile() and entry.name not in members
        data = tf.extractfile(entry).read()
        target = expected[entry.name]
        assert len(data) == target['bytes'] and sha(data) == target['sha256'], entry.name
        members[entry.name] = data
assert set(members) == set(expected)
assert sum(len(data) for data in members.values()) == index['payloadBytes']
load = lambda name: json.loads(members[name])
original_index = load('paired/sha256-index.json')
assert original_index['payloadCount'] == len(original_index['files']) == 185
for entry in original_index['files']:
    name = 'paired/' + entry['path']
    assert sha(members[name]) == entry['sha256'] and len(members[name]) == entry['bytes']
    if args.source_root:
        data = (args.source_root/entry['path']).read_bytes()
        assert sha(data) == entry['sha256'] and len(data) == entry['bytes'], entry['path']
assert len(members) == original_index['payloadCount'] + 2

results = load('paired/results.json')['stats']
assert [results[k] for k in ['expected','unexpected','skipped','flaky']] == [4,0,0,0]
assessment = load('paired/assessment.json')
assert assessment['sourceIntegrity'] == {
    '294InputsMatchAfter': True, 'inputCount': 294,
    '135CandidateCompiledMatchAfter': True, 'compiledCount': 135,
    'originalFullSmokeBodyUnchanged': True,
}
assert assessment['terminal']['code'] == 0 and assessment['cleanup']['allClosed'] is True
cleanup = load('paired/cleanup.json')
assert cleanup['allClosed'] is True and not cleanup['browserProcesses']
assert all(not row['alive'] for row in cleanup['trackedProcesses'])
assert all(not row['output'] for row in cleanup['ports'])
required = ['fixture-enter','native-ready-observed-at-capture-entry','capture-enter','capture-exit','raster-enter','raster-exit','fixture-exit']
phase_files = sorted(name for name in members if name.startswith('paired/test-results/') and name.endswith('/phases.json'))
assert len(phase_files) == 4
projects = []
invocations = 0
for name in phase_files:
    result = load(name)
    assert result['status'] == result['expectedStatus'] == 'passed'
    projects.append(result['project'])
    groups = collections.defaultdict(list)
    for event in result['entries']:
        if 'invocation' in event:
            groups[event['invocation']].append(event)
    assert len(groups) == 56
    modes = collections.Counter()
    for group in groups.values():
        one = {event['event']: event for event in group if event['event'] != 'stage'}
        assert all(key in one for key in required)
        times = [one[key]['monotonicMS'] for key in required]
        assert times == sorted(times)
        assert not any(event['event'].endswith(('-reject','-throw')) for event in group)
        assert [event['stage'] for event in group if event['event']=='stage'] == ['clone','transform','resources','serialize','render']
        modes[group[0]['mode']] += 1
    assert modes == {'ESM':28,'UMD':28}
    invocations += len(groups)
assert set(projects) == {'firefox-before-877','firefox-candidate-bef750d','webkit-before-877','webkit-candidate-bef750d'}
assert invocations == summary['result']['nativeStyleInvocations'] == 224
original_excerpt = members['paired/original-test-source.txt']
executed_spec = members['paired/paired-smoke.spec.cjs']
assert original_excerpt in executed_spec
assert b"toContainText('REPORT SAVED', { timeout: 90000 })" in executed_spec
config = members['paired/playwright.config.cjs']
assert b'timeout: 90000' in config and b'retries: 0' in config and b'workers: 1' in config
assert sha(members['paired/reconstructed-877/dist/html-to-image.js']) == '3208fe30970d07df52b74c4437eafeb9aca76feb4643d1fa6f140da624478307'
materialization = load('paired/baseline-materialization.json')
assert materialization['lockSHA256'] == materialization['installedLockSHA256']
assert materialization['sourceGit'] == '877c476888bbc2146a15d3c673f7a3385f3b9ddb'
old = load('readonly-timeout/assessment.json')
assert old['traceFacts']['noFinalDOMSnapshot'] is True
assert all(row['matches'] for row in old['sourceByteCheck'])
assert '166passed2failed remains failed' in summary['verdict']
assert 'not previously frozen' in assessment['baseline']
patterns = [
    rb'(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})',
    rb'AKIA[A-Z0-9]{16}',
    rb'(?:X-Amz-Signature|X-Goog-Signature|X-Amz-Credential|AWSAccessKeyId|[?&]sig)=[A-Za-z0-9%/+_-]{12,}',
    rb'(?i)authorization["\x27\s:]+bearer\s+[A-Za-z0-9._~-]{20,}',
]
for name,data in members.items():
    assert not any(re.search(pattern,data) for pattern in patterns), name
assert index['credentialSignedURLScan']['hits'] == []
print(json.dumps({'verified': True, 'members': len(members), 'pairedOriginalPayload': 185, 'diagnosticExpected':4, 'diagnosticUnexpected':0, 'nativeStyleInvocations':invocations, 'originalPackage166pass2fail':'still failed/unresolved; not rerun or replaced', 'baselineESM':'reconstructed', 'cleanupAllClosed':True, 'externalCandidate135AndOldRawTrace':'not included; not independently verified by this portable package', 'sourceRootChecked':bool(args.source_root)}, indent=2))
