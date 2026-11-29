"""Verify sealed remote receipts without network, extraction or dependencies."""
from pathlib import Path, PurePosixPath
import hashlib
import io
import json
import re
import tarfile
import zipfile

p = Path(__file__).resolve().parent
index = json.loads((p / 'index.json').read_text())
raw = (p / 'raw.tar.gz').read_bytes()
assert hashlib.sha256(raw).hexdigest() == index['archiveSHA256']
expected = {r['path']: r for r in index['files']}
with tarfile.open(fileobj=io.BytesIO(raw), mode='r:gz') as archive:
    members = archive.getmembers()
    assert len(members) == len(expected) == len({m.name for m in members})
    data = {}
    for m in members:
        assert m.isfile() and not PurePosixPath(m.name).is_absolute()
        assert '..' not in PurePosixPath(m.name).parts
        b = archive.extractfile(m).read()
        assert len(b) == expected[m.name]['bytes']
        assert hashlib.sha256(b).hexdigest() == expected[m.name]['sha256']
        data[m.name] = b

def read(name):
    return json.loads(data[name])

head = 'dce76354d64fb2ed31dc5cab5a08f705fffb558c'
base = '877c476888bbc2146a15d3c673f7a3385f3b9ddb'
merge = 'fc23f10dc70d4270b08da009419eef1842e85f1a'
tree = 'ea2fba809f340cc7f1c18ba87ee4b886cb6b04e8'
pr, run, jobset = read('final/pr.json'), read('final/run.json'), read('final/jobs.json')
assert pr['number'] == 658 and pr['draft'] and not pr['merged']
assert pr['head']['sha'] == head and pr['base']['sha'] == base
assert pr['changed_files'] == 5
assert run['id'] == 46238928961 and run['head_sha'] == head
assert run['event'] == 'pull_request' and run['run_attempt'] == 1
assert run['status'] == 'completed' and run['conclusion'] == 'success'
assert read('final/head.json')['tree']['sha'] == tree
m = read('final/merge.json')
assert m['sha'] == merge and m['tree']['sha'] == tree
assert [r['sha'] for r in m['parents']] == [base, head]
assert len(jobset['jobs']) == 1
job = jobset['jobs'][0]
assert job['id'] == 141271099015 and job['conclusion'] == 'success'
log = re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', data['job.log'].decode())
assert 'Tested checkout: ' + merge in log
assert 'PR head in tested merge: ' + head in log
assert re.search(r'Tests\s+1345 passed\s*\|\s*4 skipped', log)
assert re.search(r'Tests\s+1226 passed\s*\|\s*4 skipped', log)
assert '192 passed (3.4m)' in log
artifact = read('final/artifacts.json')['artifacts'][0]
blob = data['playwright-report.zip']
assert artifact['id'] == 15301870406
assert artifact['workflow_run']['head_sha'] == head
assert len(blob) == artifact['size_in_bytes']
assert 'sha256:' + hashlib.sha256(blob).hexdigest() == artifact['digest']
entries = read('zip-members.json')
with zipfile.ZipFile(io.BytesIO(blob)) as z:
    assert z.testzip() is None
    actual = [{'path': i.filename, 'bytes': i.file_size,
               'sha256': hashlib.sha256(z.read(i)).hexdigest()}
              for i in z.infolist() if not i.is_dir()]
    assert actual == entries and len(entries) == 14
assert 'branches: [ "master" ]' in data['codeql.yml'].decode()
assert pr['base']['ref'] != 'master'
print(json.dumps({'status': 'verified', 'files': len(data), 'head': head,
                  'run': run['id'], 'CI': 'success', 'coverage': 1345,
                  'source': 1226, 'packages': 192, 'zipMembers': len(entries)}))
