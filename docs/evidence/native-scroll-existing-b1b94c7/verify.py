import argparse,gzip,hashlib,io,json,re,struct,tarfile,zlib
from pathlib import Path
ap=argparse.ArgumentParser();ap.add_argument('--source-root');args=ap.parse_args();p=Path(__file__).resolve().parent
idx=json.loads((p/'sha256-index.json').read_text());sha=lambda b:hashlib.sha256(b).hexdigest()
for name in ['assessment.json','verify.py']:
 assert sha((p/name).read_bytes())==idx['outer'][name],name
archive=p/'raw.tar.gz';assert archive.stat().st_size==idx['archive']['bytes'];assert sha(archive.read_bytes())==idx['archive']['sha256']
expected={r['path']:r for r in idx['members']};data={}
with tarfile.open(archive,'r:gz')as t:
 members=t.getmembers();assert len(members)==len(expected)
 for m in members:
  assert m.isfile()and not m.name.startswith('/')and'..'not in Path(m.name).parts and m.name not in data
  b=t.extractfile(m).read();r=expected[m.name];assert len(b)==r['bytes']and sha(b)==r['sha256'],m.name;data[m.name]=b
assert set(data)==set(expected)
base='payload/native-scroll-existing-anchor-20261129/'
get=lambda n:data[base+n]
getj=lambda n:json.loads(get(n))
a=json.loads((p/'assessment.json').read_text());commit=get('final-full/source-commit.raw');assert hashlib.sha1(b'commit '+str(len(commit)).encode()+b'\0'+commit).hexdigest()==a['head'];assert commit.startswith(('tree '+a['tree']+'\nparent '+a['base']+'\n').encode())
source=getj('final-full/full-input-manifest.json');assert len(source)==304;rows={r['path']:r for r in source}
for r in getj('final-full/source-blob-index.json'):
 b=get('final-full/frozen/'+r['path']);assert sha(b)==r['sha256']==rows[r['path']]['sha256'];assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==r['blobSHA1']
compiled=getj('final-full/compiled-manifest.json');assert len(compiled)==147
for r in compiled:assert sha(get('final-full/built-final/'+r['path']))==r['sha256']
completed=getj('final-full/full-completed.json');assert completed['allInputsUnchanged']and completed['compiledOutputsUnchanged'];assert completed['records'][-1]['exitCode']==1
pr=getj('final-full/package-results.json');assert pr['stats']['expected']==201 and pr['stats']['unexpected']==7 and pr['stats']['skipped']==2 and pr['stats']['flaky']==0
alltests=[];new=[]
def visit(s):
 for spec in s.get('specs',[]):
  for test in spec['tests']:
   alltests.append(test)
   if'existing scroll target'in spec['title']:new.append(test)
 for sub in s.get('suites',[]):visit(sub)
for s in pr['suites']:visit(s)
assert len(alltests)==210 and len(new)==30 and all(t['status']=='expected'for t in new)
assert getj('final-full/stop-attempt-no-signal.json')['signalCount']==0
assert getj('final-full/closed-receipt.json')['playwrightBinaryProcessesRemaining']==[]
assert getj('final-full/commit-receipt.json')['allMeasuredInputsUnchanged']and getj('final-full/commit-receipt.json')['commitFileBytesEqualFrozen']
for name,totals in [('default.log',(39,1616,45)),('source-after-coverage-failure.log',(33,1503,45))]:
 text=re.sub(r'\x1b\[[0-9;]*m','',get('final-full/'+name).decode());assert f'{totals[0]} failed | {totals[1]} passed | {totals[2]} skipped'in text
 assert not any(' FAIL 'in l and'native-scroll-existing-target.test.ts'in l for l in text.splitlines())
cache=getj('final-full/source-vitest-results-cache.json');unit='test/browser-unit/native-scroll-existing-target.test.ts'
for engine in ['chromium','firefox','webkit']:
 row=cache['projects'][engine]['files'][unit];assert row['failed']==False and row['duration']>0
frozenUnit=get('final-full/frozen/'+unit).decode();assert all("'"+kind+"'"in frozenUnit for kind in ['single-scrolled','both-zero','both-scrolled','both-style-identity','both-sibling-font']);assert'test.skip'not in frozenUnit and'test.runIf'not in frozenUnit
def decode(b):
 assert b[:8]==b'\x89PNG\r\n\x1a\n';offset=8;packed=b''
 while offset<len(b):
  n=struct.unpack('>I',b[offset:offset+4])[0];kind=b[offset+4:offset+8];chunk=b[offset+8:offset+8+n];assert zlib.crc32(kind+chunk)&0xffffffff==struct.unpack('>I',b[offset+8+n:offset+12+n])[0]
  if kind==b'IHDR':w,h,depth,color,comp,fil,inter=struct.unpack('>IIBBBBB',chunk);assert depth==8 and color in (2,6)and inter==0
  if kind==b'IDAT':packed+=chunk
  offset+=12+n
 raw=zlib.decompress(packed);channels=4 if color==6 else 3;stride=w*channels;prior=[0]*stride;pixels=[]
 def paeth(aa,bb,cc):
  value=aa+bb-cc;da,db,dc=abs(value-aa),abs(value-bb),abs(value-cc)
  return aa if da<=db and da<=dc else bb if db<=dc else cc
 for y in range(h):
  f=raw[y*(stride+1)];row=list(raw[y*(stride+1)+1:(y+1)*(stride+1)])
  for x in range(stride):
   aa=row[x-channels]if x>=channels else 0;bb=prior[x];cc=prior[x-channels]if x>=channels else 0
   row[x]=(row[x]+[0,aa,bb,(aa+bb)//2,paeth(aa,bb,cc)][f])&255
  for x in range(w):pixels.extend(row[x*channels:x*channels+channels]+([]if channels==4 else[255]))
  prior=row
 return w,h,pixels
pair=getj('pixel-pair/results.json');assert len(pair['cases'])==18
for r in pair['cases']:
 stem='pixel-pair/'+r['engine']+'-'+r['phase']+'-'+r['kind'];nw,nh,n=decode(get(stem+'-native.png'));cw,ch,c=decode(get(stem+'-capture.png'));assert(nw,nh)==(cw,ch);diff=sum(aa!=bb for aa,bb in zip(n,c));assert diff==r['result']['differentChannels'];assert diff==0 if r['phase']=='candidate'or r['kind']!='both-scrolled'else diff>0
negative=getj('style-identity/results.json');assert len(negative['cases'])==6
for r in negative['cases']:
 stem='style-identity/'+r['engine']+'-'+r['phase'];nw,nh,n=decode(get(stem+'-native.png'));cw,ch,c=decode(get(stem+'-capture.png'));assert(nw,nh)==(cw,ch);assert sum(aa!=bb for aa,bb in zip(n,c))==r['result']['differentChannels'];nc=sum(n[i:i+4]==[0,255,255,255]for i in range(0,len(n),4));cc=sum(c[i:i+4]==[0,255,255,255]for i in range(0,len(c),4));assert nc==0;assert cc>0 if r['phase']=='candidate'else cc==0
assert sha(get('style-identity/executed-fixture.mjs'))==negative['fixtureSHA256']
for version,count in [('identity-fixed-v2',21),('identity-fixed-v3',27)]:
 prefix=base+version+'/candidate-attachments/';files=[n for n in data if n.startswith(prefix)];assert len(files)==count
 for n in files:assert data[n]==data[n.replace('/candidate-attachments/','/before-attachments/')]
source_checked=False
if args.source_root:
 root=Path(args.source_root)
 for r in source:assert sha((root/r['path']).read_bytes())==r['sha256'],r['path']
 source_checked=True
print(json.dumps({'verifiedMembers':len(data),'archiveSHA256':idx['archive']['sha256'],'head':a['head'],'compiledFiles':147,'newFinalPackageTests':30,'initialPairedPixels':18,'styleNegativePixels':6,'staleCopiesExplicitlyChecked':48,'source304RecheckedLocally':source_checked,'fullPackage':{'passed':201,'failed':7,'skipped':2},'status':'verified; full gates remain failing'},indent=2))
