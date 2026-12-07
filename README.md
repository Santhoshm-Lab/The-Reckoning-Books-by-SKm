# The Reckoning Books: brand assets

This branch holds brand assets only. It is not part of the app; `main` and the live site do not use it.

## Video intros (4D logo reveal)

| Use for | File | Size | Length |
|---|---|---|---|
| **Regular YouTube videos** (16:9) | `intro/RB-Intro-Regular-1920x1080.mp4` | 1920×1080, 30 fps | 7.5 s |
| **YouTube Shorts / Reels** (9:16) | `intro/RB-Intro-Shorts-1080x1920.mp4` | 1080×1920, 30 fps | 7.5 s |

**Rule:** every new video starts with the matching intro. Shorts get the vertical one and regular videos get the landscape one.

Both have sound (AAC 48 kHz, −14 LUFS) and end on a fade to black, so the video can cut straight in after.

What happens in the intro:
1. A galaxy of gold and green particles swirls around a glowing core.
2. The core pulses **R (·−·) and B (−···) in Morse code**, with rings and an anamorphic flare.
3. The particles form the RB logo, then the solid glossy 3D tile appears with a shockwave and a cinematic hit.
4. The tile flips into place and a light sweeps across it.
5. "The Reckoning Books" rises in letter by letter, followed by "Your accounts. Finally clear."

The Shorts version is the same animation at the same pacing, reframed for vertical screens.

### Putting an intro in front of a video

```bash
# regular video (1920x1080, 30 fps)
ffmpeg -i intro/RB-Intro-Regular-1920x1080.mp4 -i main.mp4 -filter_complex \
 "[0:v]setsar=1[v0];[1:v]scale=1920:1080,setsar=1,fps=30[v1];[0:a]aformat=sample_rates=48000:channel_layouts=stereo[a0];[1:a]aformat=sample_rates=48000:channel_layouts=stereo[a1];[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]" \
 -map "[v]" -map "[a]" -c:v libx264 -crf 18 -c:a aac -b:a 192k -movflags +faststart final.mp4
```

For a Short, use `RB-Intro-Shorts-1080x1920.mp4` and `scale=1080:1920`.

## Source (to re-render or edit)

`intro/source/` is a Three.js scene with a deterministic timeline (`renderAt(t)`).

- `index.html` plays it live in a browser. Serve the folder over HTTP. Add `?v=1` for vertical and `?cut=reg|short` to pick the timing.
- `node render.js i n` renders part *i* of *n* in landscape to `part{i}.mp4`. `render_v.js` does the same in vertical, to `vpart{i}.mp4`. Both need Playwright, Chromium and ffmpeg.
- `python3 logo_audio.py reg|short` builds the matching sound track (`logo_audio_<cut>.wav`). It needs numpy and scipy.
- `mkface.py` converts Inter Display ExtraBold glyphs into the Three.js typeface used for the 3D "RB" letters.
