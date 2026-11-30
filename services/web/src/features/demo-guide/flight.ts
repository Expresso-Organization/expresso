/**
 * 마크의 움직임. 위치는 매 프레임 바깥에서 받은 닻(anchor)을 따른다.
 *
 * 단계가 바뀌면 `fly()`를 부른다. 마크는 지금 자리에서 닻까지 낮은 호를 그리며 감속해 내려앉는다. 반동 · 늘어남 · 눌림은 쓰지 않는다.
 * 나는 동안에는 살짝 떠올라(위로 몇 px, 그림자가 넓고 옅어짐) 화면 위를 지나가는 깊이를 내고, 진행 방향으로 몇 도만 기운다.
 * 닻은 날아가는 동안에도 움직일 수 있다(스크롤) — 곡선의 끝을 매 프레임 지금 닻으로 다시 잡는다.
 */
export interface Anchor { x: number; y: number; size: number }

interface Flight { from: Anchor; start: number; duration: number; bend: number }

/** CSS `cubic-bezier(x1, y1, x2, y2)`와 같은 곡선. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const coordinate = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  const slope = (t: number, a: number, b: number) => 3 * a * (1 - t) ** 2 + 6 * (b - a) * t * (1 - t) + 3 * (1 - b) * t * t;
  return (x: number) => {
    if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
    let t = x;
    for (let i = 0; i < 6; i += 1) {
      const d = slope(t, x1, x2);
      if (Math.abs(d) < 1e-6) break;
      t -= (coordinate(t, x1, x2) - x) / d;
    }
    return coordinate(Math.min(Math.max(t, 0), 1), y1, y2);
  };
}

/** 앱의 표준 감속 곡선. 출발은 부드럽게, 도착은 길게 감속한다. */
const ease = cubicBezier(0.4, 0, 0.2, 1);
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** 시간 상수 `tau`(ms)로 따라갈 몫. 프레임이 길면 그만큼 더 따라간다. */
export const settle = (elapsed: number, tau: number) => 1 - Math.exp(-Math.max(elapsed, 0) / tau);

export class MarkMotion {
  x = 0;
  y = 0;
  size = 0;
  #flight: Flight | null = null;
  #placed = false;
  #tilt = 0;
  #last: { x: number; y: number; time: number } | null = null;

  constructor(
    private readonly mark: HTMLElement,
    private readonly lift: HTMLElement,
    private readonly body: HTMLElement,
    private readonly reduced: boolean,
  ) {}

  get flying() { return !!this.#flight; }

  /** 다음 프레임부터 지금 자리에서 닻으로 날아간다. 처음이면 그 자리에 나타난다. */
  fly() {
    if (!this.#placed || this.reduced) return;
    this.#flight = { from: { x: this.x, y: this.y, size: this.size }, start: -1, duration: 0, bend: 0 };
  }

  frame(now: number, anchor: Anchor) {
    if (!this.#placed) {
      this.#placed = true;
      Object.assign(this, { x: anchor.x, y: anchor.y, size: anchor.size });
      if (!this.reduced) this.body.animate([{ opacity: 0, transform: "translateY(10px) scale(.92)" }, { opacity: 1, transform: "none" }], { duration: 560, easing: "cubic-bezier(.2,0,0,1)" });
    }
    let lift = 0;
    let heading = 0;
    const flight = this.#flight;
    if (flight) {
      if (flight.start < 0) {
        const distance = Math.hypot(anchor.x - flight.from.x, anchor.y - flight.from.y);
        flight.start = now;
        flight.duration = clamp(380 + distance * 0.4, 480, 900);
        flight.bend = Math.min(distance * 0.12, 56);
        this.mark.dataset.flying = "true";
      }
      const t = clamp((now - flight.start) / flight.duration, 0, 1);
      const p = ease(t);
      // 곡선의 가운데를 두 점을 잇는 선에서 위쪽으로 조금 밀어 올린다.
      const dx = anchor.x - flight.from.x;
      const dy = anchor.y - flight.from.y;
      const length = Math.hypot(dx, dy) || 1;
      let nx = -dy / length;
      let ny = dx / length;
      if (ny > 0) { nx = -nx; ny = -ny; }
      const cx = (flight.from.x + anchor.x) / 2 + nx * flight.bend;
      const cy = (flight.from.y + anchor.y) / 2 + ny * flight.bend;
      const u = 1 - p;
      this.x = u * u * flight.from.x + 2 * u * p * cx + p * p * anchor.x;
      this.y = u * u * flight.from.y + 2 * u * p * cy + p * p * anchor.y;
      this.size = flight.from.size + (anchor.size - flight.from.size) * p;
      lift = Math.sin(Math.PI * p);
      if (this.#last) heading = clamp(((this.x - this.#last.x) / Math.max(now - this.#last.time, 1)) * 4, -6, 6);
      if (t >= 1) { this.#flight = null; delete this.mark.dataset.flying; }
    } else {
      // 닻이 움직이면(스크롤 · 타이핑) 미끄러지듯 따라간다. 프레임 간격으로 정해 화면이 버벅여도 늦게 따라오지 않는다.
      const follow = this.reduced ? 1 : settle(now - (this.#last?.time ?? now), 90);
      this.x += (anchor.x - this.x) * follow;
      this.y += (anchor.y - this.y) * follow;
      this.size += (anchor.size - this.size) * follow;
    }
    // 기울기는 바로 따르지 않고 천천히 따라간다. 내려앉으면 0으로 돌아온다.
    if (!this.reduced) this.#tilt += (heading - this.#tilt) * settle(now - (this.#last?.time ?? now), 120);
    this.#last = { x: this.x, y: this.y, time: now };
    this.mark.style.width = `${this.size}px`;
    this.mark.style.height = `${this.size}px`;
    this.mark.style.transform = `translate(${this.x - this.size / 2}px, ${this.y - this.size / 2}px) rotate(${this.#tilt.toFixed(2)}deg)`;
    this.mark.style.setProperty("--lift", lift.toFixed(3));
    this.lift.style.transform = lift > 0.001 ? `translateY(${(-lift * 6).toFixed(2)}px) scale(${(1 + lift * 0.05).toFixed(4)})` : "none";
  }
}
