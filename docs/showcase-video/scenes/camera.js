// 카메라: 창(window) 요소를 옮기고 키워 제품 화면의 한 점을 지면의 한 점에 맞춘다.
//
// 배율은 로그 공간에서 보간한다. 배율을 선형으로 보간하면 확대 끝에서 급히 멈추고
// 축소 처음에 튀어 보인다. 초점(화면 안 좌표)과 지면 위 목표점은 따로 보간한다.
(function () {
  function Camera(el, init) {
    this.el = el;
    this.s = { z: Math.log(init.scale), fx: init.fx, fy: init.fy, sx: init.sx ?? 960, sy: init.sy ?? 540 };
    // 계획 상태: 앞선 이동이 끝난 자리. 이동마다 fromTo로 시작값을 박아 탐색 순서와 무관하게 만든다.
    this.plan = { ...this.s };
    this.apply();
  }
  Camera.prototype.apply = function () {
    const k = Math.exp(this.s.z);
    const x = this.s.sx - k * this.s.fx;
    const y = this.s.sy - k * this.s.fy;
    this.el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${k})`;
  };
  // tl 위 at초에 dur초 동안 to로 옮긴다.
  Camera.prototype.to = function (tl, to, at, dur, ease = "power3.inOut") {
    const from = { ...this.plan };
    const target = { ...this.plan };
    if (to.scale != null) target.z = Math.log(to.scale);
    for (const k of ["fx", "fy", "sx", "sy"]) if (to[k] != null) target[k] = to[k];
    // bounds가 있으면 확대한 창이 지면을 다 덮는 동안 창 바깥이 보이지 않게 초점을 당긴다
    if (this.bounds) {
      const k = Math.exp(target.z);
      const { w, h } = this.bounds;
      if (k * w >= 1920) target.fx = Math.min(Math.max(target.fx, target.sx / k), w - (1920 - target.sx) / k);
      if (k * h >= 1080) target.fy = Math.min(Math.max(target.fy, target.sy / k), h - (1080 - target.sy) / k);
    }
    this.plan = { ...target };
    tl.fromTo(this.s, from, { ...target, duration: dur, ease, immediateRender: false, onUpdate: () => this.apply() }, at);
    return this;
  };
  // 안쪽 요소의 화면 안 중심 좌표
  Camera.center = function (el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, left: r.left, top: r.top };
  };
  window.Camera = Camera;
})();
