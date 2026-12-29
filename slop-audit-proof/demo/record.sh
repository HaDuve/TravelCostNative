#!/bin/bash
# record.sh <udid> <phone|ipad> <en|de> <outdir>: raw store video, scaled to the store size, uncut
set -e
U=$1; K=$2; L=$3; mkdir -p "$4"; O=$(cd "$4" && pwd); . "$(dirname "$0")/common.sh"
# warm-up: right after a simulator restart the charts take many seconds to load the first time
send '"nav":["Home",{"screen":"Overview"}]'; sleep 8; send '"nav":["Home",{"screen":"RecentExpenses"}]'; sleep 2
send "\"period\":\"$([ $K = phone ] && echo day || echo month)\""; sleep 5
xcrun simctl io "$U" recordVideo --codec h264 --force "$C/raw.mov" & R=$!; sleep 4
send "\"play\":$(node "$H/film.js" $K $L)"; sleep 32
kill -INT $R; wait $R || true
VF=$([ $K = phone ] && echo "scale=886:-2:flags=lanczos,crop=886:1920" || echo "scale=1600:1200:flags=lanczos")
# simctl writes no frames while nothing moves, so the last screen is held for 6 s below
ffprobe -v error -select_streams v -show_entries stream=width,height,avg_frame_rate,duration -of csv=p=0 "$C/raw.mov"
ROT=$([ $K = ipad ] && [ "$(ffprobe -v error -select_streams v -show_entries stream=width -of csv=p=0 "$C/raw.mov" | tr -d ,)" -lt 2500 ] && echo "transpose=2," || true)
ffmpeg -v error -y -i "$C/raw.mov" -vf "$ROT$VF,fps=60,tpad=stop_mode=clone:stop_duration=6" -c:v libx264 -preset slow -crf 13 -pix_fmt yuv420p -an "$O/$K-$L.mp4"
ls -l "$O/$K-$L.mp4"
