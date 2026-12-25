---
name: montage
description: Edits the person's own talking video into a finished vertical reel (Instagram, TikTok, Shorts) on their own computer. Cuts mistakes and silences, one spoken word at a time on screen, big headlines, colourful motion graphics and official footage that match what they say, real sounds. Arabic (Kuwaiti and Gulf included) and English. Use whenever someone gives a video of themselves talking and wants it edited, or writes مونتاج, منتج, ريل, فيديو, edit, montage, reel.
---

# Montage: a raw talking video in, a finished reel out

The person gives you a video of themselves talking. You give back a vertical reel: the best takes only, headlines, colourful motion graphics, real footage, captions, sounds. They are not an editor: decide everything yourself, use no technical words, answer in their language and dialect.

The camera, the movements, the timing and the sounds are ready. **Your job is good choices, not code.** You fill in one file, `edit.json`. Never edit `film.js` or `film.html`.

`KIT` below is the `studio` folder next to this file. Put every path in quotes. One command at a time. Change files with your own edit tool. Say once, in one line, that it takes about 10 to 20 minutes and they can leave it.

## 1. The video
An attached video is saved on the computer and its path is usually shown. If not, look for the newest video in `~/.claude/uploads`, Downloads and the Desktop. No video: ask for one in one line, and stop.

## 2. Prepare
`node "KIT/setup.mjs"` checks the computer. If it says NOT READY, see the end of this page.
`node "KIT/prep.mjs" "<video>" "<new folder, named in English>" ar` (`en` for English). It can take a few minutes: allow a long time or run it in the background. Then read `said.txt` and open `face.jpg`.

## 3. Choose the takes
`edit.json` already has one part for each line they said. People repeat themselves and make mistakes: **keep only the last good take of each sentence** and delete every other part. A good take is whole, with no stop in the middle. Then:
- Keep the first line strong: no greeting, no "today I will". Start on the sentence that makes people stop.
- One idea in each part, 2 to 5 seconds. Cut a long part in two at a pause (use the times in `words.txt`).
- `from` and `to` are seconds of the original video. Never cut inside a word: start exactly at the written time of the first word (it is usually already a little early) and end 0.05 to 0.12 s after the last.
- 25 to 50 seconds in all is right. Longer only if they ask.
- Misheard words: fix the spelling in `words.txt`, keep the two times. A word nobody said: delete its line. Write names of apps as people know them. These words appear on screen, so read every line you kept.

## 4. Where the face is
From `face.jpg` (a 10 x 10 grid, red = the middle): `"face": { "x": 0.50, "y": 0.35, "size": 0.40 }`. `x`, `y` = the point between the eyes, from 0 to 1. `size` = from the top of the hair to the chin, as a part of the picture's height. This centres them, so read it carefully.

## 5. What to show: real footage first, then motion graphics
Go through the parts one by one. For each, ask: **what would the viewer want to SEE while hearing this?** Take the first that exists:

**A. What they gave you**: their photos, clips, screenshots.

**B. Official footage.** When they talk about a company, an app, a product, a game or a launch, the company almost always published clips or pictures of it. This is what makes a reel look professional, so really look:
1. Search for the company's own announcement: "<name> announcement", its newsroom, blog, press kit, product page. Only the company's own site.
2. Read that page's source for files: `<video`, `.mp4`, `.webm`, `og:video`, `og:image`, large `.png` / `.jpg`.
3. Check the facts there too: if the page says something different from the person, tell them.
4. Ask once, in one short message: which files, from which site, how big. Wait for the yes. Then `curl -L --fail -o "<project>/media/name.mp4" "<address>"`.
5. Look before using: `ffmpeg -v error -i "media/name.mp4" -vf "fps=1/3,scale=300:-2,tile=6x4" -frames:v 1 "media/look.jpg"`. Pick the seconds where the thing really happens.
6. Always put `"source": "site.com"` on it.

Never: other people's videos, films, songs, files behind a sign-in, YouTube / Instagram / TikTok downloaders. The footage belongs to the company: short pieces, to explain it. Nothing official found, or no yes: go to C, never fake it.

**C. A motion graphic.** Ready, colourful, drawn for you. Match it to the meaning:

| They say something like | `show` |
|---|---|
| released, launched, new, came out | `{ "launch": "NAME", "at": "word" }` a rocket, then the name |
| built, made, created, coded | `{ "build": "computer", "clock": 10, "at": "ready word" }` also `website`, `app`, `game`. It writes code, then builds itself. `clock` = minutes counting down, optional |
| solved, completed, put together, step by step | `{ "puzzle": 144, "at": "complete word" }` add `"picture": "media/x.png"` to build that picture. The number is counted, optional (`1` = no number) |
| the world, everyone, number one, spread | `{ "globe": "short label", "at": "word" }` |
| a shock, wow, free, a strong single word | `{ "burst": "WORD" }` it explodes when they say it |
| from this to that, how it works, the way | `{ "flow": [["video", "label"], ["spark", "label"], ["check", "label"]], "at": ["word", "word", "word"] }` icons: file video spark phone chat mail money cart camera gift lock code sound search person check chart |
| safe, protected, hacked, private | `{ "shield": "short label", "at": "word" }` |
| edited, montage, video, filming | `{ "editor": ["Cut", "Titles", "Sound"], "at": ["word", "word", "word"] }` their own video inside an editor |
| this one against that one, with two clips | `{ "compare": ["media/new.mp4", "media/old.mp4"], "labels": ["New", "Old"], "win": 0, "cross": "word when the other fails", "source": "site.com", "start": [13, 13], "to": [57, 54] }` `start` / `to` = the seconds of each clip, squeezed into the time it is shown, so the viewer sees the whole story. Without them the whole clip is used. Pick the seconds where the difference is clear, and give this part at least 2.5 seconds |
| anything else | your own scene, below. One or two in a video are worth it |

**D. A simple card**, only when the number or the words are the point:

| `show` | for |
|---|---|
| `{ "picture": "media/x.png", "tag": "...", "source": "..." }` | a photo, a screenshot or a clip. `"focus": [0.5, 0.3]` = where to look. A clip: `"start": 4`, or `"start": 4, "to": 40` = those seconds squeezed into the time it is shown |
| `{ "name": "Claude", "logo": "media/logo.svg" }` | a brand or a person, the first time it is named |
| `{ "number": 144, "before": "", "after": "%", "label": "..." }` | one number that matters |
| `{ "versus": [["New", "144"], ["Old", "24"]], "win": 0 }` | two numbers against each other |
| `{ "bars": [["A", 65], ["B", 61], ["C", 59]], "win": 0 }` | a ranking, up to 5 |
| `{ "list": ["...", "...", "..."] }` | 2 to 4 points. `"numbers": true` for steps |
| `{ "chat": 1, "ask": "...", "answer": "..." }` | a message and a reply |
| `{ "stamp": "..." }` | one hard word: cancelled, wrong |
| `{ "comment": "WORD", "gift": "...", "note": "..." }` | the last part, if they ask people to comment a word |

**The mix that works, for 30 to 45 seconds:** the first part is a motion graphic or real footage, never a plain card. At least 4 different motion graphics or clips. At most 3 simple cards. The biggest moment of the story gets the biggest scene. Never the same kind twice in a row.

## 6. The edit
```json
{ "color": "emerald", "speed": 1.08, "face": {},
  "parts": [
    { "from": 3.10, "to": 6.42, "title": ["Line one", "*Line two"], "show": { "puzzle": 144, "at": "finished" } },
    { "from": 9.00, "to": 11.2, "view": "full", "title": ["He did it", "*alone"] }
  ] }
```
- `color`: `emerald`, `blue`, `plum`, `sand`, `black`: the page behind. Pick what suits the subject. One for the whole video.
- `speed`: 1.0 to 1.15. A slow talker: 1.12.
- `title`: one or two short lines, 2 to 4 words each, taken from what they say. `*` = the coloured line, the one that matters. Each word appears when it is spoken. Every part gets a title, except a short part that continues the one before it.
- `view`: normally they sit in a wide window at the bottom and the picture is above. `"full"` = they fill the screen, with only a title. Use it once or twice, for the most personal or strongest sentence, never two parts in a row.
- `show`: one picture above them, from section 5. It must show what they are saying at that moment, not decorate it.

Timing: `"at": "word"` makes it happen exactly when they say that word (it can also be a second of the original video). Give every scene the word it should hit: this is what makes it feel edited by a person. A scene that builds something needs a part of at least 2.5 seconds. More than one picture in a part: `"show": [ {...}, { ..., "from": "word" } ]`.

**Only true things.** Never invent a number, a result, a review or a screenshot. A motion graphic is a drawing, not proof: never put words on it that make it look like a real recording. Never write Arabic and English in the same line of a title.

**Your own scene** (`scenes.js` in the project, shown with `{ "own": "name" }`), when none of the ready ones says it: a car that drives, a cup that fills, a body part, a building. Draw it with HTML or SVG, 900 x 600 at most, in bright flat colours (`#FF6B4A #FFC83D #8B6CFF #35B7FF #2FD39A #FF5FA2`), big simple shapes, always something moving:
```js
SCENES.name = { html: '<div class="card" style="width:900px;height:560px">...</div>',
  draw(el, t, len, h) { /* t = seconds since it appeared. h.p(t, start, seconds) goes from 0 to 1. h.word('...') = when that word is said. h.C.accent, h.C.ink, h.C.card = the colours */ },
  sounds: [['click', 0.4, -18]] };
```
Everything must come from `t`: no timers, no CSS animation.

## 7. Look, fix, look again
`node "KIT/make.mjs" "<project>" check`
It prints each part with the words really spoken in it, and what to FIX. Open every sheet and judge like a strict director:
1. Do the words under each part make a whole sentence, with no repeat and no missing word?
2. Is the face in the middle, whole, with a little space above the hair?
3. Does each picture show what is being said? Would it be clear with the sound off, to a ten year old? Is it colourful and moving, or is it a slide? A slide: change it.
4. Is any word cut, too small, or on the face?
5. Are three parts in a row too similar? Change one.
Fix `edit.json` and check again. `check 3.2 8` shows only those seconds. Two or three rounds are normal.

## 8. The finished video
`node "KIT/make.mjs" "<project>" final <short English name>`
3 to 10 minutes. Run it in the background if a command may not run that long. Look at the final sheet, then give them the full path and one short line in their dialect with what they can change (a cut, a word, a picture, the colour). Don't list what you did.

They have music they own: `"music": "media/song.mp3"`. No extra sounds: `"quiet": true`. Never use music they don't own.

## First time on this computer
Say in one line that a few free programs are needed once, and ask for a yes. Then:
- Mac: `brew install node ffmpeg whisper-cpp` (no Homebrew: ask them to install it from brew.sh first).
- Windows: `winget install -e --id OpenJS.NodeJS.LTS` and `winget install -e --id Gyan.FFmpeg`. The listening program comes by itself.
- Google Chrome, if missing: from google.com/chrome.
The first video also downloads the listening model (about 3 GB, once): tell them before you start. A program installed just now may need Claude Code closed and opened again.

## Credits
Made by @ionicworks. Uses HyperFrames (HeyGen, Apache-2.0) for its sound library, whisper.cpp (MIT) for listening, FFmpeg, and the Alexandria font (OFL). Sounds: Pixabay Content License.
