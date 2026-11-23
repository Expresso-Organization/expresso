#!/bin/sh
# 장면을 하나씩 렌더하고, 출력 파일이 120초 동안 자라지 않으면 끊고 다시 시작한다.
# 사용: tools/render-watch.sh c07 c08 c09
cd "$(dirname "$0")/.." || exit 1
SKILL="/Users/minjaepark/Library/Application Support/Claude/local-agent-mode-sessions/0e9c0d9c-3088-467e-adb6-00291a3dd003/f15ceed4-5cd6-4573-a30c-da311e30a9ff/rpm/plugin_01ToWT9LbF99r77i4STipboi/skills/motion-video-builder"
for sc in "$@"; do
  for try in 1 2 3; do
    rm -f "build/clips/$sc.mp4.part.mp4"
    python3 "$SKILL/scripts/render.py" clips beat-sheet.json --scene "$sc" --force > "build/render-$sc.log" 2>&1 &
    pid=$!
    last=0; still=0
    while kill -0 $pid 2>/dev/null; do
      sleep 10
      size=$(stat -f %z "build/clips/$sc.mp4.part.mp4" 2>/dev/null || echo 0)
      if [ "$size" = "$last" ]; then still=$((still + 10)); else still=0; last=$size; fi
      if [ $still -ge 120 ]; then echo "$sc: 120초 멈춤 → 다시 시작($try)"; kill $pid; sleep 2; pkill -f "image2pipe -framerate 60"; break; fi
    done
    if [ -f "build/clips/$sc.mp4.hash" ] && [ "build/clips/$sc.mp4.hash" -nt "build/render-$sc.log" -o -n "$(grep -l rendered build/render-$sc.log 2>/dev/null)" ]; then
      grep rendered "build/render-$sc.log"; break
    fi
  done
done
echo done
