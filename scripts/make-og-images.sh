#!/usr/bin/env bash
# One-off generator for 1200x630 Open Graph cards (public/og/<project-id>.jpg)
# and the site default (public/og-default.png). Each card is the project's
# cover (first frame for GIFs) fitted onto a blurred fill of itself, so
# portrait and odd-aspect covers are not cropped. Re-run after changing a cover:
#   bash scripts/make-og-images.sh
# Requires ffmpeg + curl. ProjectHelmet reads the result via PROJECT_OG_IMAGES
# in constants/seo.ts.
set -euo pipefail
cd "$(dirname "$0")/.."
BLOB=https://yanqinghot.blob.core.windows.net/public-access
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

while IFS='|' read -r id src; do
  [ -z "$id" ] && continue
  case "$src" in http*) url="$src" ;; /*) url="public$src" ;; *) url="$BLOB/$src" ;; esac
  in="$tmp/$id.src"
  if [[ "$url" == http* ]]; then curl -fsSL -o "$in" "$url"; else cp "$url" "$in"; fi
  ffmpeg -v error -y -i "$in" -frames:v 1 -filter_complex \
    "[0:v]split[a][b];[a]scale=1200:630:force_original_aspect_ratio=increase,crop=1200:630,boxblur=24:2,eq=brightness=-0.12[bg];[b]scale=1200:630:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,format=yuvj420p" \
    -q:v 3 "public/og/$id.jpg"
  echo "og/$id.jpg"
done <<'LIST'
supreme-metric|/embed/supreme-metric/cover.png
homer|homer-hero.png
agent-to-ui|a2ui-hero.gif
fortune-agent|fortune-teller-discovers-ai-og.jpg
linkedin-photo|3-photo-rotate.gif
next-gen-analytics-agent|next-gen-analytics-agent-hero-poster.jpg
agentic-trade-bot|Agentic%20Trading%20Pic.png
next-gen-analytics-sql|next-gen-sql.png
llm-invoice-processor|Deal%20Matching%20Cover
ask-my-resume|Yanqing%20Exp%20Retrival.png
goggins-gpt|David%20Goggins.png
research-gpt|research%20GPT%20Diagram.png
global-inventory-dashboard|Inventory%20Dashboard/Global-Inventory-Dashboard.png
time-series-forecasting-pre|R-Time-Series/R-Script-1.gif
supplier-review-system|supplier-review-system/Email-PDF-Blurred-pbi.gif
capex-project-tracker|capex-tracker/Capex-Project.gif
engagement-intake-pre|engagement-tracker/Engagement-Intake.gif
LIST

curl -fsSL -o "$tmp/default.png" "$BLOB/og-agent-builder.png"
ffmpeg -v error -y -i "$tmp/default.png" -vf "scale=1200:630:force_original_aspect_ratio=increase,crop=1200:630" public/og-default.png
echo og-default.png
