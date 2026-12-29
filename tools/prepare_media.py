"""Refresh availability and timings from exact local album files. No network, no transcodes."""
import argparse,json,hashlib,math,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
FILE=ROOT/'album.js'
def digest(path):
 h=hashlib.sha256()
 with path.open('rb') as f:
  for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
 return h.hexdigest()
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--timings',type=Path,help='Folder with numbered .json approved sidecars');p.add_argument('--require-complete',action='store_true');a=p.parse_args()
 data=json.loads(FILE.read_text(encoding='utf8').split('=',1)[1].strip().removesuffix(';'))
 total=0;ready=0;timed=0
 for i,t in enumerate(data['tracks'],1):
  f=ROOT/t['audio'];t['available']=f.is_file()
  if not t['available']:
   t.pop('duration',None);t['words']=[];t.pop('aligned_sha256',None);continue
  size=f.stat().st_size
  if size>=100_000_000:raise ValueError(f'{f.name}: exceeds 100 MB budget')
  total+=size;ready+=1
  t['duration']=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',str(f)],text=True))
  sha=digest(f)
  if t.get('aligned_sha256')!=sha:t['words']=[];t.pop('aligned_sha256',None)
  sidecar=a.timings/f'{i}.json' if a.timings else None
  if sidecar and sidecar.exists():
   d=json.loads(sidecar.read_text(encoding='utf8'))
   if d.get('approved') is not True or d.get('source_sha256')!=sha:raise ValueError(f'{f.name}: alignment not approved or hash mismatch')
   words=[]
   for w in d['words']:
    if w.get('omitted'):continue
    s,e=w.get('start'),w.get('end')
    if s is not None or e is not None:
     if not(type(s) in (int,float) and type(e) in (int,float) and math.isfinite(s) and math.isfinite(e) and 0<=s<e<=t['duration']+.05):raise ValueError(f'{f.name}: invalid word bounds')
    words.append({k:w[k] for k in ('text','start','end','section','line','vocal_lane') if k in w})
   t['words']=words;t['aligned_sha256']=sha
  if t['words']:timed+=1
 if total>=900_000_000:raise ValueError('Media exceeds conservative 900 MB budget')
 if a.require_complete and ready!=len(data['tracks']):raise ValueError('Missing audio files')
 tmp=FILE.with_suffix('.tmp');tmp.write_text('window.ALBUM = '+json.dumps(data,ensure_ascii=False,indent=2)+';\n',encoding='utf8');tmp.replace(FILE)
 print(f'{ready}/{len(data["tracks"])} audio files, {timed} timed lyric sets, {total:,} bytes')
if __name__=='__main__':main()
