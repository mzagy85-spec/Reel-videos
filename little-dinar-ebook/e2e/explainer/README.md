# Narrated pitch video

This folder builds `docs/presentation/explainer/Little-Dinar-Journey-pitch-video.mp4`: a 5:16 pitch in Kuwaiti Arabic with English captions. The picture is the real Arabic book, recorded in a browser while a pointer uses it.

## What the video covers

| Time | Part |
|---|---|
| 0:00 | Welcome and the idea |
| 0:37 | What a child opens: cover, characters, neo, language switch |
| 1:02 | Feature 1, step by step: need it or want it? (page 4) |
| 1:44 | Feature 2, step by step: shopping within a budget (page 7) |
| 2:19 | Feature 3, step by step: the Money Journey Map (page 9) |
| 2:55 | The other pages, one activity each |
| 3:49 | Safe by design |
| 3:59 | Where families find it (proposal) |
| 4:26 | How we promote it (proposal) |
| 4:49 | Next steps, then the close |

## Files

- `script.json` holds the narration: every phrase in Kuwaiti Arabic with its English caption, its start and end inside the voice take, and an optional pause after it.
- `build_timings.py` cuts the voice takes into phrases, trims each one to its speech and lays them out with set pauses. It writes one WAV per scene and `timings.json`.
- `stage.html` is the frame around the book: tablet, step panel, captions, pointer, full-screen boards and cards.
- `record.mjs` drives the book in real time and writes `take.mp4` and `run.json` (scene start times, click times).
- `assemble.py` places each scene's audio at its logged start, adds soft click sounds and an optional music bed, and encodes the final MP4.

## Rebuilding

```
npm run build && npx vite preview --port 4173 &
W=/path/to/work
python3 e2e/explainer/build_timings.py $W/audio take1.mp3 take2.mp3 take3.mp3 take4.mp3
node e2e/explainer/record.mjs $W --rehearse     # fast pass, prints MISSING / OFFSCREEN problems
node e2e/explainer/record.mjs $W                # real-time take, prints LATE / OVERRUN cues
python3 e2e/explainer/assemble.py $W $W/audio music.m4a out.mp4 --no-music-out out-no-music.mp4
```

It needs Node with Playwright and Chromium, Python 3 with numpy, and ffmpeg.

## Voice

The narration is an AI clone of the presenter's own voice, made with ElevenLabs (model `eleven_v4`) from the text in `script.json`. It was generated in four takes: the book walkthrough, the pitch sections, the welcome and close, and the needs-and-wants section. The closing card and the file's metadata both say the voice is a clone.

The voice audio, the finished videos and the pitch deck are not in this repository, which is public. `.gitignore` keeps them out. They were delivered to the presenter directly.

## What was checked, and what was not

- Checked: the recorder logged a start time for all 29 scenes and the mix places each scene's audio at that time, captions in the new needs-and-wants section match the phrase being spoken, the recorder reported no late cues, the final mix measures -14.7 LUFS with a true peak of -2.7 dBFS.
- The take was recorded again after a fix to the book: in Arabic the picture of a dragged map piece was drawn away from the pointer. The drag step now shows the piece under the pointer.
- Not checked: how the voice sounds. The audio was never listened to during production, so the accent and the pronunciation of each line need one listen by a Kuwaiti speaker before the video is shown.
- The channels and next steps in the video are proposals. The QR code on screen is a drawing and does not encode anything.
