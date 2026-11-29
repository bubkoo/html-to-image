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

head = 'ea167089b69932f00c78c9a9d7cded5309846d6c'
base = '877c476888bbc2146a15d3c673f7a3385f3b9ddb'
merge = '1c197be4644ff6193a771500b183c04266b498b8'
tree = '07b7be7c717b2d401ccfe4516e5d504cc4f7d087'
pr, run, jobset = read('final/pr.json'), read('final/run.json'), read('final/jobs.json')
assert pr['number'] == 658 and pr['draft'] and not pr['merged']
assert pr['head']['sha'] == head and pr['base']['sha'] == base
assert pr['changed_files'] == 6
assert run['id'] == 46240719373 and run['head_sha'] == head
assert run['event'] == 'pull_request' and run['run_attempt'] == 1
assert run['status'] == 'completed' and run['conclusion'] == 'success'
assert read('final/head.json')['tree']['sha'] == tree
assert [r['sha'] for r in read('final/head.json')['parents']] == ['dce76354d64fb2ed31dc5cab5a08f705fffb558c']
left = {r['path']:r['sha'] for r in read('head-root-tree.json')['tree']}
right = {r['path']:r['sha'] for r in read('parent-root-tree.json')['tree']}
for name in ['src','package.json','pnpm-lock.yaml','tsconfig.json','rollup.config.js']:
    assert left[name] == right[name]
assert left['src'] == 'aa9ff2fc87b4ce8e3049aba192441946a7e6ed7c'
m = read('final/merge.json')
assert m['sha'] == merge and m['tree']['sha'] == tree
assert [r['sha'] for r in m['parents']] == [base, head]
assert len(jobset['jobs']) == 1
job = jobset['jobs'][0]
assert job['id'] == 141276666832 and job['conclusion'] == 'success'
log = re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', data['job.log'].decode())
assert 'Tested checkout: ' + merge in log
assert 'PR head in tested merge: ' + head in log
assert re.search(r'Tests\s+1345 passed\s*\|\s*4 skipped', log)
assert re.search(r'Tests\s+1226 passed\s*\|\s*4 skipped', log)
assert '192 passed (4.9m)' in log
artifact = read('final/artifacts.json')['artifacts'][0]
blob = data['playwright-report.zip']
assert artifact['id'] == 15301937482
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
