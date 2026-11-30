import { requireSession } from "@/lib/require-session";

import { DemoGuide } from "./DemoGuide";

/**
 * 시연 오버레이를 그릴지 정한다. 관리자가 관리 화면의 「이 계정으로 보기」로 데모(더미) 계정에 들어갔을 때만 그린다 —
 * 세션에 `impersonation`이 있는 경우다. 일반 사용자와 관리자 본인 계정에는 `?demo=1`을 붙여도 뜨지 않는다.
 *
 * 세션을 기다리므로 레이아웃에서 Suspense 안에 둔다(`ImpersonationBar`와 같은 자리 잡기). 본문은 막히지 않는다.
 */
export async function DemoGuideGate() {
  const session = await requireSession();
  return session.user.impersonation ? <DemoGuide /> : null;
}
