# Approval deck source

- `deck.html` is the 14-slide deck (1280×720 per slide). The PDF in the folder above is rendered from it with Chromium.
- `img/` holds the screenshots, captured from the production build by `capture-screenshots.mjs` (run with the book served at http://localhost:4173/).
- To re-render: open `deck.html` in Chromium and print to PDF with "Background graphics" on, or use Playwright `page.pdf({ width: '1280px', height: '720px', printBackground: true })`.

## PowerPoint deck

- `build-deck.js` generates `../Little-Dinar-Journey-draft-for-approval.pptx` with pptxgenjs 3.12.0 (29 slides, the 15 walkthrough videos embedded).
- It reads screenshots from `img/`, videos from `../walkthrough-videos/`, and poster frames and logo PNGs from an assets folder; edit the path constants at the top before re-running.

## Pitch deck

- `build-pitch-deck.cjs` generates `../Little-Dinar-Journey-pitch.pptx` (19 slides): the idea, the embedded pitch video, three interactive pages step by step (needs and wants, shopping, the map), the other pages, where families find the book, how we promote it, safety, what is ready and what is not, and next steps.
- `pitch/` holds its images: frames of the Arabic book cropped from the recorded take, three mock-ups, logos and icons.
- Run it with `NODE_PATH=<pptxgenjs 3.12.0>/node_modules APPLY_THEME=<pptx skill>/scripts/apply_theme.js node build-pitch-deck.cjs <pitch-video.mp4> <run.json> <out.pptx>`. `run.json` comes from `e2e/explainer/record.mjs` and supplies the chapter times on slide 3.
- The deck and the video are kept out of this public repository by `.gitignore`.
