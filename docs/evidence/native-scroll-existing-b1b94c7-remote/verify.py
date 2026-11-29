"""Verify exact-head CI failure and every preserved artifact member."""
from pathlib import Path, PurePosixPath
import hashlib, io, json, re, struct, tarfile, zipfile, zlib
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
head = 'b1b94c79aa7fdedbff20f3deb73b521c222ebb49'
base = 'a2caa9df24cdfaac5f54ee59ff61696b3de8bdfb'
merge = '87714f686129b7d399ee2122e22eec4ee4c036d7'
tree = '7c0fcfc6c2463d10ca2cdf08785135e0c3289dcd'
pr, run = read('final/pr.json'), read('final/run.json')
assert pr['number'] == 660 and pr['draft'] and not pr['merged']
assert pr['head']['sha'] == head and pr['base']['sha'] == base
assert pr['changed_files'] == 4
assert read('final/head.json')['tree']['sha'] == tree
assert [x['sha'] for x in read('final/head.json')['parents']] == [base]
m = read('final/merge.json')
assert m['sha'] == merge and m['tree']['sha'] == tree
assert [x['sha'] for x in m['parents']] == [base, head]
assert run['id'] == 46251577416 and run['head_sha'] == head
assert run['event'] == 'pull_request' and run['run_attempt'] == 1
assert run['status'] == 'completed' and run['conclusion'] == 'failure'
jobs = read('final/jobs.json')['jobs']; assert len(jobs) == 1
job = jobs[0]; assert job['id'] == 141310761899 and job['conclusion'] == 'failure'
steps = {s['number']: s for s in job['steps']}
assert steps[12]['conclusion'] == 'failure'
assert steps[13]['conclusion'] == 'skipped'
assert steps[16]['conclusion'] == steps[17]['conclusion'] == 'skipped'
log = data['job.log'].decode().replace('\\u001b', '\x1b')
log = re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', log)
assert 'Tested checkout: '+merge in log
assert 'PR head in tested merge: '+head in log
assert re.search(r'Tests\s+1 failed\s*\|\s*1654 passed\s*\|\s*45 skipped', log)
assert 'Error: visible-text: native/capture channel 37: 255, expected 231' in log
fails = [line for line in log.splitlines() if ' FAIL ' in line]
assert len(fails) == 1 and 'chromium' in fails[0] and 'visible-text' in fails[0]
assert not re.search(r'> html-to-image@[^\n]+ test:browser:source\n', log)
artifact = read('final/artifacts.json')['artifacts'][0]
blob = data['playwright-report.zip']
assert artifact['id'] == 15305798063 and artifact['workflow_run']['head_sha'] == head
assert len(blob) == artifact['size_in_bytes']
assert 'sha256:'+hashlib.sha256(blob).hexdigest() == artifact['digest']
with zipfile.ZipFile(io.BytesIO(blob)) as z:
    assert z.testzip() is None
    entries = [{'path': i.filename, 'bytes': i.file_size,
                'sha256': hashlib.sha256(z.read(i)).hexdigest()}
               for i in z.infolist() if not i.is_dir()]
    assert entries == read('zip-members.json')
def png(b):
 assert b[:8]==b'\x89PNG\r\n\x1a\n';offset=8;compressed=b'';width=height=channels=None;ended=False
 while offset<len(b):
  length=struct.unpack('>I',b[offset:offset+4])[0];tag=b[offset+4:offset+8];data=b[offset+8:offset+8+length];crc=struct.unpack('>I',b[offset+8+length:offset+12+length])[0];assert zlib.crc32(tag+data)&0xffffffff==crc
  if tag==b'IHDR':
   width,height,depth,kind,compression,filtering,interlace=struct.unpack('>IIBBBBB',data);assert width > 0 and height > 0 and depth==8 and kind in [2,6] and compression==filtering==interlace==0;channels=3 if kind==2 else 4
  elif tag==b'IDAT':compressed+=data
  elif tag==b'IEND':ended=True;break
  offset+=length+12
 assert ended and channels;raw=zlib.decompress(compressed);stride=width*channels;assert len(raw)==height*(stride+1)
 previous=bytearray(stride);pixels=[]
 def paeth(a,b,c):
  p=a+b-c;d=[abs(p-a),abs(p-b),abs(p-c)];return [a,b,c][d.index(min(d))]
 for y in range(height):
  start=y*(stride+1);method=raw[start];assert method<=4;row=bytearray(raw[start+1:start+stride+1])
  for i in range(stride):
   left=row[i-channels] if i>=channels else 0;up=previous[i];corner=previous[i-channels] if i>=channels else 0
   value=[0,left,up,(left+up)//2,paeth(left,up,corner)][method];row[i]=(row[i]+value)&255
  for i in range(0,stride,channels):pixels.extend(row[i:i+channels]);pixels.extend([255] if channels==3 else [])
  previous=row
 return bytes(pixels)

new_cases = [line for line in log.splitlines() if 'native-scroll-existing-target.test.ts (5 tests)' in line]
assert len(new_cases) == 3 and all('✓' in line for line in new_cases)
with zipfile.ZipFile(io.BytesIO(blob)) as z:
    for name in z.namelist():
        if name.endswith('.png'): png(z.read(name))
    for kind, count in [('native-visible-text',214),('gutter',22)]:
        stem='.vitest/attachments/scrollbar-box/chromium-'+kind
        native=png(z.read(stem+'-native.png')); actual=png(z.read(stem+'-capture.png'))
        assert len(native)==len(actual)
        assert sum(a!=b for a,b in zip(native,actual))==count
        assert json.loads(z.read(stem+'.json'))['nativeDifferentChannels']==count
        if kind=='native-visible-text': assert native[37]==231 and actual[37]==255

print(json.dumps({'verified': True, 'head': head, 'run': run['id'],
                  'conclusion': 'failure', 'coverage': {'passed':1654,'failed':1,'skipped':45},
                  'explicitSourceExecuted': False, 'packageExecuted': False,
                  'archiveMembers': len(data), 'zipMembers': len(entries)}))
