"""Run the same local alignment engine as Studio, without Studio or censorship."""
import argparse,hashlib,json,math,os,sys,re,subprocess
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent/'alignment'))
from _gbr_lyrics import MARKER,language_codes

def lyric_words(lyrics,language):
    # Same ordered token and vocal-lane structure as Studio, without its censor annotations.
    words=[];section='';line=0;current=language_codes(language,lyrics)[0];depth=0
    for text in lyrics.splitlines():
        if re.fullmatch(r'\s*\[[^\]]+\]\s*',text):section=text.strip()[1:-1];continue
        pos=0
        for marker in [*MARKER.finditer(text),None]:
            for token in text[pos:marker.start() if marker else len(text)].split():
                backing=depth>0 or '(' in token or '[' in token
                depth=max(0,depth+token.count('(')+token.count('[')-token.count(')')-token.count(']'))
                words.append({'id':f'w{len(words):05d}','text':token,'source_text':token,'section':section,'line':line,
                  'break_before':bool(words and (words[-1]['line']!=line or words[-1]['section']!=section)),
                  'backing':backing,'vocal_lane':'secondary' if backing else 'primary','language':current,
                  'start':None,'end':None,'confidence':None,'confirmed':False,'omitted':False})
            if marker:current=marker[1].lower();pos=marker.end()
        line+=1
    return words

def hashfile(p):
    with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

def duration(p):
    value=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(p)],text=True))
    if not math.isfinite(value) or value<=0:raise ValueError('Invalid audio duration')
    return value

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('audio',type=Path);p.add_argument('lyrics',type=Path);p.add_argument('--output',type=Path,required=True)
    p.add_argument('--language',default='en');p.add_argument('--device',choices=['cpu','cuda','auto'],default='auto')
    p.add_argument('--draft-only',action='store_true',help='Tokenise without running models; no network, no guessed timings')
    p.add_argument('--allow-model-downloads',action='store_true',help='Permit missing model weights to download on this local machine')
    a=p.parse_args()
    audio=a.audio.resolve(strict=True);lyrics=a.lyrics.read_text(encoding='utf-8');words=lyric_words(lyrics,a.language)
    if not words:raise ValueError('Supply lyrics with at least one word')
    output=a.output.resolve()
    output.mkdir(parents=True,exist_ok=False)
    receipt={'format':'gbr-lyrics-v1','source_sha256':hashfile(audio),'duration':duration(audio),'language':a.language,'words':words,'approved':False}
    if a.draft_only:
        (output/'lyrics.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2));return
    if not a.allow_model_downloads:
        os.environ['HF_HUB_OFFLINE']='1';os.environ['TRANSFORMERS_OFFLINE']='1'
        # Reject weight downloads rather than allowing Torch/Demucs to fetch.
        import torch
        import socket
        def blocked(*args,**kwargs):raise OSError('Network disabled; opt in to local model downloads explicitly')
        socket.socket.connect=blocked;socket.socket.connect_ex=blocked
    from alignment import run
    result=run({'source':str(audio),'source_sha256':receipt['source_sha256'],'duration':receipt['duration'],
        'output':str(output/'lyrics.json'),'progress_file':str(output/'progress.json'),'_device':None if a.device=='auto' else a.device,
        'recipe':{'language':a.language,'words':words,'vocals_only':True}})
    print(json.dumps(result,indent=2))
if __name__=='__main__':main()
