import { useId } from "react";
import styles from "./DemoGuide.module.css";

/**
 * 시연을 이끄는 마크 캐릭터.
 *
 * 로고 마크(`components/brand/Logo.tsx`)의 도형을 그대로 쓴다 — 컵 원(r36), 크레마 채움, 손잡이 원호. 얼굴은 붙이지 않는다.
 * 도형은 가만히 둔다. 바뀌는 것은 커피 높이 하나다 — 타이핑할수록, 답을 기다리는 동안 차오른다.
 * 커피 높이(`--level`)와 상태(`data-mood`)는 바깥 요소가 정하고 이 SVG는 CSS로 따른다.
 *
 * 그림 상자는 136 × 136이고 가운데가 (55, 40)이다. 컵 바닥(y 90)은 상자 위에서 86.8% 자리다 — 무언가 위에 앉힐 때 쓴다.
 */
export const MARK_SEAT = (90 + 28) / 136;

export type MarkMood = "idle" | "type" | "tap" | "brew" | "look";

export function MarkCharacter() {
  const uid = useId().replace(/:/g, "");
  const clip = `ex-demo-cup-${uid}`;
  const mask = `ex-demo-handle-${uid}`;
  return (
    <svg className={styles.svg} viewBox="-13 -28 136 136" fill="none" aria-hidden="true">
      <defs>
        <clipPath id={clip}><circle cx="44" cy="54" r="36" /></clipPath>
        <mask id={mask}>
          <rect x="-13" y="-28" width="136" height="136" fill="#fff" />
          <circle cx="44" cy="54" r="46.5" fill="#000" />
        </mask>
      </defs>
      <circle className={styles.handle} cx="78.2" cy="54" r="19.8" strokeWidth="8.5" mask={`url(#${mask})`} />
      <circle className={styles.inside} cx="44" cy="54" r="36" />
      <g clipPath={`url(#${clip})`}>
        <g className={styles.crema}>
          <rect x="-13" y="0" width="136" height="90" />
        </g>
      </g>
      <circle className={styles.cup} cx="44" cy="54" r="36" strokeWidth="10" />
    </svg>
  );
}
