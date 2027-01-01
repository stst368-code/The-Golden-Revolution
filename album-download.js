(()=>{'use strict';
const encoder=new TextEncoder();
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc32(crc,bytes){for(const b of bytes)crc=crcTable[(crc^b)&255]^(crc>>>8);return crc>>>0;}
const bytes=(size,write)=>{const a=new Uint8Array(size);write(new DataView(a.buffer));return a;};
const u16=(v,o,n)=>v.setUint16(o,n,true),u32=(v,o,n)=>v.setUint32(o,n,true);
function archiveEntries(album,b,c){
 const entries=[];let sequence=0;
 for(const song of album.tracks||[]){
  if(song.kind!=='song')continue;
  const number=String(++sequence).padStart(2,'0'),title=song.title.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_');
  for(const [prefix,track] of [['',song],['B/',b[sequence]],['C/',c[sequence]]]){
   if(!track?.available||!track.audio||track.title!==song.title)continue;
   const downloadAudio=track.downloadAudio||track.audio;
   const extension=downloadAudio.split('.').pop().match(/^[a-z0-9]+$/i)?.[0];
   if(!extension)throw Error('Unsupported audio filename');
   entries.push({name:prefix+number+' - '+title+'.'+extension,audio:downloadAudio,parts:track.downloadParts,cacheVersion:track.cacheVersion});
  }
 }
 return entries.sort((a,b)=>a.name.localeCompare(b.name,'en'));
}
// Uncompressed ZIP (audio is already compressed), UTF-8 names and data
// descriptors allow a file to be written incrementally rather than held in RAM.
async function writeZip(entries,write,fetchAudio,onProgress=()=>{}){
 let offset=0;const central=[];
 const emit=async chunk=>{if(offset+chunk.byteLength>0xffffffff)throw Error('Album exceeds ZIP32 limits');await write(chunk);offset+=chunk.byteLength;};
 for(let i=0;i<entries.length;i++){
  const entry=entries[i],name=encoder.encode(entry.name),headerOffset=offset;
  onProgress(i,entries.length);
  await emit(bytes(30,v=>{u32(v,0,0x04034b50);u16(v,4,20);u16(v,6,0x808);u16(v,12,33);u16(v,26,name.length);}));
  await emit(name);
  let size=0,crc=0xffffffff;
  for(const part of entry.parts||[entry.audio]){
   const response=await fetchAudio(part,entry.cacheVersion);
   if(!response.ok||!response.body)throw Error('Could not download '+entry.name);
   const reader=response.body.getReader();
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;crc=crc32(crc,value);await emit(value);}}finally{reader.releaseLock();}
  }
  crc=(crc^0xffffffff)>>>0;
  await emit(bytes(16,v=>{u32(v,0,0x08074b50);u32(v,4,crc);u32(v,8,size);u32(v,12,size);}));
  central.push(bytes(46,v=>{u32(v,0,0x02014b50);u16(v,4,20);u16(v,6,20);u16(v,8,0x808);u16(v,14,33);u32(v,16,crc);u32(v,20,size);u32(v,24,size);u16(v,28,name.length);u32(v,42,headerOffset);}),name);
 }
 const start=offset;
 for(const chunk of central)await emit(chunk);
 const size=offset-start;
 await emit(bytes(22,v=>{u32(v,0,0x06054b50);u16(v,8,entries.length);u16(v,10,entries.length);u32(v,12,size);u32(v,16,start);}));
 onProgress(entries.length,entries.length);
}
window.AlbumDownload={archiveEntries,writeZip};
const button=document.getElementById('downloadAlbum');
if(!button)return;
button.onclick=async()=>{
 const entries=archiveEntries(window.ALBUM||{},window.ALBUM_B_SIDES||{},window.ALBUM_C_SIDES||{});
 if(!entries.length)return;
 const filename='The Golden Revolution.zip';let writer=null;
 button.disabled=true;
 try{
  // Use a disk stream when supported; other browsers download the generated Blob.
  if(typeof window.showSaveFilePicker==='function'){
   try{const target=await window.showSaveFilePicker({suggestedName:filename,types:[{description:'ZIP album',accept:{'application/zip':['.zip']}}]});writer=await target.createWritable();}
   catch(e){if(e.name==='AbortError')return;if(e.name!=='SecurityError'&&e.name!=='NotSupportedError')throw e;}
  }
  const chunks=[];
  await writeZip(entries,writer?chunk=>writer.write(chunk):chunk=>{chunks.push(new Blob([chunk]));},(path,version)=>fetch(encodeURI(path)+(version?"?v="+encodeURIComponent(version):"")),(done,total)=>{button.textContent='Downloading '+done+'/'+total;});
  if(writer){await writer.close();writer=null;}
  else{const url=URL.createObjectURL(new Blob(chunks,{type:'application/zip'})),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  button.textContent='Download album';
 }catch(e){if(writer)await writer.abort().catch(()=>{});button.textContent='Retry download';console.error('Album download failed:',e);}
 finally{button.disabled=false;if(button.textContent.startsWith('Downloading'))button.textContent='Download album';}
};
})();
