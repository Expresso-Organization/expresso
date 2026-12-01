// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { MarkMotion } from "./flight";

const motion = () => {
  const element = () => Object.assign(document.createElement("div"), { animate: () => ({}) });
  return new MarkMotion(element(), element(), element(), false);
};

describe("MarkMotion", () => {
  it("내용에 붙은 닻은 스크롤을 늦음 없이 그대로 따른다", () => {
    const mark = motion();
    mark.frame(0, { x: 100, y: 300, size: 40 }, true);
    mark.frame(16, { x: 100, y: 180, size: 40 }, true);
    expect(mark.y).toBe(180);
    // 대상이 화면 위로 나가면 마크도 화면 밖으로 같이 나간다.
    mark.frame(32, { x: 100, y: -120, size: 40 }, true);
    expect(mark.y).toBe(-120);
  });

  it("떨어져 움직이는 닻(타이핑 커서)은 미끄러지듯 따라간다", () => {
    const mark = motion();
    mark.frame(0, { x: 100, y: 300, size: 40 });
    mark.frame(16, { x: 200, y: 300, size: 40 });
    expect(mark.x).toBeGreaterThan(100);
    expect(mark.x).toBeLessThan(200);
  });
});
