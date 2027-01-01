import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
const window={},document={getElementById:()=>null};
const context={window,document,TextEncoder,Uint8Array,Uint32Array,DataView};
for(const name of ['album.js','b-sides.js','c-sides.js','album-download.js'])runInNewContext(readFileSync(new URL('../'+name,import.meta.url),'utf8'),context);
const {archiveEntries,writeZip}=window.AlbumDownload;
test('download contains 21 primary, 21 B, 9 C, no voice clips',()=>{
 const entries=archiveEntries(window.ALBUM,window.ALBUM_B_SIDES,window.ALBUM_C_SIDES);
 assert.equal(entries.length,51);
 assert.equal(entries.filter(e=>!e.name.includes('/')).length,21);
 assert.equal(entries.filter(e=>e.name.startsWith('B/')).length,21);
 assert.equal(entries.filter(e=>e.name.startsWith('C/')).length,9);
 assert.ok(entries.every(e=>!e.audio.endsWith('.wav')));
 const dog=entries.find(e=>e.name==='02 - Dogtushya.flac');assert.equal(dog.parts.length,6);assert.equal(dog.audio,'media/4 - Dogtushya.flac');
 assert.equal(new Set(entries.map(e=>e.name)).size,51);
});
test('streamed ZIP opens with an independent unzip implementation and has correct contents',async()=>{
 const entries=[{name:'01 - Primary.flac',audio:'main'},{name:'B/01 - Primary.opus',audio:'b'},{name:'C/02 - Café.opus',audio:'c'}];
 const chunks=[],progress=[];
 await writeZip(entries,c=>chunks.push(Buffer.from(c)),async path=>new Response('audio-'+path),(n,total)=>progress.push([n,total]));
 const dir=mkdtempSync(join(tmpdir(),'album-zip-'));
 try{
  const zip=join(dir,'album.zip');writeFileSync(zip,Buffer.concat(chunks));
  const check=spawnSync('python',['-c','import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert z.read("01 - Primary.flac")==b"audio-main"; assert z.read("B/01 - Primary.opus")==b"audio-b"; assert z.read("C/02 - Café.opus")==b"audio-c"; assert len(z.namelist())==3',zip],{encoding:'utf8'});
  assert.equal(check.status,0,check.stderr);assert.equal(progress.at(-1)[0],3);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('a failed file fetch aborts ZIP generation rather than silently omitting it',async()=>{
 await assert.rejects(writeZip([{name:'x',audio:'x'}],()=>{},async()=>new Response('missing',{status:404})),/Could not download/);
});

test('full actual album ZIP has all recordings byte-for-byte', {skip:!process.env.FULL_ALBUM_TEST}, async()=>{
 const {createReadStream,createWriteStream}=await import('node:fs');
 const {Readable}=await import('node:stream');
 const {once}=await import('node:events');
 const {fileURLToPath}=await import('node:url');
 const entries=archiveEntries(window.ALBUM,window.ALBUM_B_SIDES,window.ALBUM_C_SIDES);
 const root=fileURLToPath(new URL('../',import.meta.url)),dir=mkdtempSync(join(tmpdir(),'full-album-')),zip=join(dir,'album.zip');
 const out=createWriteStream(zip);
 try{
  await writeZip(entries,async chunk=>{if(!out.write(chunk))await once(out,'drain');},async path=>new Response(Readable.toWeb(createReadStream(join(root,path)))));
  out.end();await once(out,'finish');
  const check=spawnSync('python',['-c',`import sys,zipfile,json,hashlib,os
with zipfile.ZipFile(sys.argv[1]) as z:
 entries=json.loads(sys.argv[2])
 assert len(entries)==len(z.namelist())==51
 for e in entries:
  with z.open(e["name"]) as f:
   digest=hashlib.sha256()
   for part in e.get("parts") or [e["audio"]]:
    with open(os.path.join(sys.argv[3],part),"rb") as src:
     for chunk in iter(lambda:src.read(1024*1024),b""): digest.update(chunk)
   assert hashlib.file_digest(f,"sha256").digest()==digest.digest(),e["name"]
   if e.get("parts"): assert digest.hexdigest()=="1935a747e86f59933141ca969fd15a47f8aa48622307d3a317b8238bff6f132b"
 print("Verified ZIP:",len(entries),"recordings",os.path.getsize(sys.argv[1]),"bytes")
`,zip,JSON.stringify(entries),root],{encoding:'utf8'});
  assert.equal(check.status,0,check.stderr);console.log(check.stdout.trim());
 }finally{out.destroy();rmSync(dir,{recursive:true,force:true});}
});
