import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';

const read = name => readFileSync(new URL('../'+name,import.meta.url),'utf8');
function node(tag='div'){
 const n={tag,children:[],attrs:{},textContent:'',hidden:false,disabled:false,style:{},
  classList:{toggle(){}},append(...xs){this.children.push(...xs)},replaceChildren(...xs){this.children=xs},
  setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this[k];delete this.attrs[k]},scrollIntoView(){}};
 return n;
}

function player(){
 const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,node());return elements.get(id)};
 const audio=get('audio');
 Object.assign(audio,{paused:true,currentTime:0,duration:NaN,load(){this.currentTime=0},pause(){this.paused=true;this.onpause?.()},play(){this.paused=false;this.onplay?.();return Promise.resolve()}});
 const window={},document={getElementById:get,createElement:node,createTextNode:s=>({textContent:s}),querySelector:()=>node('h1')};
 const context={window,document,requestAnimationFrame:()=>1,console};
 for(const script of ['album.js','b-sides.js','c-sides.js','player.js'])runInNewContext(read(script),context,{filename:script});
 const rows=()=>get('tracks').children;
 const a=seq=>rows()[seq*2-1].children[1];
 const b=seq=>rows()[seq*2-1].children[2];
 const c=seq=>rows()[seq*2-1].children[3];
 return {window,get,audio,rows,a,b,c};
}

test('exact twenty-one B-side files, UID mapping, checksums and independent lyrics',()=>{
 const {window}=player(),sides=window.ALBUM_B_SIDES;
 assert.deepEqual(Object.keys(sides).map(Number),[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21]);
 const uids=new Set();
 for(const [seq,t] of Object.entries(sides)){
  assert.equal(t.title,window.ALBUM.tracks[Number(seq)*2-1].title);
  assert.match(t.uid,/^[0-9a-f]{64}$/);uids.add(t.uid);
  assert.ok(t.lyrics.length>0);assert.ok(t.duration>0);
  const file=readFileSync(new URL('../'+t.audio,import.meta.url));
  assert.equal(createHash('sha256').update(file).digest('hex'),t.media_sha256);
  for(const w of t.words)if(w.start!==null)assert.ok(w.start>=0&&w.start<w.end&&w.end<=t.duration+.05);
 }
 assert.equal(uids.size,21);
 assert.ok(Object.values(sides).filter(t=>t.words.length).length>=4);
 assert.notEqual(sides[19].lyrics,window.ALBUM.tracks[37].lyrics);
});

test('21 triple-control positions, missing variants disabled, main sequence unchanged',()=>{
 const p=player();
 assert.equal(p.rows().length,42);
 assert.equal(p.rows().filter(r=>r.children.length===4).length,21);
 assert.equal(p.rows().filter(r=>r.children.length===4&&!r.children[1].disabled).length,21);
 assert.equal(p.rows().filter(r=>r.children.length===4&&!r.children[2].disabled).length,21);
 assert.equal(p.b(13).disabled,false);
 assert.equal(p.rows().filter(r=>r.children.length===4&&!r.children[3].disabled).length,9);
 assert.equal(decodeURI(p.audio.src).split("?")[0],'media/1 - Intro.wav');
 p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],p.window.ALBUM.tracks[1].audio);
 p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],p.window.ALBUM.tracks[2].audio);
});

test('B-mode switches, plays next available B-side, uses independent lyrics, and returns to A',()=>{
 const p=player();
 p.b(4).onclick();
 assert.equal(decodeURI(p.audio.src).split("?")[0],'media/b-sides/04.opus');
 assert.equal(p.b(4).attrs['aria-pressed'],'true');
 assert.equal(p.b(4).children[0].textContent,'B');
 assert.ok(!p.get('lyrics').children.some(n=>n.className==='empty'),'no B-side timing notice');
 p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],p.window.ALBUM.tracks[8].audio);
 assert.equal(p.get('masterB').attrs['aria-pressed'],'true');
 p.audio.onended();
 assert.equal(decodeURI(p.audio.src).split("?")[0],'media/b-sides/05.opus');
 assert.equal(p.b(5).attrs['aria-pressed'],'true');
 assert.equal(p.b(4).attrs['aria-pressed'],'false');
 p.get('prev').onclick();assert.equal(decodeURI(p.audio.src).split("?")[0],p.window.ALBUM.tracks[8].audio);
 p.get('prev').onclick();assert.equal(decodeURI(p.audio.src).split("?")[0],'media/b-sides/04.opus');
 p.a(4).onclick();assert.equal(decodeURI(p.audio.src).split("?")[0],p.window.ALBUM.tracks[7].audio);
 assert.equal(p.b(4).attrs['aria-pressed'],'false');
 p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],p.window.ALBUM.tracks[8].audio);
});

test('B-side sequence includes newly available song 13',()=>{
 const p=player();p.b(12).onclick();p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],p.window.ALBUM.tracks[24].audio);p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],'media/b-sides/13.opus');
 p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],p.window.ALBUM.tracks[26].audio);p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],'media/b-sides/14.opus');
});
test('B-side last song completes without accidentally switching to A-side',()=>{
 const p=player();p.b(21).onclick();assert.equal(p.get('next').disabled,true);
 p.audio.onended();assert.equal(p.get('status').textContent,'Album complete');
 assert.equal(decodeURI(p.audio.src).split("?")[0],'media/b-sides/21.opus');
 p.a(21).onclick();assert.equal(decodeURI(p.audio.src).split("?")[0],p.window.ALBUM.tracks[41].audio);
});

test('C-side exact UID, media checksum, independent lyrics, and mode transitions',()=>{
 const p=player(),sides=p.window.ALBUM_C_SIDES,v=sides[15];
 assert.deepEqual(Object.keys(sides),['1','2','9','10','11','13','15','19','20']);
 for(const t of Object.values(sides)){assert.equal(createHash('sha256').update(readFileSync(new URL('../'+t.audio,import.meta.url))).digest('hex'),t.media_sha256);assert.ok(t.lyrics.length>0);}
 assert.equal(v.uid,'d1f6b577217d013ad6bee9c1300c94d586a6293b42a979329588a1db613ec369');
 assert.equal(v.title,p.window.ALBUM.tracks[29].title);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../'+v.audio,import.meta.url))).digest('hex'),v.media_sha256);
 assert.ok(v.lyrics.length>0);
 p.b(15).onclick();p.c(15).onclick();
 assert.equal(decodeURI(p.audio.src).split("?")[0],'media/c-sides/15.opus');
 assert.equal(p.c(15).attrs['aria-pressed'],'true');
 assert.equal(p.b(15).attrs['aria-pressed'],'false');
 assert.equal(p.get('lyrics').children[0].textContent,v.lyrics);
 assert.equal(p.get('next').disabled,false);assert.equal(p.get('prev').disabled,false);
 p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],p.window.ALBUM.tracks[36].audio);p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],'media/c-sides/19.opus');
 p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],p.window.ALBUM.tracks[38].audio);p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],'media/c-sides/20.opus');
 p.audio.onended();assert.equal(p.get('status').textContent,'Album complete');
 p.b(15).onclick();assert.equal(decodeURI(p.audio.src).split("?")[0],'media/b-sides/15.opus');
 p.c(15).onclick();p.a(15).onclick();assert.equal(decodeURI(p.audio.src).split("?")[0],p.window.ALBUM.tracks[29].audio);
});


test('A shuffle skips narration, plays every primary song once before reshuffling',()=>{
 const p=player();p.get('shuffle').onclick();
 assert.equal(p.get('shuffle').attrs['data-mode'],'1');
 assert.equal(p.get('shuffleScope').textContent,'A');
 const primary=new Set(p.window.ALBUM.tracks.filter(t=>t.kind==='song').map(t=>t.audio));
 const seen=new Set();
 for(let i=0;i<21;i++){const src=decodeURI(p.audio.src).split("?")[0];assert.ok(primary.has(src));assert.ok(!seen.has(src));seen.add(src);if(i<20)p.audio.onended();}
 assert.equal(seen.size,21);
 const last=decodeURI(p.audio.src).split("?")[0];p.audio.onended();assert.notEqual(decodeURI(p.audio.src).split("?")[0],last);
});

test('B and C shuffle stay within selected side; all shuffle covers every variant, then sequential resumes',()=>{
 const p=player();p.b(10).onclick();p.get('shuffle').onclick();
 const seenB=new Set();for(let i=0;i<21;i++){const src=decodeURI(p.audio.src).split("?")[0];assert.match(src,/media\/b-sides\//);assert.ok(!seenB.has(src));seenB.add(src);if(i<20)p.audio.onended();}
 p.c(10).onclick();assert.equal(p.get('shuffleScope').textContent,'C');
 const seenC=new Set();for(let i=0;i<9;i++){const src=decodeURI(p.audio.src).split("?")[0];assert.match(src,/media\/c-sides\//);assert.ok(!seenC.has(src));seenC.add(src);if(i<8)p.audio.onended();}
 p.get('shuffle').onclick();assert.equal(p.get('shuffleScope').textContent,'ABC');
 const expected=new Set([...p.window.ALBUM.tracks.filter(t=>t.kind==='song'),...Object.values(p.window.ALBUM_B_SIDES),...Object.values(p.window.ALBUM_C_SIDES)].map(t=>t.audio));
 const seen=new Set();for(let i=0;i<51;i++){const src=decodeURI(p.audio.src).split("?")[0];assert.ok(expected.has(src));assert.ok(!seen.has(src));seen.add(src);if(i<50)p.audio.onended();}
 assert.equal(seen.size,51);
 const last=decodeURI(p.audio.src).split("?")[0];p.get('prev').onclick();assert.notEqual(decodeURI(p.audio.src).split("?")[0],last);p.get('next').onclick();assert.equal(decodeURI(p.audio.src).split("?")[0],last);
 p.get('shuffle').onclick();assert.equal(p.get('shuffle').attrs['data-mode'],'0');
 p.c(1).onclick();
 p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],p.window.ALBUM.tracks[2].audio);p.audio.onended();assert.equal(decodeURI(p.audio.src).split("?")[0],'media/c-sides/02.opus');
});

test('exact replacement UID mapping, source hashes and stale alignment cleared',()=>{
 const p=player(),a=p.window.ALBUM.tracks[3],b=p.window.ALBUM_B_SIDES,c=p.window.ALBUM_C_SIDES;
 const pairs=[[a,'b0edfe3aa6581fedfdc377cf517adb7f027e370ed44f8885beb8ab59d1c9e9ad'],[c[2],'b97ef780c59e251ff0fa717167519a984d1cdfc346622c4363947beb6ce40c22'],[b[9],'008e283359708d403dc61e864abba2030507084db5a26aaf60d4ef101c18bda9'],[c[11],'78982e8fa5a039f55dfdd7628b6fad588ccc142162ebd102a5021a31b38549bc'],[b[13],'f81388e23a283e2c2087a4f4053e2bfa159a0c01a8c29b8c3ea2fad9f627b91b'],[c[13],'66b368ddcae1f0f25c4a63749d991c9c2450a0a5f386a35cf9552220043fe59e'],[c[15],'d1f6b577217d013ad6bee9c1300c94d586a6293b42a979329588a1db613ec369']];
 for(const [t,id] of pairs){assert.equal(t.uid,id);assert.equal(t.cacheVersion,id.slice(0,12));assert.ok(t.lyrics.length);assert.equal(createHash('sha256').update(readFileSync(new URL('../'+t.audio,import.meta.url))).digest('hex'),t.media_sha256);}
 assert.equal(a.words.length,0);
 p.rows()[3].children[0].onclick();assert.ok(p.audio.src.endsWith('?v='+a.cacheVersion));
});

test('GBR Original appears only under the six requested song numbers',()=>{
 const p=player(),tagged=[];
 for(let i=1;i<=21;i++){const name=p.rows()[i*2-1].children[0].children[1];if(name.children.some(n=>n.textContent==='GBR Original'))tagged.push(i);}
 assert.deepEqual(tagged,[2,6,8,10,12,14]);
});
test('master side follows row choices, preserves shared narration and switches the current song',()=>{
 const p=player(),src=()=>decodeURI(p.audio.src).split('?')[0];
 assert.equal(p.get('masterA').attrs['aria-pressed'],'true');
 p.get('masterB').onclick();assert.equal(src(),p.window.ALBUM.tracks[0].audio);assert.equal(p.audio.paused,true);
 p.audio.onended();assert.equal(src(),'media/b-sides/01.opus');
 assert.equal(p.b(1).attrs['aria-pressed'],'true');
 p.get('masterC').onclick();assert.equal(src(),'media/c-sides/01.opus');assert.equal(p.get('masterC').attrs['aria-pressed'],'true');
 p.a(1).onclick();assert.equal(src(),p.window.ALBUM.tracks[1].audio);assert.equal(p.a(1).attrs['aria-pressed'],'true');assert.equal(p.get('masterA').attrs['aria-pressed'],'true');
 p.a(3).onclick();p.get('masterC').onclick();assert.equal(src(),p.window.ALBUM.tracks[16].audio);
 p.audio.onended();assert.equal(src(),'media/c-sides/09.opus');
 p.c(9).onclick();assert.equal(src(),'media/c-sides/09.opus');
});
