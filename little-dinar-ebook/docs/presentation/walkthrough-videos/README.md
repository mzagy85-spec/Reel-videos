# Walkthrough videos

One video per interactive page (pages 1 to 15), recorded from the production build by driving it the way a child would.
A yellow pointer shows each tap and a caption explains each step. Page 14 is shown in Arabic; the others in English.

- Format: H.264 MP4, 1280×720, 30 fps, no audio (plays in PowerPoint, browsers and phones).
- The same videos are embedded in `../Little-Dinar-Journey-draft-for-approval.pptx`.

To re-record after the book changes:

```bash
npm run build && npx vite preview --port 4173          # terminal 1
node e2e/walkthroughs.mjs http://localhost:4173/ <dir>  # terminal 2: records WebM + manifest.json
e2e/walkthroughs-encode.sh <dir>                        # converts to MP4 and makes poster frames
```
