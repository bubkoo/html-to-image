#!/usr/bin/env python3
"""Verify static archived records. Never executes archived JS/Python or a browser."""
import argparse
import gzip
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import tarfile

COMMIT = '2be5cdeca4c1187fc91bd6c85ebf545636d18348'
BASE = 'b4d8e74568791e76045f9f0542d3abd0bd2444c9'
def sha(data):
    return hashlib.sha256(data).hexdigest()
def value_sha(value):
    return sha(json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode())
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-root',type=Path,help='Optional original owner output folder; JSON compared by value, other originals by byte')
    parser.add_argument('--repo',type=Path,help='Optional Gitrepository to recheck immutable13file binding; requires Git only, executes no test')
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    index = json.loads((root/'index.json').read_text())
    summary = json.loads((root/'summary.json').read_text())
    assert sha((root/'verify.py').read_bytes()) == index['verifierSHA256']
    compressed = (root/'raw.tar.gz').read_bytes()
    assert len(compressed)==index['archive']['bytes'] and sha(compressed)==index['archive']['sha256']
    uncompressed = gzip.decompress(compressed) # Includes gzip CRC/trailer validation.
    expected = {row['path']:row for row in index['files']}
    assert len(expected)==len(index['files'])==index['memberCount']==30
    files = {}
    with tarfile.open(fileobj=io.BytesIO(uncompressed),mode='r:') as archive:
        for member in archive.getmembers():
            path=PurePosixPath(member.name)
            assert member.isfile() and not path.is_absolute() and '..' not in path.parts and member.name not in files
            raw=archive.extractfile(member).read();row=expected[member.name]
            assert len(raw)==row['bytes'] and sha(raw)==row['sha256'],member.name
            files[member.name]=raw
    assert set(files)==set(expected) and sum(map(len,files.values()))==index['payloadBytes']
    assert not any(name in files for name in ['candidate.patch','committed.patch','pr-body.md'])
    assert not any(any(part in ['node_modules','es','lib','dist'] for part in PurePosixPath(name).parts) for name in files)
    read=lambda name:json.loads(files[name])
    canonical=read('json-canonicalization.json')
    assert len(canonical['originalFiles'])==26
    for row in canonical['originalFiles']:
        raw=files[row['path']]
        assert len(raw)==row['publishedBytes'] and sha(raw)==row['publishedSHA256']
        if row['path'].endswith('.json'):
            assert value_sha(json.loads(raw))==row['JSONValueSHA256'] and row['JSONValuesEqual'] is True
        else: assert sha(raw)==row['originalSHA256'] and row['originalBytesEqual'] is True
        if args.source_root:
            original=(args.source_root/row['path']).read_bytes()
            assert sha(original)==row['originalSHA256']
            if row['path'].endswith('.json'): assert json.loads(original)==json.loads(raw)
            else: assert original==raw
    post=read('postcommit-receipt.json');pre=read('precommit-inputs.json');candidate=read('candidate-inputs.json');binding=read('git-source-binding.json')
    assert post['commit']==binding['commit']==COMMIT and post['parent']==binding['parent']==BASE
    assert post['tree']==binding['tree']=='7a49a10b2bed23646d16a0999a3f162e2e05e6f8'
    assert len(post['files'])==len(pre['files'])==len(candidate['files'])==len(binding['files'])==13
    prior={row['path']:row for row in pre['files']}
    initial={row['path']:row for row in candidate['files']}
    for row in post['files']:
        assert row['matchesPreHook'] and row['path'] in prior
        assert (row['bytes'],row['sha256'])==(prior[row['path']]['bytes'],prior[row['path']]['sha256'])
    changed=[row['path'] for row in post['files'] if initial[row['path']]['sha256']!=row['sha256']]
    assert set(changed)=={'.github/workflows/css-animation-gc-witness.yml','scripts/css-animation-gc-witness/README.md','scripts/record-css-animation-gc-witness-inputs.mjs'}
    assert binding['productionSourceTreeBefore']==binding['productionSourceTreeAfter']=='230372ca3d1a1f330e1b5eb0010aad26f2fed06e'
    assert binding['standardCIWorkflowBlobBefore']==binding['standardCIWorkflowBlobAfter']=='31a83f6c59af5a720ebe0cf3fd06cefff9e11527'
    assert files['production-before.txt']==files['production-after.txt']
    commit=files['source-commit.txt']
    assert hashlib.sha1(b'commit '+str(len(commit)).encode()+b'\0'+commit).hexdigest()==COMMIT
    assert b'tree '+post['tree'].encode()+b'\n' in commit and b'parent '+BASE.encode()+b'\n' in commit
    tools=read('tools-origin.json');excerpt=read('original-tools-index-excerpt.json')
    assert len(tools['files'])==len(excerpt['tools'])==3 and tools['archiveSHA256']==excerpt['originalArchiveSHA256']=='910440168631f791fb5978e109af7dbe952dd4906b6d291423c023e9482252ae'
    for row in excerpt['tools']:
        target=next(item for item in post['files'] if item['path']==row['committedPath'])
        assert row['matchesOriginalPublishedIndex'] and target['sha256']==row['sha256']==row['oldPublishedIndexEntry']['sha256']==tools['files'][row['committedPath']]
    assessment=read('assessment.json')
    assert assessment['candidateCommitted'] is False and assessment['pushed'] is False # Preserved early stage, not current status.
    assert assessment['browserLaunched'] is False and assessment['realObserverInstalled'] is False
    assert post['normalHooksCommitExitCode']==0 and post['firstCommitExitCode']==1
    assert post['productionAndStandardCIByteIdenticalToBase'] and post['archiveToolsByteIdentical'] and post['all13FilesMatchPreHook']
    assert post['hooks']=={'path':'.husky/_','preCommitExists':True,'commitMsgExists':True}
    assert b'trace:' in files['commit.log'] and b'Failed to read config' in files['commit.log'] and b'pre-commit script failed (code 1)' in files['commit.log']
    assert b'[COMPLETED] eslint --fix' in files['commit-second.log'] and b'[COMPLETED] prettier --write' in files['commit-second.log'] and b'2be5cde' in files['commit-second.log']
    node=read('offline-node-results.json');registry=read('offline-browser-results.json');restore=read('offline-restore-results.json');identity=read('input-identity-results.json')
    assert 'synthetic' in node['scope'].lower() and 'no browser' in node['scope'].lower()
    assert 'vm' in registry['scope'].lower() and 'no browser' in registry['scope'].lower()
    assert 'synthetic' in restore['scope'].lower() and 'no browser' in restore['scope'].lower()
    assert 'synthetic' in identity['scope'].lower()
    assert len(node['results'])==11 and len(registry['results'])==6 and len(restore['results'])==9 and len(identity['results'])==4
    assert all(row['primaryUnchanged'] and row['requestOnlyContainsRegistryKeyAndRole'] for row in node['results'])
    assert all(row['primaryUnchanged'] and row['registryKeysAfter']==0 for row in registry['results'])
    assert registry['originalLifetimeASTWithoutObserverIdentical'] is True
    passing=next(row for row in node['results'] if row['name']=='passing-primary-no-heap')
    assert passing['status']=='primary-passed-no-heap-requested' and 'select-strict-runner' not in passing['events']
    failures={row['case'] for row in restore['results'] if row['result']['error']}
    assert failures=={'mac-guard-refuses','already-patched-refused','unknown-current-refused-on-restore','unknown-current-refused-on-install','bad-backup-refused'}
    assert identity['results'][0]['rejected'] is False and identity['results'][0]['emittedSuccessReceipt'] is True
    assert all(row['rejected'] and not row['emittedSuccessReceipt'] for row in identity['results'][1:])
    assert summary['scope']['realBrowserLaunched'] is False and summary['scope']['LinuxWitnessObtainedLocally'] is False and summary['scope']['productionRepair'] is False and summary['scope']['remoteResultsIncluded'] is False
    assert summary['limits']['nativeCancellationProven'] is False and summary['limits']['twoSecondBudgetIsNativeCancellation'] is False
    patterns=[rb'(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})',rb'AKIA[A-Z0-9]{16}',rb'(?:X-Amz-Signature|X-Goog-Signature|X-Amz-Credential|AWSAccessKeyId|[?&]sig)=[A-Za-z0-9%/+_-]{12,}',rb'(?i)authorization["\x27\s:]+bearer\s+[A-Za-z0-9._~-]{20,}']
    for name,raw in files.items(): assert not any(re.search(pattern,raw) for pattern in patterns),name
    if args.repo:
        git=lambda *items:subprocess.check_output(['git',*items],cwd=args.repo)
        assert git('rev-parse',COMMIT+'^').decode().strip()==BASE
        assert set(git('diff','--name-only',BASE,COMMIT).decode().splitlines())=={row['path'] for row in post['files']}
        for row in post['files']:
            raw=git('show',COMMIT+':'+row['path']);assert sha(raw)==row['sha256'] and len(raw)==row['bytes']
        assert git('rev-parse',BASE+':src')==git('rev-parse',COMMIT+':src')
        assert git('rev-parse',BASE+':.github/workflows/ci.yml')==git('rev-parse',COMMIT+':.github/workflows/ci.yml')
    print(json.dumps({'verified':True,'members':len(files),'originals':26,'syntheticControls':26,'syntheticIdentityControls':4,'prePostSourceBindings':13,'originalToolsIndexMatches':3,'firstTraceFailurePreserved':True,'normalHookExitRecorded':0,'realBrowserExecutedByVerifier':False,'realLinuxWitnessVerified':False,'productionRepair':False,'nativeCancellationProven':False,'sourceRootChecked':bool(args.source_root),'GitBindingRechecked':bool(args.repo)},indent=2))
if __name__=='__main__':
    main()
