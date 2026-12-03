#!/usr/bin/env python3
"""Verify the fixed evidence archive with the Python standard library only.
Never execute any archived code or launch a browser.
"""
import hashlib, json, pathlib, sys, tarfile, tempfile, struct, zlib

HERE = pathlib.Path(__file__).resolve().parent
SHA = lambda data: hashlib.sha256(data).hexdigest()
EXPECTED_SVG = '0d1ff79c66a584f82b097a67cf227c8ae61d132d9db0b4cc69f858abb9a7eadb'
EXPECTED_NATIVE = 'bba11636fce89417704ab42a3cc1828ec2e41d71cc981cbd1963e73be86d60d2'
EXPECTED_UMD = '0e467be8c2a91089c5e1c02e963152c77e1d92f4243fb1fad6cb418f0d26e415'

def png(data):
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    offset = 8; chunks = []; header = None; ended = False
    while offset < len(data):
        length = struct.unpack('>I', data[offset:offset+4])[0]
        kind = data[offset+4:offset+8]
        payload = data[offset+8:offset+8+length]
        crc = struct.unpack('>I', data[offset+8+length:offset+12+length])[0]
        assert zlib.crc32(kind+payload) & 0xffffffff == crc
        if kind == b'IHDR': header = struct.unpack('>IIBBBBB', payload)
        if kind == b'IDAT': chunks.append(payload)
        offset += length + 12
        if kind == b'IEND': ended = True; break
    assert ended and offset == len(data)
    width, height, depth, color, compression, method, interlace = header
    assert depth == 8 and color in (2, 6) and compression == method == interlace == 0
    channels = 3 if color == 2 else 4; stride = width * channels
    raw = zlib.decompress(b''.join(chunks)); assert len(raw) == height * (stride+1)
    previous = bytearray(stride); rgba = bytearray()
    def paeth(a,b,c):
        value = a+b-c; distances = [abs(value-a),abs(value-b),abs(value-c)]
        return (a,b,c)[distances.index(min(distances))]
    for y in range(height):
        row_start=y*(stride+1); mode=raw[row_start]; assert 0 <= mode <= 4
        row=bytearray(raw[row_start+1:row_start+1+stride])
        for x in range(stride):
            a=row[x-channels] if x>=channels else 0; b=previous[x]; c=previous[x-channels] if x>=channels else 0
            row[x]=(row[x]+(0,a,b,(a+b)//2,paeth(a,b,c))[mode]) & 255
        for x in range(width):
            pixel=row[x*channels:(x+1)*channels]
            rgba.extend(pixel if channels==4 else pixel+b'\xff')
        previous=row
    return width,height,bytes(rgba)

def stats(actual,native):
    assert len(actual)==len(native)==160*80*4
    channels=sum(a!=b for a,b in zip(actual,native)); pixels=0; changed=[]
    counts={'blue':0,'red':0,'transparent':0,'other':0}
    for pixel in range(160*80):
        a=actual[pixel*4:pixel*4+4]; b=native[pixel*4:pixel*4+4]
        if a!=b: pixels+=1; changed.append((pixel%160,pixel//160))
        if a==b'\x00\x00\xff\xff':counts['blue']+=1
        elif a==b'\xff\x00\x00\xff':counts['red']+=1
        elif a[3]==0:counts['transparent']+=1
        else:counts['other']+=1
    bounds=None
    if changed:
        xs,ys=zip(*changed);bounds={'x':min(xs),'y':min(ys),'width':max(xs)-min(xs)+1,'height':max(ys)-min(ys)+1}
    return {'differentChannels':channels,'differentPixels':pixels,'differenceBounds':bounds,**counts}

def check_tree(data):
    result={};offset=0
    while offset<len(data):
        blank=data.index(b' ',offset);zero=data.index(b'\0',blank)
        mode=data[offset:blank].decode();name=data[blank+1:zero].decode();oid=data[zero+1:zero+21].hex()
        assert len(oid)==40 and name not in result
        result[name]=(mode,oid);offset=zero+21
    assert offset==len(data)
    return result

def verify(folder):
    folder=pathlib.Path(folder);index=json.loads((folder/'index.json').read_text());summary=json.loads((folder/'summary.json').read_text())
    archive=(folder/'raw.tar.gz').read_bytes()
    assert SHA(archive)==index['archive']['sha256'] and len(archive)==index['archive']['size']
    assert SHA((folder/'verify.py').read_bytes())==index['verifierSHA256']
    assert summary['indexSHA256']==SHA((folder/'index.json').read_bytes())
    assert summary['archiveSHA256']==SHA(archive)
    expected={row['path']:row for row in index['files']};assert len(expected)==index['memberCount']
    with tempfile.TemporaryDirectory(prefix='root659-evidence-') as destination:
        root=pathlib.Path(destination)
        with tarfile.open(folder/'raw.tar.gz','r:gz') as tar:
            members=tar.getmembers();assert len(members)==len(expected)
            seen=set()
            for member in members:
                path=pathlib.PurePosixPath(member.name)
                assert member.isfile() and not path.is_absolute() and '..' not in path.parts and '\\' not in member.name
                assert member.name in expected and member.name not in seen;seen.add(member.name)
                raw=tar.extractfile(member).read(); row=expected[member.name]
                assert len(raw)==row['size'] and SHA(raw)==row['sha256']
                target=root.joinpath(*path.parts);target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(raw)
        read=lambda name:(root/name).read_bytes()
        load=lambda name:json.loads(read(name))
        source=load('main/source-identity.json');rebuild=load('main/rebuild-identity.json')
        assert source['sourceCommit']=='3753568ad2a7b8fba9e90f00bf13c1f2ba30962b'
        assert source['outerGitHead']=='b4d8e74568791e76045f9f0542d3abd0bd2444c9'
        assert len(source['files'])==38 and source['allArchivedFilesMatchCommit']
        assert source['configDiffB4To375']['empty'] and not rebuild['preservedOldBinary']
        assert rebuild['buildNode']=='v24.11.0' and rebuild['buildExit']==0
        assert read('main/rebuild-375-exit.txt').strip()==b'0'
        assert SHA(read('main/source-375/dist/html-to-image.js'))==EXPECTED_UMD
        assert len(read('main/source-375/dist/html-to-image.js'))==99755
        old_index=load('provenance/old375-index.json')
        assert old_index['memberCount']==990
        assert not [r for r in old_index['files'] if r['sha256']==EXPECTED_SVG or r['size']==21594]
        old_manifest=load('provenance/old375-final-package-inputs-before.json')
        old_entry=next(r for r in old_index['files'] if r['path']=='final-package-inputs-before.json')
        assert SHA(read('provenance/old375-final-package-inputs-before.json'))==old_entry['sha256']
        assert old_manifest['files']['dist/html-to-image.js']=={'size':99755,'sha256':EXPECTED_UMD}
        proof=load('provenance/git-proof.json')
        commit=read('provenance/git/commit.raw')
        assert hashlib.sha1(b'commit '+str(len(commit)).encode()+b'\0'+commit).hexdigest()==source['sourceCommit']
        tree_id=commit.decode().splitlines()[0].split()[1]; trees={}
        for oid in proof['trees']:
            raw=read('provenance/git/'+oid+'.tree')
            assert hashlib.sha1(b'tree '+str(len(raw)).encode()+b'\0'+raw).hexdigest()==oid
            trees[oid]=check_tree(raw)
        for row in source['files']:
            raw=read('main/source-375/'+row['path']);assert len(raw)==row['size'] and SHA(raw)==row['sha256']
            blob=hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest();assert blob==row['gitBlob']
            oid=tree_id
            for component in pathlib.PurePosixPath(row['path']).parts:
                _,oid=trees[oid][component]
            assert oid==blob
        fixture=read('main/source-375/test/browser/fixtures/root-layout.mjs')
        diagnostic=read('main/fixture-375-diagnostic.mjs')
        assert diagnostic==fixture+b'\n// Diagnostic-only export; original fixture bytes above are unchanged.\nexport { createScene }\n'
        main=load('main/run-once/results.json');supp=load('supplement/run-once/results.json')
        assert main['startedAt']=='2026-12-03T22:02:18.466Z' and main['endedAt']=='2026-12-03T22:02:21.387Z'
        assert supp['startedAt']=='2026-12-03T22:10:48.562Z' and supp['endedAt']=='2026-12-03T22:10:49.566Z'
        assert main['cleanup']=={'sourceContextClosed':True,'remainingOwnedContexts':0,'browserConnected':False}
        assert supp['cleanup']=={'remainingOwnedContexts':0,'browserConnected':False}
        assert main['httpRequests']==supp['httpRequests']==[]
        assert main['frozen']['sourceUnchangedAfterNative'] and main['frozen']['sourceUnchangedAfterCapture']
        assert main['frozen']['afterNative']==main['frozen']['afterCapture']==main['source']['html']
        native=read('main/run-once/native.rgba');assert SHA(native)==EXPECTED_NATIVE
        expected_native=b''.join((b'\x00\x00\xff\xff' if 24<=y<=63 else b'\xff\x00\x00\xff')*160 for y in range(80))
        assert native==expected_native and main['nativeOracle']['validNativeOracle']
        all_red=b'\xff\x00\x00\xff'*(160*80)
        visible=b'\0\0\0\0'*(160*24)+b'\0\0\xff\xff'*(160*40)+b'\xff\0\0\xff'*(160*16)
        png_count=0;measurements={}
        cases=[('main','native',native),('main','public-actual',all_red),('main','raw',all_red),('main','roundtrip',all_red),('main','visible',visible),('main','visible-containment',native),('supplement','raw-control',all_red),('supplement','auto-explicit-containment',all_red)]
        for group,name,expected_rgba in cases:
            prefix=group+'/run-once/'+name
            width,height,decoded=png(read(prefix+'.png'));assert (width,height)==(160,80)
            raw=read(prefix+'.rgba');assert decoded==raw==expected_rgba;png_count+=1
            measurements[group+'/'+name]=stats(raw,native)
        public=measurements['main/public-actual']
        for key in ['differentChannels','differentPixels','differenceBounds']:assert public[key]==main['publicActual'][key]
        assert main['publicActual']['apiRasterCalls']==1 and main['publicActual']['internalDrawCount'] is None
        assert main['publicActual']['defaultStabilizationAttemptsBySource']==1
        for group,run,counts in [('main',main,[12800,12800,7680,0]),('supplement',supp,[12800,12800])]:
            assert len(run['routes'])==len(counts)
            for record,count in zip(run['routes'],counts):
                assert record['status']=='measured' and record['differentChannels']==count
                assert record['drawCount']==1 and record['contextClosed'] and record['attachedImages']==0
                assert record['crossOrigin']=='anonymous' and record['decoding']=='sync'
                attributes=record.get('contextAttributes')
                assert attributes is None or isinstance(attributes,dict)
                if attributes and 'alpha' in attributes: assert attributes['alpha'] is True
                assert measurements[group+'/'+record['mode']]['differentChannels']==count
        svg=read('main/run-once/frozen.svg');assert len(svg)==21594 and SHA(svg)==EXPECTED_SVG
        assert svg==read('main/run-once/raw.svg')==read('main/run-once/roundtrip.svg')==read('supplement/inputs/frozen.svg')==read('supplement/run-once/raw-control.svg')
        assert read('main/run-once/frozen.url.txt')==read('main/run-once/raw.url.txt')==read('main/run-once/roundtrip.url.txt')==read('supplement/inputs/frozen.url.txt')==read('supplement/run-once/raw-control.url.txt')
        def declarations(rows):return {name:(value,priority) for name,value,priority in rows}
        for delta in main['variantDeclarations']:
            before=declarations(delta['before']);after=declarations(delta['after']);mode=delta['mode']
            allowed=[] if mode=='roundtrip' else ['content-visibility'] if mode=='visible' else ['content-visibility','contain']
            assert {k:v for k,v in before.items() if k not in allowed}=={k:v for k,v in after.items() if k not in allowed}
            assert before['content-visibility'][0]=='auto'
            assert after['content-visibility'][0]==('auto' if mode=='roundtrip' else 'visible')
            if mode=='visible-containment':assert after['contain'][0]=='layout style paint'
        delta=supp['routes'][1]['declarationDelta'];before=declarations(delta['before']);after=declarations(delta['after'])
        assert before['content-visibility']==after['content-visibility'] and after['content-visibility'][0]=='auto'
        assert after['contain'][0]=='layout style paint'
        assert {k:v for k,v in before.items() if k!='contain'}=={k:v for k,v in after.items() if k!='contain'}
        driver=read('main/probe.mjs');supp_driver=read('supplement/probe.mjs')
        assert SHA(driver)=='8c7a973da8526ee0caa8dcaa599b65b1194f952c330560b8b6108d9a378713f6'
        assert SHA(supp_driver)=='c589a31aada1cb3d0604e956a420db1552031cd23856ce53d1ea027a66115003'
        text=driver.decode();start=text.index('async (url) => {',text.index('const result = await page.evaluate(async (url) =>'));end=text.index('}, input.url)',start)+1
        callback=text[start:end].encode();assert callback==read('supplement/draw-once-original-callback.txt')
        assert callback.decode()==supp_driver.decode().split('const drawOnce = ',1)[1].split('\nif (sha(drawOnce.toString())',1)[0]
        assert SHA(callback)=='e2e07493e9760347f38d0439aedd596bf4254671f7b0e6491d259db1894f579d'
        assert b"canvas.getContext('2d')" in callback and b'alpha: false' not in callback
        assert summary['originalRunFileCounts']=={'main':24,'supplement':9}
        assert len([p for p in expected if p.startswith('main/run-once/')])==24
        assert len([p for p in expected if p.startswith('supplement/run-once/')])==9
        return {'verified':True,'archiveMembers':len(expected),'sourceFilesProvenTo375Commit':38,'PNGAndRawRGBAPairs':png_count,'measurements':measurements,'contextsClosed':7,'browserConnectionsAfterClose':False,'archivedCodeExecuted':False,'old22Recovered':False,'contextAlphaReadback':'not present in original contextAttributes records; default options verified from driver, not reported as runtime readback'}

if __name__=='__main__':
    print(json.dumps(verify(sys.argv[1] if len(sys.argv)>1 else HERE),indent=2))
