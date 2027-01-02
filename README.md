# The Golden Revolution

A standalone static digital album. No GBR services, cloud database, external scripts, analytics, censorship, accounts or DJ. The album contains all 21 song recordings, the artwork, definitive order and supplied lyrics. Narration slots remain placeholders until the WAVs arrive; no placeholder audio is fabricated.

## Add the recordings

Put the following files inside `media/`. Keep the exact names. Preview playback skips missing narration only. Once the WAVs are added, the original alternating sequence plays continuously. Use the final mastered files if available, not an earlier mix.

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

On a local machine with the existing alignment environment, use `python tools/align_album.py --output work/album-alignments --device cuda` to process the songs in one batch, or add `--draft-only` to generate untimed, checksum-bound lyric drafts without model execution. To process individual recordings, repeat `--slot N`.

The standalone `tools/align.py` CLI uses the existing local WhisperX / Demucs alignment dependencies; no automatic model downloads unless explicitly enabled. Export a song's supplied lyrics as text, then run `python tools/align.py "media/2 - Golden Rhapsody.flac" lyrics.txt --output work/2`. The manual `tools/editor.html` can review and approve the resulting word timing. Save approved sidecars as playback slot numbers (e.g. `2.json`) in a local folder; import with `python tools/prepare_media.py --timings path/to/approved`. The source checksum must match the actual media file. Do not commit intermediate stems or work directories. Narration can optionally be aligned using the same workflow with its transcript.

Preview locally with `python -m http.server 8000` and open http://localhost:8000. GitHub Pages may be enabled from the main branch root when ready. No R2 or Studio integration.


## Album download and shuffle

Download album builds a ZIP from the current manifests, with numbered primary
songs in the root and available alternate recordings under `B/` and `C/`.
It excludes narration; the source media are included without another encode.
On supported browsers the ZIP streams directly to a file, otherwise a Blob is
downloaded. The shuffle control cycles from sequential to current-side shuffle
to all-side shuffle and back to sequential; shuffle never queues narration.
The A/B/C controls explicitly select a recording and its side, while the master
Playing side control switches the album's selected side. Sequential playback
uses the shared narration on all sides, skipping introductions to unavailable
alternate recordings. Narration remains excluded from the ZIP.

Run `node --test tools/test_b_sides.mjs tools/test_album_download.mjs` to test
playback and ZIP generation. With all audio files checked out, set
`FULL_ALBUM_TEST=1` to verify the generated archive byte-for-byte.

The replacement Dogtushya primary master is stored in ordered lossless chunks
under `media/lossless/02/` and is reconstructed byte-for-byte as FLAC in the
album ZIP. Its streaming copy is `media/a-sides/02.opus`.
