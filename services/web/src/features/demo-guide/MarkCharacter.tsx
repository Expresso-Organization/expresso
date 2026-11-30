import { useId } from "react";
import styles from "./DemoGuide.module.css";

/**
 * 시연을 이끄는 마크 캐릭터.
 *
 * 로고 마크(`components/brand/Logo.tsx`)의 도형을 그대로 쓴다 — 컵 원(r36), 크레마 채움, 손잡이 원호. 여기에 눈 두 개와
 * 출렁이는 크레마, 김 세 줄을 더했다. 상태(`data-mood`)와 시선(`--gx`, `--gy`)은 바깥 요소가 정하고 이 SVG는 CSS로 따른다.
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
      <g className={styles.steam}>
        <path d="M31 12c-5-6 5-10 0-17s5-11 0-17" />
        <path d="M44 9c-5-6 5-10 0-17s5-11 0-17" />
        <path d="M57 12c-5-6 5-10 0-17s5-11 0-17" />
      </g>
      <circle className={styles.handle} cx="78.2" cy="54" r="19.8" strokeWidth="8.5" mask={`url(#${mask})`} />
      <circle className={styles.inside} cx="44" cy="54" r="36" />
      <g clipPath={`url(#${clip})`}>
        <g className={styles.crema}>
          <path className={styles.calm} d="M-108 0q13.5-2 27 0t27 0 27 0 27 0 27 0 27 0 27 0 27 0 27 0 27 0 27 0 27 0V90H-108z" />
          <path className={styles.slosh} d="M-108 0q13.5-6 27 0t27 0 27 0 27 0 27 0 27 0 27 0 27 0 27 0 27 0 27 0 27 0V90H-108z" />
        </g>
      </g>
      <g className={styles.face}>
        <g className={styles.eyes}>
          <g><ellipse cx="32" cy="42" rx="5" ry="6.4" /><circle className={styles.glint} cx="33.8" cy="39.4" r="1.6" /></g>
          <g><ellipse cx="56" cy="42" rx="5" ry="6.4" /><circle className={styles.glint} cx="57.8" cy="39.4" r="1.6" /></g>
        </g>
        <g className={styles.smile}>
          <path d="M27.5 42.5q4.5-5 9 0" />
          <path d="M51.5 42.5q4.5-5 9 0" />
        </g>
      </g>
      <circle className={styles.cup} cx="44" cy="54" r="36" strokeWidth="10" />
    </svg>
  );
}
