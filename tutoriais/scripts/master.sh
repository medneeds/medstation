#!/usr/bin/env bash
# Masteriza o áudio de um MP4 (voz clara, -14 LUFS, pico -1 dBTP) sem reprocessar o vídeo.
# Uso: scripts/master.sh entrada.mp4 saida.mp4
set -euo pipefail
in="$1"; out="$2"
chain="highpass=f=80,equalizer=f=3000:t=q:w=1.2:g=2.5,acompressor=threshold=-22dB:ratio=3:attack=8:release=120:makeup=2"
stats=$(ffmpeg -hide_banner -i "$in" -vn -af "$chain,loudnorm=I=-14:TP=-1:LRA=7:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
get() { echo "$stats" | python3 -c "import sys,json;print(json.load(sys.stdin)['$1'])"; }
ffmpeg -v error -y -i "$in" -c:v copy -af "$chain,loudnorm=I=-14:TP=-1:LRA=7:measured_I=$(get input_i):measured_TP=$(get input_tp):measured_LRA=$(get input_lra):measured_thresh=$(get input_thresh):offset=$(get target_offset):linear=true,aresample=48000" -c:a aac -b:a 192k -movflags +faststart "$out"
