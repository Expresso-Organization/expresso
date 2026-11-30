import { describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ impersonation: null as null | Record<string, unknown> }));
vi.mock("@/lib/require-session", () => ({ requireSession: async () => ({ user: { impersonation: session.impersonation } }) }));
vi.mock("./DemoGuide", () => ({ DemoGuide: () => null }));

const { DemoGuideGate } = await import("./DemoGuideGate");
const { DemoGuide } = await import("./DemoGuide");

describe("시연 오버레이를 그릴 계정", () => {
  it("관리자가 데모 계정으로 들어간 세션에만 그린다", async () => {
    session.impersonation = { by: "admin" };
    const element = await DemoGuideGate();
    expect(element?.type).toBe(DemoGuide);
  });
  it("일반 세션(사용자 · 관리자 본인)에는 그리지 않는다", async () => {
    session.impersonation = null;
    expect(await DemoGuideGate()).toBeNull();
  });
});
