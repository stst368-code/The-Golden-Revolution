# The Golden Revolution

A standalone static digital album. No GBR services, cloud database, external scripts, analytics, censorship, accounts or DJ. The initial version contains the artwork, album order and untimed supplied lyrics; no placeholder audio is fabricated.

## Add the recordings

Put the following files inside `media/`. Keep the exact names. Song selection does not automatically skip missing recordings. Use the final mastered files if available, not an earlier mix.

- `1 - Intro.wav`
- `2 - Golden Rhapsody.flac`
- `3 - Inter.wav`
- `4 - Dogtushya.flac`
- `5 - Inter.wav`
- `6 - Chasing Treats.flac`
- `7 - Inter.wav`
- `8 - Pity Pawty.flac`
- `9 - Inter.wav`
- `10 - Sixteen Treats.flac`
- `11 - Inter.wav`
- `12 - Paws On Your Nightstand.flac`
- `13 - Inter.wav`
- `14 - The Gremlin Of The Opera.flac`
- `15 - Inter.wav`
- `16 - Know Thy Hedge.flac`
- `17 - Inter.wav`
- `18 - New Mills New Mills.flac`
- `19 - Inter.wav`
- `20 - Moses Supposes.flac`
- `21 - Inter.wav`
- `22 - Mrs Gremlin.flac`
- `23 - Inter.wav`
- `24 - The Endless Game.flac`
- `25 - Inter.wav`
- `26 - If I Were A BamBam.flac`
- `27 - Inter.wav`
- `28 - The Ball Beyond The Gate.flac`
- `29 - Inter.wav`
- `30 - Goldens Are Forever.flac`
- `31 - Inter.wav`
- `32 - Gangster of Fluff.flac`
- `33 - Inter.wav`
- `34 - Smooth Pawterator.flac`
- `35 - Inter.wav`
- `36 - Bam Bam.flac`
- `37 - Inter.wav`
- `38 - Gimmie Gimmie Ball.flac`
- `39 - Inter.wav`
- `40 - Golden Rhapsody Reprise.flac`
- `41 - Inter.wav`
- `42 - Chasing Treats Reprise.flac`

With Python and FFmpeg installed locally, run `python tools/prepare_media.py` to detect audio and measure durations. Use `python tools/prepare_media.py --require-complete` before the final upload.

## Align lyrics

The standalone `tools/align.py` CLI uses the existing local WhisperX / Demucs alignment dependencies; no automatic model downloads unless explicitly enabled. Export a song's supplied lyrics as text, then run `python tools/align.py "media/2 - Golden Rhapsody.flac" lyrics.txt --output work/2`. The manual `tools/editor.html` can review and approve the resulting word timing. Save approved sidecars as playback slot numbers (e.g. `2.json`) in a local folder; import with `python tools/prepare_media.py --timings path/to/approved`. The source checksum must match the actual media file. Do not commit intermediate stems or work directories. Narration can optionally be aligned using the same workflow with its transcript.

Preview locally with `python -m http.server 8000` and open http://localhost:8000. GitHub Pages may be enabled from the main branch root when ready. No R2 or Studio integration.

