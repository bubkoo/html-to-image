"""Verify exact-head CI failure and every preserved artifact member."""
from pathlib import Path, PurePosixPath
import hashlib, io, json, re, tarfile, zipfile
p = Path(__file__).resolve().parent
index = json.loads((p/'index.json').read_text())
raw = (p/'raw.tar.gz').read_bytes()
assert hashlib.sha256(raw).hexdigest() == index['archiveSHA256']
expected = {r['path']: r for r in index['files']}
data = {}
with tarfile.open(fileobj=io.BytesIO(raw), mode='r:gz') as archive:
    members = archive.getmembers()
    assert len(members) == len(expected) == len({m.name for m in members})
    for m in members:
        assert m.isfile() and not PurePosixPath(m.name).is_absolute()
        assert '..' not in PurePosixPath(m.name).parts
        b = archive.extractfile(m).read()
        assert len(b) == expected[m.name]['bytes']
        assert hashlib.sha256(b).hexdigest() == expected[m.name]['sha256']
        data[m.name] = b
def read(n): return json.loads(data[n])
head = '3753568ad2a7b8fba9e90f00bf13c1f2ba30962b'
base = 'ea167089b69932f00c78c9a9d7cded5309846d6c'
merge = '7ed5b8cf4348d9abbe2a45a4ba46d745ac30ee50'
tree = '151cec78b07d5ed79d3a4b60d6166f36c4049f4e'
pr, run = read('final/pr.json'), read('final/run.json')
assert pr['number'] == 659 and pr['draft'] and not pr['merged']
assert pr['head']['sha'] == head and pr['base']['sha'] == base
assert pr['changed_files'] == 10
assert read('final/head.json')['tree']['sha'] == tree
assert [x['sha'] for x in read('final/head.json')['parents']] == [base]
m = read('final/merge.json')
assert m['sha'] == merge and m['tree']['sha'] == tree
assert [x['sha'] for x in m['parents']] == [base, head]
assert run['id'] == 46248802852 and run['head_sha'] == head
assert run['event'] == 'pull_request' and run['run_attempt'] == 1
assert run['status'] == 'completed' and run['conclusion'] == 'failure'
jobs = read('final/jobs.json')['jobs']; assert len(jobs) == 1
job = jobs[0]; assert job['id'] == 141302015554 and job['conclusion'] == 'failure'
steps = {s['number']: s for s in job['steps']}
assert steps[12]['conclusion'] == 'failure'
assert steps[13]['conclusion'] == 'skipped'
assert steps[16]['conclusion'] == steps[17]['conclusion'] == 'skipped'
log = data['job.log'].decode().replace('\\u001b', '\x1b')
log = re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', log)
assert 'Tested checkout: '+merge in log
assert 'PR head in tested merge: '+head in log
assert re.search(r'Tests\s+1 failed\s*\|\s*1554 passed\s*\|\s*4 skipped', log)
assert 'AssertionError: expected 12800 to be +0' in log
fails = [line for line in log.splitlines() if ' FAIL ' in line]
assert len(fails) == 1 and 'webkit' in fails[0] and 'content-visibility-auto' in fails[0]
assert not re.search(r'> html-to-image@[^\n]+ test:browser:source\n', log)
artifact = read('final/artifacts.json')['artifacts'][0]
blob = data['playwright-report.zip']
assert artifact['id'] == 15305172668 and artifact['workflow_run']['head_sha'] == head
assert len(blob) == artifact['size_in_bytes']
assert 'sha256:'+hashlib.sha256(blob).hexdigest() == artifact['digest']
with zipfile.ZipFile(io.BytesIO(blob)) as z:
    assert z.testzip() is None
    entries = [{'path': i.filename, 'bytes': i.file_size,
                'sha256': hashlib.sha256(z.read(i)).hexdigest()}
               for i in z.infolist() if not i.is_dir()]
    assert entries == read('zip-members.json')
print(json.dumps({'verified': True, 'head': head, 'run': run['id'],
                  'conclusion': 'failure', 'coverage': {'passed':1554,'failed':1,'skipped':4},
                  'explicitSourceExecuted': False, 'packageExecuted': False,
                  'archiveMembers': len(data), 'zipMembers': len(entries)}))
