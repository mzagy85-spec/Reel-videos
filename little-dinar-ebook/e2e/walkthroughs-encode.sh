#!/usr/bin/env bash
# Converts the recorded WebM walkthroughs to H.264 MP4 (plays in PowerPoint on Windows and Mac)
# and extracts a poster frame (the title card) for each. Usage: e2e/walkthroughs-encode.sh <dir>
set -euo pipefail
DIR="${1:?usage: walkthroughs-encode.sh <dir>}"
mkdir -p "$DIR/mp4" "$DIR/posters"
python3 - "$DIR" <<'PY' | while read -r id trim; do
import json, sys
for m in json.load(open(sys.argv[1] + '/manifest.json')):
    print(m['id'], round(m['trimStart'], 2))
PY
  ffmpeg -nostdin -v error -y -ss "$trim" -i "$DIR/$id.webm" -c:v libx264 -profile:v high -pix_fmt yuv420p -preset slow -crf 24 \
    -vf "fps=30" -movflags +faststart -an "$DIR/mp4/$id.mp4"
  ffmpeg -nostdin -v error -y -ss 1.6 -i "$DIR/mp4/$id.mp4" -frames:v 1 -q:v 3 "$DIR/posters/$id.jpg"
  echo "encoded $id"
done
