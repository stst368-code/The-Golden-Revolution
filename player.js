(()=>{'use strict';
const $=id=>document.getElementById(id),data=window.ALBUM||{},tracks=Array.isArray(data.tracks)?data.tracks:[],audio=$('audio'),list=$('tracks'),lyrics=$('lyrics');
const sides={B:window.ALBUM_B_SIDES||{},C:window.ALBUM_C_SIDES||{}},songNumbers=[];let songNumber=0;
tracks.forEach((t,i)=>{songNumbers[i]=t.kind==='song'?++songNumber:null;});
const sideAt=(i,which=side)=>{const variant=sides[which]?.[songNumbers[i]];return variant?.available&&variant.audio&&variant.title===tracks[i]?.title?variant:null;};
let index=-1,lines=[],wordNodes=[],lastLine=null,playing=false,side='A';
let shuffle=0,deck=[],history=[],forward=[];
const originalSongs=new Set([2,6,8,10,12,14]);
const recordingAt=(i,which=side)=>{
 const t=tracks[i];if(!t)return null;
 if(t.kind==='narration'){
  // Shared voice clips introduce the next song; omit orphaned intros on sparse alternate sides.
  if(which!=='A'&&tracks[i+1]?.kind==='song'&&!sideAt(i+1,which))return null;
  return t;
 }
 return which==='A'?t:sideAt(i,which);
};
const isPlayable=(i,which=side)=>{const t=recordingAt(i,which);return Boolean(t?.available&&t.audio);};
const activeTrack=()=>recordingAt(index);
const fmt=t=>Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00';
function tab(isLyrics){$('showTracks').setAttribute('aria-pressed',String(!isLyrics));$('showLyrics').setAttribute('aria-pressed',String(isLyrics));list.hidden=isLyrics;lyrics.hidden=!isLyrics;}
$('showTracks').onclick=()=>tab(false);$('showLyrics').onclick=()=>{tab(true);updateLyrics(true)};
let back=false; $('flip').onclick=()=>{back=!back;$('coverImage').src=back?data.backCover:data.cover;$('coverImage').alt=back?'Back cover':'Front cover';$('flip').textContent=back?'View front cover':'View back cover';$('flip').setAttribute('aria-pressed',String(back));};if(data.cover){$('coverImage').src=data.cover;$('coverImage').hidden=false;}
if(data.title){document.title=data.title;document.querySelector('h1').textContent=data.title;}
function renderTracks(){
 list.replaceChildren();
 tracks.forEach((t,i)=>{
  const row=document.createElement('div'),b=document.createElement('button'),shown=recordingAt(i)||t;
  row.className='track-row'+(t.kind==='song'?' song-row':'')+(i===index?' active':'');
  b.className='track'+(t.kind==='narration'?' narration':'')+(i===index?' active':'');b.type='button';
  if(i===index)b.setAttribute('aria-current','true');
  b.disabled=!isPlayable(i)||(shuffle&&t.kind==='narration');
  const n=document.createElement('span'),name=document.createElement('span'),kind=document.createElement('span');
  n.className='num';n.textContent=t.kind==='narration'?'—':String(songNumbers[i]).padStart(2,'0');
  name.className='track-name';name.textContent=t.title;if(originalSongs.has(songNumbers[i])){const tag=document.createElement('span');tag.className='original-tag';tag.textContent='GBR Original';name.append(tag);}kind.className='kind';kind.textContent=!isPlayable(i)?'Unavailable':t.kind==='narration'?'Voice':fmt(shown.duration);
  b.append(n,name,kind);b.onclick=()=>choose(i,side,true);row.append(b);
  if(t.kind==='song')for(const which of ['A','B','C']){
   const variant=isPlayable(i,which),toggle=document.createElement('button'),letter=document.createElement('span'),active=side===which&&i===index;
   toggle.type='button';toggle.className='side-toggle '+which.toLowerCase()+'-side'+(active?' active-side active-'+which.toLowerCase():'');toggle.disabled=!variant;
   toggle.setAttribute('aria-label','Play '+which+'-side of '+t.title);
   toggle.setAttribute('aria-pressed',String(active));letter.textContent=which;toggle.append(letter);
   toggle.onclick=()=>{if(!variant)return;choose(i,which,true);};row.append(toggle);
  }
  list.append(row);
 });
 if(!tracks.length){const p=document.createElement('p');p.className='empty';p.textContent='The album package is ready for its recordings and timed lyrics.';list.append(p);}
}
function renderLyrics(t){lyrics.replaceChildren();lines=[];wordNodes=[];lastLine=null;const words=(t.words||[]).filter(w=>!w.omitted);if(side==='A'&&words.length&&t.timingStatus==='draft'){const note=document.createElement('p');note.className='empty';note.textContent='Draft lyric timing · review pending';lyrics.append(note);}let prior=null;for(const w of words){const key=[w.section,w.line,w.vocal_lane||'primary'].join('|');if(key!==prior){const p=document.createElement('p');p.className='lyrics-line';lyrics.append(p);lines.push({node:p,words:[]});prior=key;}const line=lines.at(-1),span=document.createElement('span');span.className='word';span.textContent=w.text;const timed=Number.isFinite(w.start)&&Number.isFinite(w.end)&&w.end>w.start;if(timed){span.tabIndex=0;span.role='button';span.onclick=()=>{audio.currentTime=w.start;};span.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();span.click();}};}line.node.append(span,document.createTextNode(' '));line.words.push(w);wordNodes.push({node:span,w,line});}if(!words.length){const p=document.createElement('p');p.className='empty';p.textContent=t.lyrics?'Lyrics · timing pending':t.kind==='narration'?'Narration':'No lyrics supplied.';if(side==='A'||!t.lyrics)lyrics.append(p);if(t.lyrics){const block=document.createElement('p');block.className='untimed';block.textContent=t.lyrics;lyrics.append(block);}}}
function playableFrom(i,direction){
 while(i>=0&&i<tracks.length&&(!isPlayable(i)||(shuffle&&tracks[i].kind!=='song')))i+=direction;
 return i;
}
const same=(a,b)=>a?.i===b?.i&&a?.side===b?.side;
const current=()=>({i:index,side});
function pool(){
 const modes=shuffle===2?['A','B','C']:[side],out=[];
 for(const which of modes)tracks.forEach((t,i)=>{if(t.kind==='song'&&(which==='A'?t.available&&t.audio:sideAt(i,which)))out.push({i,side:which});});
 return out;
}
function refill(excludeCurrent=true){
 deck=pool().filter(t=>!excludeCurrent||!same(t,current()));
 for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}
}
function resetShuffle(){history=[];forward=[];refill();}
function choose(i,which,autoplay){
 if(!isPlayable(i,which)||(shuffle&&tracks[i].kind!=='song'))return;
 side=which;index=i;if(shuffle)resetShuffle();select(i,autoplay);
}
function chooseSide(which){
 if(which===side)return;
 const wasPlaying=!audio.paused,old=activeTrack();
 side=which;
 let target=playableFrom(Math.max(0,index),1);
 if(target>=tracks.length)target=playableFrom(0,1);
 if(target>=tracks.length)return;
 if(target===index&&recordingAt(target)===old){if(shuffle)resetShuffle();renderTracks();updateTransport();return;}
 choose(target,which,wasPlaying);
}
for(const which of ['A','B','C'])$('master'+which).onclick=()=>chooseSide(which);
function navigate(direction,autoplay=true){
 if(!shuffle){const i=playableFrom(index+direction,direction);if(i>=0&&i<tracks.length){select(i,autoplay);return true;}return false;}
 if(direction<0){const prev=history.pop();if(!prev)return false;forward.push(current());side=prev.side;select(prev.i,autoplay);return true;}
 let next=forward.pop();if(!next){if(!deck.length)refill();if(!deck.length)refill(false);next=deck.pop();}if(!next)return false;
 if(index>=0&&tracks[index].kind==='song')history.push(current());
 side=next.side;select(next.i,autoplay);return true;
}
function updateTransport(){
 for(const which of ['A','B','C']){
  const button=$('master'+which),active=side===which;
  button.className='side-toggle '+which.toLowerCase()+'-side'+(active?' active-side':'');
  button.setAttribute('aria-pressed',String(active));
 }
 const sh=$('shuffle');sh.setAttribute('aria-pressed',String(shuffle!==0));sh.setAttribute('data-mode',String(shuffle));
 const mode=shuffle===0?'Shuffle off':shuffle===1?'Shuffle '+side+'-side':'Shuffle all sides';
 sh.setAttribute('aria-label',mode);sh.title=mode;$('shuffleScope').textContent=shuffle===1?side:shuffle===2?'ABC':'';
 $('prev').disabled=shuffle?!history.length:playableFrom(index-1,-1)<0;
 $('next').disabled=shuffle?!forward.length&&!pool().length:playableFrom(index+1,1)>=tracks.length;
}
$('shuffle').onclick=()=>{
 shuffle=(shuffle+1)%3;resetShuffle();
 if(shuffle&&tracks[index]?.kind==='narration'){const wasPlaying=!audio.paused;if(!navigate(1,wasPlaying)){renderTracks();updateTransport();}}
 else{renderTracks();updateTransport();}
};
function select(i,autoplay){
 if(!isPlayable(i))return;
 index=i;const t=activeTrack();audio.pause();audio.removeAttribute('src');audio.load();
 if(t.available)audio.src=encodeURI(t.audio)+(t.cacheVersion?"?v="+encodeURIComponent(t.cacheVersion):"");
 $('now').textContent=t.title;$('status').textContent=!t.available?'Awaiting recording':t.kind==='narration'?'Narration':'Track '+songNumbers[i];
 $('play').disabled=!t.available;updateTransport();
 renderTracks();renderLyrics(t);if(t.available){if(autoplay)start();else audio.load();}tick();
}
function start(){if(index<0||!activeTrack()?.available)return;audio.play().catch(()=>{$('status').textContent='Playback unavailable. Check the audio file.'});}
function updateLyrics(force=false){const time=audio.currentTime;let current=null;for(const {node,w,line} of wordNodes){const active=Number.isFinite(w.start)&&Number.isFinite(w.end)&&time>=w.start&&time<w.end;node.classList.toggle('active',active);node.classList.toggle('past',Number.isFinite(w.end)&&time>=w.end);if(active&&!current)current=line;}for(const l of lines)l.node.classList.toggle('current',l===current);if(current&&(current!==lastLine||force)&&!lyrics.hidden){current.node.scrollIntoView({block:'center',behavior:'smooth'});lastLine=current;}}
$('play').onclick=()=>{if(audio.paused)start();else audio.pause()};$('prev').onclick=()=>{if(audio.currentTime>3)audio.currentTime=0;else navigate(-1)};$('next').onclick=()=>navigate(1);$('seek').oninput=()=>{if(Number.isFinite(audio.duration))audio.currentTime=Number($('seek').value)};$('volume').oninput=()=>audio.volume=Number($('volume').value);
function tick(){$('elapsed').textContent=fmt(audio.currentTime);$('duration').textContent=fmt(audio.duration);$('seek').max=Number.isFinite(audio.duration)?audio.duration:1;$('seek').value=audio.currentTime;updateLyrics();}
audio.onloadedmetadata=audio.ontimeupdate=tick;audio.onplay=()=>{$('play').textContent='Ⅱ';$('play').ariaLabel='Pause';playing=true};audio.onpause=()=>{$('play').textContent='▶';$('play').ariaLabel='Play';playing=false};audio.onended=()=>{if(!navigate(1)){$('status').textContent='Album complete';$('play').textContent='▶';}};audio.onerror=()=>{if(activeTrack()?.available)$('status').textContent='Audio file unavailable.'};function animate(){if(playing)updateLyrics();requestAnimationFrame(animate)}requestAnimationFrame(animate);
if(tracks.length)select(Math.min(playableFrom(0,1),tracks.length-1),false);else{$('status').textContent='Awaiting final audio';$('play').disabled=$('prev').disabled=$('next').disabled=true;renderTracks();}
})();
