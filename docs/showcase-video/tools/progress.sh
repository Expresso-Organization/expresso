#!/bin/sh
# 렌더 진행 상황. 사용: tools/progress.sh <기준 파일> <장면...>
# 기준 파일(이번 렌더를 시작할 때 생긴 첫 장면 로그)보다 새 클립만 「완료」로 친다.
cd "$(dirname "$0")/.." || exit 1
ref="$1"; shift
for sc in "$@"; do
  if [ -f "build/clips/$sc.mp4.part.mp4" ]; then echo "$sc 렌더 중 ($(($(stat -f %z build/clips/$sc.mp4.part.mp4)/1024))KB)";
  elif grep -q rendered "build/render-$sc.log" 2>/dev/null && [ ! "build/render-$sc.log" -ot "$ref" ]; then echo "$sc 완료";
  else echo "$sc 대기"; fi
done
