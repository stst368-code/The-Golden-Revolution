"""Align the remaining B-side recordings locally and import checksum-bound results."""
import argparse
import hashlib
import json
import math
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "b-sides.js"

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--output", type=Path, required=True)
    p.add_argument("--device", choices=["auto", "cpu", "cuda"], default="auto")
    p.add_argument("--sequence", action="append", type=int)
    p.add_argument("--import-only", action="store_true")
    args = p.parse_args()
    out = args.output.resolve()
    out.mkdir(parents=True, exist_ok=True)
    data = json.loads(MANIFEST.read_text(encoding="utf8").split("=", 1)[1].strip().removesuffix(";"))
    failures = []
    for seq, track in data.items():
        if args.sequence and int(seq) not in args.sequence:
            continue
        if not args.sequence and track.get("words"):
            continue
        audio = ROOT / track["audio"]
        receipt = out / seq / "lyrics.json"
        try:
            digest = hashlib.sha256(audio.read_bytes()).hexdigest()
            if digest != track["media_sha256"]:
                raise ValueError("B-side media hash mismatch")
            if not receipt.exists() and not args.import_only:
                text = out / f"{seq}.txt"
                text.write_text(track["lyrics"], encoding="utf8")
                subprocess.run([sys.executable, str(ROOT / "tools/align.py"), str(audio),
                                str(text), "--output", str(out / seq), "--device", args.device], check=True)
            d = json.loads(receipt.read_text(encoding="utf8"))
            if d.get("source_sha256") != digest:
                raise ValueError("Alignment is for a different audio file")
            words = []
            for w in d["words"]:
                if w.get("omitted"):
                    continue
                s, e = w.get("start"), w.get("end")
                if s is not None or e is not None:
                    if not (type(s) in (int,float) and type(e) in (int,float)
                            and math.isfinite(s) and math.isfinite(e) and 0 <= s < e <= track["duration"] + .05):
                        raise ValueError("Invalid alignment time bounds")
                words.append({k:w[k] for k in ("text","start","end","section","line","vocal_lane") if k in w})
            if not any(w.get("start") is not None for w in words):
                raise ValueError("No timed words produced")
            track["words"] = words
            track["timingStatus"] = "approved" if d.get("approved") is True else "draft"
            print(f"Imported B-side {seq}: {track['timingStatus']}")
        except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as e:
            failures.append(seq)
            print(f"B-side {seq}: {e}", file=sys.stderr)
    tmp = MANIFEST.with_suffix(".tmp")
    tmp.write_text("window.ALBUM_B_SIDES = " + json.dumps(data, ensure_ascii=False, separators=(",",":")) + ";\n", encoding="utf8")
    tmp.replace(MANIFEST)
    if failures:
        raise SystemExit("Failed B-sides: " + ", ".join(failures))

if __name__ == "__main__":
    main()
