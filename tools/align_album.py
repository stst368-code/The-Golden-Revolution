"""Batch the standalone aligner over the album's available songs. Local only."""
import argparse,json,subprocess,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--output',type=Path,required=True)
    p.add_argument('--device',choices=['auto','cpu','cuda'],default='auto')
    p.add_argument('--draft-only',action='store_true')
    p.add_argument('--slot',type=int,action='append',help='Only selected playback slots')
    a=p.parse_args()
    out=a.output.resolve();out.mkdir(parents=True,exist_ok=True)
    manifest=json.loads((ROOT/'album.js').read_text(encoding='utf8').split('=',1)[1].strip().removesuffix(';'))
    failures=[]
    for slot,t in enumerate(manifest['tracks'],1):
        if t['kind']!='song' or not t.get('lyrics') or (a.slot and slot not in a.slot):continue
        audio=ROOT/t['audio']
        if not audio.is_file():print(f'Skipping missing {audio.name}');continue
        target=out/str(slot)
        if target.exists():print(f'Skipping existing {target}');continue
        lyric=out/f'{slot}.txt';lyric.write_text(t['lyrics'],encoding='utf8')
        cmd=[sys.executable,str(ROOT/'tools/align.py'),str(audio),str(lyric),'--output',str(target),'--device',a.device]
        if a.draft_only:cmd.append('--draft-only')
        print(f'Aligning {audio.name}',flush=True)
        if subprocess.run(cmd).returncode:failures.append(slot)
    if failures:raise SystemExit(f'Failed slots: {failures}')
if __name__=='__main__':main()
