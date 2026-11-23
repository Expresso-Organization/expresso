#!/bin/sh
# 사용: tools/stills.sh <장면> <시각들(쉼표)>  — 영상 프로젝트 폴더에서 실행
cd "$(dirname "$0")/.." || exit 1
SKILL="/Users/minjaepark/Library/Application Support/Claude/local-agent-mode-sessions/0e9c0d9c-3088-467e-adb6-00291a3dd003/f15ceed4-5cd6-4573-a30c-da311e30a9ff/rpm/plugin_01ToWT9LbF99r77i4STipboi/skills/motion-video-builder"
timeout 280 python3 "$SKILL/scripts/render.py" stills beat-sheet.json --scene "$1" --times "$2" 2>&1 | grep -i "error\|warn\|exception\|failed"
exit 0
