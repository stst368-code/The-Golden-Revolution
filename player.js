(()=>{'use strict';
const $=id=>document.getElementById(id),data=window.ALBUM||{},tracks=Array.isArray(data.tracks)?data.tracks:[],audio=$('audio'),list=$('tracks'),lyrics=$('lyrics');
const sides={B:window.ALBUM_B_SIDES||{},C:window.ALBUM_C_SIDES||{}},songNumbers=[];let songNumber=0;
tracks.forEach((t,i)=>{songNumbers[i]=t.kind==='song'?++songNumber:null;});
const sideAt=(i,which=side)=>{const variant=sides[which]?.[songNumbers[i]];return variant?.available&&variant.audio&&variant.title===tracks[i]?.title?variant:null;};
let index=-1,lines=[],wordNodes=[],lastLine=null,playing=false,side='A';
const activeTrack=()=>side==='A'?tracks[index]:sideAt(index);
const fmt=t=>Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00';
function tab(isLyrics){$('showTracks').setAttribute('aria-pressed',String(!isLyrics));$('showLyrics').setAttribute('aria-pressed',String(isLyrics));list.hidden=isLyrics;lyrics.hidden=!isLyrics;}
$('showTracks').onclick=()=>tab(false);$('showLyrics').onclick=()=>{tab(true);updateLyrics(true)};
let back=false; $('flip').onclick=()=>{back=!back;$('coverImage').src=back?data.backCover:data.cover;$('coverImage').alt=back?'Back cover':'Front cover';$('flip').textContent=back?'View front cover':'View back cover';$('flip').setAttribute('aria-pressed',String(back));};if(data.cover){$('coverImage').src=data.cover;$('coverImage').hidden=false;}
if(data.title){document.title=data.title;document.querySelector('h1').textContent=data.title;}
function renderTracks(){
 list.replaceChildren();
 tracks.forEach((t,i)=>{
  const row=document.createElement('div'),b=document.createElement('button'),alt=sideAt(i),shown=alt||t;
  row.className='track-row'+(t.kind==='song'?' song-row':'')+(i===index?' active':'');
  b.className='track'+(t.kind==='narration'?' narration':'')+(i===index?' active':'');b.type='button';
  if(i===index)b.setAttribute('aria-current','true');
  if(side!=='A'&&!alt)b.disabled=true;
  const n=document.createElement('span'),name=document.createElement('span'),kind=document.createElement('span');
  n.className='num';n.textContent=t.kind==='narration'?'—':String(songNumbers[i]).padStart(2,'0');
  name.textContent=t.title;kind.className='kind';kind.textContent=!shown.available?'Awaiting audio':t.kind==='narration'?'Voice':fmt(shown.duration);
  b.append(n,name,kind);b.onclick=()=>select(i,true);row.append(b);
  if(t.kind==='song')for(const which of ['B','C']){
   const variant=sideAt(i,which),toggle=document.createElement('button'),letter=document.createElement('span'),active=side===which&&i===index;
   toggle.type='button';toggle.className='side-toggle '+which.toLowerCase()+'-side'+(active?' active-side active-'+which.toLowerCase():'');toggle.disabled=!variant;
   toggle.setAttribute('aria-label','Play '+(side===which?'A':which)+'-side of '+t.title);
   toggle.setAttribute('aria-pressed',String(active));letter.textContent=which;toggle.append(letter);
   toggle.onclick=()=>{if(!variant)return;side=side===which?'A':which;select(i,true);};row.append(toggle);
  }
  list.append(row);
 });
 if(!tracks.length){const p=document.createElement('p');p.className='empty';p.textContent='The album package is ready for its recordings and timed lyrics.';list.append(p);}
}
function renderLyrics(t){lyrics.replaceChildren();lines=[];wordNodes=[];lastLine=null;const words=(t.words||[]).filter(w=>!w.omitted);if(side==='A'&&words.length&&t.timingStatus==='draft'){const note=document.createElement('p');note.className='empty';note.textContent='Draft lyric timing · review pending';lyrics.append(note);}let prior=null;for(const w of words){const key=[w.section,w.line,w.vocal_lane||'primary'].join('|');if(key!==prior){const p=document.createElement('p');p.className='lyrics-line';lyrics.append(p);lines.push({node:p,words:[]});prior=key;}const line=lines.at(-1),span=document.createElement('span');span.className='word';span.textContent=w.text;const timed=Number.isFinite(w.start)&&Number.isFinite(w.end)&&w.end>w.start;if(timed){span.tabIndex=0;span.role='button';span.onclick=()=>{audio.currentTime=w.start;};span.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();span.click();}};}line.node.append(span,document.createTextNode(' '));line.words.push(w);wordNodes.push({node:span,w,line});}if(!words.length){const p=document.createElement('p');p.className='empty';p.textContent=t.lyrics?'Lyrics · timing pending':t.kind==='narration'?'Narration':'No lyrics supplied.';if(side==='A'||!t.lyrics)lyrics.append(p);if(t.lyrics){const block=document.createElement('p');block.className='untimed';block.textContent=t.lyrics;lyrics.append(block);}}}
function playableFrom(i,direction){
 while(i>=0&&i<tracks.length&&(side!=='A'?!sideAt(i):tracks[i].kind==='narration'&&!tracks[i].available))i+=direction;
 return i;
}
function select(i,autoplay){
 if(i<0||i>=tracks.length||(side!=='A'&&!sideAt(i)))return;
 index=i;const t=activeTrack();audio.pause();audio.removeAttribute('src');audio.load();
 if(t.available)audio.src=encodeURI(t.audio);
 $('now').textContent=t.title;$('status').textContent=!t.available?'Awaiting recording':t.kind==='narration'?'Narration':'Track '+songNumbers[i];
 $('play').disabled=!t.available;$('prev').disabled=playableFrom(i-1,-1)<0;$('next').disabled=playableFrom(i+1,1)>=tracks.length;
 renderTracks();renderLyrics(t);if(t.available){if(autoplay)start();else audio.load();}tick();
}
function start(){if(index<0||!activeTrack()?.available)return;audio.play().catch(()=>{$('status').textContent='Playback unavailable. Check the audio file.'});}
function updateLyrics(force=false){const time=audio.currentTime;let current=null;for(const {node,w,line} of wordNodes){const active=Number.isFinite(w.start)&&Number.isFinite(w.end)&&time>=w.start&&time<w.end;node.classList.toggle('active',active);node.classList.toggle('past',Number.isFinite(w.end)&&time>=w.end);if(active&&!current)current=line;}for(const l of lines)l.node.classList.toggle('current',l===current);if(current&&(current!==lastLine||force)&&!lyrics.hidden){current.node.scrollIntoView({block:'center',behavior:'smooth'});lastLine=current;}}
$('play').onclick=()=>{if(audio.paused)start();else audio.pause()};$('prev').onclick=()=>{if(audio.currentTime>3)audio.currentTime=0;else select(playableFrom(index-1,-1),true)};$('next').onclick=()=>select(playableFrom(index+1,1),true);$('seek').oninput=()=>{if(Number.isFinite(audio.duration))audio.currentTime=Number($('seek').value)};$('volume').oninput=()=>audio.volume=Number($('volume').value);
function tick(){$('elapsed').textContent=fmt(audio.currentTime);$('duration').textContent=fmt(audio.duration);$('seek').max=Number.isFinite(audio.duration)?audio.duration:1;$('seek').value=audio.currentTime;updateLyrics();}
audio.onloadedmetadata=audio.ontimeupdate=tick;audio.onplay=()=>{$('play').textContent='Ⅱ';$('play').ariaLabel='Pause';playing=true};audio.onpause=()=>{$('play').textContent='▶';$('play').ariaLabel='Play';playing=false};audio.onended=()=>{const next=playableFrom(index+1,1);if(next<tracks.length)select(next,true);else{$('status').textContent='Album complete';$('play').textContent='▶';}};audio.onerror=()=>{if(activeTrack()?.available)$('status').textContent='Audio file unavailable.'};function animate(){if(playing)updateLyrics();requestAnimationFrame(animate)}requestAnimationFrame(animate);
if(tracks.length)select(Math.min(playableFrom(0,1),tracks.length-1),false);else{$('status').textContent='Awaiting final audio';$('play').disabled=$('prev').disabled=$('next').disabled=true;renderTracks();}
})();
