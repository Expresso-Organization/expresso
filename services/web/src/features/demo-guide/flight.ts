/**
 * 마크의 움직임. 위치는 매 프레임 바깥에서 받은 닻(anchor)을 따른다.
 *
 * 단계가 바뀌면 `fly()`를 부른다. 그때부터 마크는 지금 자리에서 닻까지 위로 휜 곡선(2차 베지어)으로 날아가고, 속도에 따라
 * 진행 방향으로 늘어나며 기운다. 날아간 자리에는 크레마 점이 남았다가 사라진다. 내려앉을 때 한 번 눌렸다 편다.
 * 닻은 날아가는 동안에도 움직일 수 있다(스크롤) — 곡선의 끝을 매 프레임 지금 닻으로 다시 잡는다.
 */
export interface Anchor { x: number; y: number; size: number }

interface Flight { from: Anchor; start: number; duration: number; bend: number }

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** 시간 상수 `tau`(ms)로 따라갈 몫. 프레임이 길면 그만큼 더 따라간다. */
export const settle = (elapsed: number, tau: number) => 1 - Math.exp(-Math.max(elapsed, 0) / tau);

export class MarkMotion {
  x = 0;
  y = 0;
  size = 0;
  #flight: Flight | null = null;
  #placed = false;
  #lastTrail = 0;
  #last: { x: number; y: number; time: number } | null = null;

  constructor(
    private readonly mark: HTMLElement,
    private readonly stretch: HTMLElement,
    private readonly body: HTMLElement,
    private readonly trails: HTMLElement,
    private readonly reduced: boolean,
  ) {}

  get flying() { return !!this.#flight; }

  /** 다음 프레임부터 지금 자리에서 닻으로 날아간다. 처음이면 그 자리에 나타난다. */
  fly() {
    if (!this.#placed || this.reduced) return;
    this.#flight = { from: { x: this.x, y: this.y, size: this.size }, start: -1, duration: 0, bend: 0 };
  }

  /** 한 글자를 칠 때마다 짧게 튄다. */
  hop() {
    if (this.reduced) return;
    this.body.animate([
      { transform: "translateY(0) scale(1, 1)" },
      { transform: "translateY(-7%) scale(.96, 1.05)", offset: 0.4 },
      { transform: "translateY(1.5%) scale(1.05, .95)", offset: 0.8 },
      { transform: "translateY(0) scale(1, 1)" },
    ], { duration: 150, easing: "ease-out" });
  }

  frame(now: number, anchor: Anchor) {
    if (!this.#placed) {
      this.#placed = true;
      Object.assign(this, { x: anchor.x, y: anchor.y, size: anchor.size });
      if (!this.reduced) this.body.animate([{ transform: "scale(.2)", opacity: 0 }, { transform: "scale(1.12)", opacity: 1, offset: 0.6 }, { transform: "scale(1)", opacity: 1 }], { duration: 520, easing: "cubic-bezier(.3,1.4,.5,1)" });
    }
    let tilt = 0;
    let stretch = "none";
    const flight = this.#flight;
    if (flight) {
      if (flight.start < 0) {
        const distance = Math.hypot(anchor.x - flight.from.x, anchor.y - flight.from.y);
        flight.start = now;
        flight.duration = clamp(480 + distance * 0.5, 560, 1250);
        flight.bend = Math.min(distance * 0.32, 170);
        this.mark.dataset.flying = "true";
      }
      const t = clamp((now - flight.start) / flight.duration, 0, 1);
      const p = easeInOut(t);
      // 곡선의 가운데를 두 점을 잇는 선에서 위쪽으로 밀어 올린다. 내려다보는 쪽이 아니라 떠오르는 쪽으로 휜다.
      const mx = (flight.from.x + anchor.x) / 2;
      const my = (flight.from.y + anchor.y) / 2;
      const dx = anchor.x - flight.from.x;
      const dy = anchor.y - flight.from.y;
      const length = Math.hypot(dx, dy) || 1;
      let nx = -dy / length;
      let ny = dx / length;
      if (ny > 0) { nx = -nx; ny = -ny; }
      const cx = mx + nx * flight.bend;
      const cy = my + ny * flight.bend;
      const u = 1 - p;
      this.x = u * u * flight.from.x + 2 * u * p * cx + p * p * anchor.x;
      this.y = u * u * flight.from.y + 2 * u * p * cy + p * p * anchor.y;
      this.size = flight.from.size + (anchor.size - flight.from.size) * p;
      if (t >= 1) { this.#flight = null; delete this.mark.dataset.flying; this.#land(); }
    } else {
      // 닻이 움직이면(스크롤 · 타이핑) 미끄러지듯 따라간다. 프레임 간격으로 정해 화면이 버벅여도 늦게 따라오지 않는다.
      const follow = this.reduced ? 1 : settle(now - (this.#last?.time ?? now), 70);
      this.x += (anchor.x - this.x) * follow;
      this.y += (anchor.y - this.y) * follow;
      this.size += (anchor.size - this.size) * follow;
    }
    if (this.#last && !this.reduced) {
      const elapsed = Math.max(now - this.#last.time, 1);
      const vx = (this.x - this.#last.x) / elapsed;
      const vy = (this.y - this.#last.y) / elapsed;
      const speed = Math.hypot(vx, vy);
      if (this.#flight && speed > 0.25) {
        const angle = (Math.atan2(vy, vx) * 180) / Math.PI;
        const amount = 1 + Math.min(speed * 0.09, 0.2);
        stretch = `rotate(${angle}deg) scale(${amount}, ${1 / amount}) rotate(${-angle}deg)`;
        tilt = clamp(vx * 9, -20, 20);
        if (now - this.#lastTrail > 34) { this.#lastTrail = now; this.#trail(); }
      }
    }
    this.#last = { x: this.x, y: this.y, time: now };
    this.mark.style.width = `${this.size}px`;
    this.mark.style.height = `${this.size}px`;
    this.mark.style.transform = `translate(${this.x - this.size / 2}px, ${this.y - this.size / 2}px) rotate(${tilt}deg)`;
    this.stretch.style.transform = stretch;
  }

  #land() {
    this.body.animate([
      { transform: "scale(1.16, .8)" },
      { transform: "scale(.94, 1.07)", offset: 0.45 },
      { transform: "scale(1.02, .98)", offset: 0.75 },
      { transform: "scale(1, 1)" },
    ], { duration: 420, easing: "cubic-bezier(.3,.7,.4,1)" });
  }

  #trail() {
    const dot = document.createElement("span");
    const size = Math.max(5, this.size * 0.11);
    dot.style.cssText = `left:${this.x - size / 2}px;top:${this.y + this.size * 0.2 - size / 2}px;width:${size}px;height:${size}px`;
    this.trails.append(dot);
    dot.animate([{ opacity: 0.75, transform: "scale(1)" }, { opacity: 0, transform: "scale(.3) translateY(10px)" }], { duration: 620, easing: "ease-out" }).finished.then(() => dot.remove(), () => dot.remove());
  }
}
