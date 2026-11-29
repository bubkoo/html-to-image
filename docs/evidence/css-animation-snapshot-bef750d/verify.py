#!/usr/bin/env python3
from pathlib import Path
import tempfile,tarfile,hashlib,json,importlib.util,re
P=Path(__file__).resolve().parent
index=json.loads((P/'index.json').read_text());summary=json.loads((P/'summary.json').read_text())
assert hashlib.sha256((P/'index.json').read_bytes()).hexdigest()==summary['indexSHA256']
assert hashlib.sha256((P/index['archive']).read_bytes()).hexdigest()==index['archiveSHA256']==summary['archiveSHA256']
with tempfile.TemporaryDirectory(prefix='animation-661-verify-')as tmp:
 root=Path(tmp)
 with tarfile.open(P/index['archive'],'r:gz')as archive:
  members=archive.getmembers();assert len(members)==len(index['payloadFiles'])
  for member in members:
   assert member.isfile() and not member.name.startswith('/') and '..' not in Path(member.name).parts
   destination=root/member.name;destination.parent.mkdir(parents=True,exist_ok=True);destination.write_bytes(archive.extractfile(member).read())
 data=root/index['prefix']
 for entry in index['payloadFiles']:
  raw=(data/entry['path']).read_bytes();assert len(raw)==entry['bytes'] and hashlib.sha256(raw).hexdigest()==entry['sha256'],entry['path']
 spec=importlib.util.spec_from_file_location('owned_png',data/'png.py');module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
 report=json.loads((data/'full42/results.json').read_text());assert len(report['cases'])==42
 extra={'source-important-callback-delay','native-duration-callback-duration','native-duration-same-css-rewrite'};counts={'original':[0,0,0],'extra':[0,0,0]}
 for row in report['cases']:
  assert row['complete'] and row['pagesClosed'] and not row['http']
  name=f"{row['engine']}-{row['mode']}";native=module.png(data/'full42'/f'{name}-native.png');assert native[:2]==(40,20)
  group='extra' if row['mode'] in extra else 'original';counts[group][0]+=1
  assert {item['variant']for item in row['outputs']}=={'baseline','candidate'}
  for item in row['outputs']:
   assert item['sourceUnchanged'] and item['draws']==1
   raw=(data/'full42'/f"{name}-{item['variant']}.svg").read_bytes();assert hashlib.sha256(raw).hexdigest()==item['SVGSHA']
   image=module.png(data/'full42'/f"{name}-{item['variant']}.png");assert image[:2]==native[:2]
   difference=sum(a!=b for a,b in zip(native[2],image[2]))
   if item['variant']=='candidate':assert difference==0 and item['privateInstalled'];counts[group][2]+=1
   elif difference==0:counts[group][1]+=1
  assert row['outputs'][0]['links']==row['outputs'][1]['links']
 assert counts=={'original':[33,12,33],'extra':[9,3,9]},counts
 assert all(report['cleanup'][engine]['closed']for engine in ['chromium','firefox','webkit'])
 before=(data/'formal-source-baseline.log').read_text();after=(data/'formal-source-first.log').read_text()
 assert re.search(r'Tests\s+27 failed\s+\|\s+19 passed\s+\|\s+2 skipped',before)
 assert re.search(r'Tests\s+46 passed\s+\|\s+2 skipped',after)
 default=(data/'final-default.log').read_text();assert '1358 passed' in default and '1239 passed' in default
 package=(data/'final-package.log').read_text();assert '166 passed' in package and '2 failed' in package
 for label in ['final-lint','final-build','final-types','final-consumers','final-default','final-package','commit-hooks','push','create-draft']:
  receipt=json.loads((data/(label+'-receipt.json')).read_text());assert receipt['inputCount']==294 and receipt['inputUnchanged']
  assert receipt['exit']==(1 if label=='final-package' else 0)
 identity=json.loads((data/'committed-identity.json').read_text());assert identity['sourceSHA256MatchesMeasurement'] and identity['gitTreeBlobsMatchWorkingInputs'] and identity['compiledUnchangedByHooks']
 assert identity['head']==summary['head'] and identity['parent']==summary['base']
 print(json.dumps({'payloadsVerified':len(index['payloadFiles']),'exactPixels':counts,'formalSame48':'27fail19pass2skip ->46pass2skip','finalDefault':'1358/1239 pass,6skip each','fullPackage':'166pass2fail preserved','identity':identity['head'],'browserRerun':False},indent=2))
