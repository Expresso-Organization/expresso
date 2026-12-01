"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { type DesignGraphic, type AgentAttachment, AgentBrewOpenResponseSchema, AgentConversationResponseSchema, AgentConversationListSchema, type AgentConversation, type AgentContext, type AgentPageSelection, type AgentApproval, type AgentPlanDecision, type AgentGoalDraftDecision, type AgentRecordDraftDecision, type AgentReplanDecision } from "@expresso/contracts";
import { readAgentModel } from "./agent-model";
const base = "/api/agent/conversations";
export async function agentRequest(path: string, body?: unknown) {
  const response = await fetch(`${base}${path}`, { ...(body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), cache: "no-store" });
  // 본문이 비었거나 JSON이 아니면(게이트웨이 오류 등) 브라우저의 해석 오류 문장을 화면에 올리지 않는다.
  const payload = await response.json().catch(() => null) as { error?: { message?: string; details?: { requiredConsent?: string } }; message?: string } | null;
  if (!payload) throw new Error(response.ok ? "응답을 읽지 못했습니다." : "서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
  if (!response.ok && payload.error?.details?.requiredConsent === "career_records") throw new Error("AI 사용 동의가 필요합니다. 설정에서 커리어 기록 사용을 켜 주세요.");
  if (!response.ok) throw new Error(payload.error?.message ?? payload.message ?? "대화를 불러오지 못했습니다.");
  return AgentConversationResponseSchema.parse(payload).data;
}
/**
 * `restore: "context"`는 처음 열 대화를 브라우저의 마지막 대화가 아니라 `context`가
 * 연결된 가장 최근 대화로 고른다. 공고 화면이 쓴다 — 다른 공고의 대화가 열리지 않게.
 * `restore: "url"`은 주소에 적힌 대화(`?chat=`)만 연다. 홈이 쓴다 — 주소에 대화가 없으면 시작 화면이다.
 * `initialId`는 서버가 주소에서 읽은 그 대화다. 첫 렌더부터 그 대화를 불러오는 상태로 시작해, 주소를 읽는 효과가
 * 돌기 전의 한 프레임에 빈 대화의 시작 화면이 지나가지 않는다.
 */
export function useAgentConversation(context?: AgentContext, options: { restore?: "context" | "url"; initialId?: string | null } = {}) {
  const { restore } = options;
  const [id, setId] = useState<string | null>(options.initialId ?? null);
  const [resolving, setResolving] = useState(restore === "context" && !!context);
  const [conversation, setConversation] = useState<AgentConversation | null>(null);
  const [list, setList] = useState<ReturnType<typeof AgentConversationListSchema.parse>["data"]>([]);
  const [issue, setIssueState] = useState<string | null>(null);
  /** 지금 떠 있는 오류 글이 배경의 다시 읽기가 띄운 것인가. 그런 글만 다음 읽기의 성공이 지운다. */
  const pollIssue = useRef(false);
  const setIssue = useCallback((message: string | null, fromPoll = false) => { pollIssue.current = fromPoll && message !== null; setIssueState(message); }, []);
  const [pending, setPending] = useState(false);
  const contextMutation = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const currentId = useRef(id); currentId.current = id;
  const requestId = useRef<{ text: string; id: string } | null>(null);
  const replyIds = useRef<Record<string, string>>({});
  const accept = useCallback((next: AgentConversation) => {
    if (!mounted.current || currentId.current !== next.id) return;
    setConversation(old => old?.id === next.id && old.version > next.version ? old : next);
  }, []);
  const select = useCallback((next: string | null) => {
    currentId.current = next; setId(next); setConversation(null); setIssue(null); requestId.current = null;
    const url = new URL(window.location.href); if (next) { url.searchParams.set("chat", next); sessionStorage.setItem("ex-agent-conversation", next); } else { url.searchParams.delete("chat"); sessionStorage.removeItem("ex-agent-conversation"); }
    window.history.replaceState(null, "", url);
  }, []);
  const contextKind = context?.kind; const contextId = context?.id;
  useEffect(() => {
    const requested = new URL(window.location.href).searchParams.get("chat");
    if (requested || restore !== "context" || !contextKind || !contextId) { setResolving(false); select(requested ?? (restore === "url" ? null : sessionStorage.getItem("ex-agent-conversation"))); return; }
    let alive = true;
    setResolving(true);
    // 목록은 updatedAt 내림차순이다. 맞는 대화가 없으면 아무것도 고르지 않는다 —
    // select(null)은 브라우저에 남은 마지막 대화 기록까지 지운다.
    void fetch(base, { cache: "no-store" })
      .then(async response => { if (!response.ok) throw new Error("list"); return AgentConversationListSchema.parse(await response.json()).data; })
      .then(rows => { if (!alive) return; setList(rows); const found = rows.find(row => row.contexts.some(ref => ref.kind === contextKind && ref.id === contextId)); if (found) select(found.id); })
      .catch(() => undefined)
      .finally(() => { if (alive) setResolving(false); });
    return () => { alive = false; };
  }, [select, restore, contextKind, contextId]);
  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      try {
        const response = await fetch(base, { cache: "no-store" }); if (!response.ok) throw new Error("대화 목록을 불러오지 못했습니다.");
        const rows = AgentConversationListSchema.parse(await response.json()).data; if (alive) { setList(rows); if (pollIssue.current) setIssue(null); }
      } catch (error) { if (alive) setIssue(error instanceof Error ? error.message : "연결 오류", true); }
    };
    void refresh(); const timer = setInterval(() => void refresh(), 10_000); return () => { alive = false; clearInterval(timer); };
  }, [id, setIssue]);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    // 다시 읽기는 3초마다 돈다. 한 번의 실패(잠깐의 502)는 다음 읽기가 메우므로 알리지 않고, 두 번 잇달아 실패했을 때만 알린다.
    // 다시 읽기가 띄운 글은 읽기에 성공하면 지운다 — 사용자가 누른 동작의 오류는 건드리지 않는다.
    let failures = 0;
    const refresh = () => agentRequest(`/${id}`).then(next => {
      if (!alive) return;
      failures = 0;
      if (pollIssue.current) setIssue(null);
      accept(next);
    }).catch(error => {
      if (!alive) return;
      failures += 1;
      if (failures >= 2) setIssue(error.message, true);
    });
    void refresh(); const timer = setInterval(() => void refresh(), 3_000);
    return () => { alive = false; clearInterval(timer); };
  }, [id, accept, setIssue]);
  useEffect(() => {
    if (!id || conversation?.run?.status !== "running") return;
    const events = new EventSource(`${base}/${id}/events`);
    events.addEventListener("snapshot", event => { try { accept(AgentConversationResponseSchema.parse(JSON.parse((event as MessageEvent).data)).data); } catch { setIssue("응답 스트림을 읽지 못했습니다."); events.close(); } });
    return () => events.close();
  }, [id, conversation?.run?.status, accept]);
  const perform = async (action: () => Promise<AgentConversation>) => {
    setPending(true); setIssue(null);
    try { accept(await action()); } catch (error) { setIssue(error instanceof Error ? error.message : "요청에 실패했습니다."); } finally { setPending(false); }
  };
  /** `selection`은 다듬기 화면에서 고른 요소다. 에이전트는 그 요소를 고칠 대상으로 읽는다. */
  const send = async (text: string, selection?: AgentPageSelection, attachments: AgentAttachment[] = []) => {
    if (pending || contextMutation.current) return;
    setPending(true); setIssue(null);
    try {
      let target = id;
      if (!target) { const created = await agentRequest("", { contexts: context ? [context] : [] }); if (!mounted.current) return; select(created.id); accept(created); target = created.id; }
      requestId.current = requestId.current?.text === text ? requestId.current : { text, id: crypto.randomUUID() };
      accept(await agentRequest(`/${target}/messages`, { text, requestId: requestId.current.id, ...(selection ? { selection } : {}), ...(attachments.length ? { attachments } : {}), model: readAgentModel() })); requestId.current = null;
    } catch (error) { setIssue(error instanceof Error ? error.message : "보내지 못했습니다."); throw error; } finally { setPending(false); }
  };
  const toggleContext = async (ref: AgentContext) => {
    if (contextMutation.current || pending || conversation?.run?.status === "running" || (id && !conversation)) return;
    contextMutation.current = true; setPending(true); setIssue(null);
    try {
      if (!id) {
        const contexts = context && (context.kind !== ref.kind || context.id !== ref.id) ? [context, ref] : [ref];
        const created = await agentRequest("", { contexts });
        if (!mounted.current) return;
        select(created.id); accept(created);
      } else {
        const current = conversation!.contexts;
        const selected = current.some(item => item.kind === ref.kind && item.id === ref.id);
        if (!selected && current.length >= 10) throw new Error("한 대화에 자료를 최대 10개까지 연결할 수 있습니다.");
        const contexts = selected ? current.filter(item => item.kind !== ref.kind || item.id !== ref.id) : [...current, ref];
        accept(await agentRequest(`/${id}/context-selection`, { contexts, expectedVersion: conversation!.version }));
      }
    } catch (error) { setIssue(error instanceof Error ? error.message : "자료 선택을 저장하지 못했습니다."); }
    finally { contextMutation.current = false; setPending(false); }
  };
  /**
   * 부품에 답한다. 대화에 남는 글은 서버가 고른 선택지의 글로 만든다. 실패를 부품이 직접 보여 주도록 오류를 다시 던진다.
   * 같은 부품에 다시 보내면 같은 요청 id를 쓴다 — 응답을 받지 못하고 다시 누른 답이 두 번 들어가지 않는다.
   */
  const answerPart = async (partId: string, answer: { optionIds: string[] } | { values: { id: string; text: string }[] }) => {
    if (!id || pending) return;
    setPending(true); setIssue(null);
    try {
      replyIds.current[partId] ??= crypto.randomUUID();
      accept(await agentRequest(`/${id}/messages`, { requestId: replyIds.current[partId], reply: { partId, ...answer }, model: readAgentModel() }));
    } finally { setPending(false); }
  };
  const decide = async (path: string, decision: unknown) => {
    setPending(true); setIssue(null);
    try { accept(await agentRequest(`/${id}/${path}`, decision)); } finally { setPending(false); }
  };
  return { id, conversation, list, issue, pending, resolving, select, send, answerPart, toggleContext,
    attach: () => id && context ? perform(() => agentRequest(`/${id}/contexts`, { context })) : Promise.resolve(),
    cancel: () => perform(() => agentRequest(`/${id}/cancel`, {})),
    retry: () => perform(() => agentRequest(`/${id}/retry`, {})),
    /** 초안 승인 · 거절. 실패를 카드가 직접 보여 주도록 오류를 다시 던진다. */
    decideDraft: (draftId: string, decision: AgentRecordDraftDecision) => decide(`record-drafts/${draftId}`, decision),
    decideGoalDraft: (draftId: string, decision: AgentGoalDraftDecision) => decide(`goal-drafts/${draftId}`, decision),
    decidePlanDraft: (draftId: string, decision: AgentPlanDecision) => decide(`plan-drafts/${draftId}`, decision),
    decideReplanDraft: (draftId: string, decision: AgentReplanDecision) => decide(`replan-drafts/${draftId}`, decision),
    approve: (input: AgentApproval) => perform(() => agentRequest(`/${id}/approval`, input)),
    /**
     * 대화에서 시작한 제작의 공고 분석이 끝난 것을 에이전트가 알리게 한다. 서버가 답 하나를 시작하고 그 대화를 돌려준다.
     * 사용자가 누른 일이 아니므로 「보내는 중」으로 표시하지 않고, 실패는 부른 쪽(카드)이 받는다.
     */
    /** 대화에서 시작한 제작을 연다. 지금 단계의 카드가 붙은 대화를 받아들인다. 실패는 부른 쪽(카드)이 받는다. */
    openBrew: async (startId: string): Promise<void> => {
      const response = await fetch(`${base}/${id}/brew-starts/${startId}/open`, { method: "POST", cache: "no-store" });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message ?? "제작을 열지 못했습니다.");
      const opened = AgentBrewOpenResponseSchema.parse(payload).data;
      accept(opened.conversation);
    },
    announceBrew: async (startId: string) => { if (id) accept(await agentRequest(`/${id}/brew-starts/${startId}/announce`, {})); },
    /** 「재료 고르기」 카드의 「AI와 대화 시작」. 서버가 「AI 대화」 카드를 붙이고 에이전트가 첫 질문을 한다. 실패는 카드가 받는다. */
    beginInterview: (brewId: string) => decide(`brews/${brewId}/interview`, {}),
    /** 「AI 대화」 카드의 「디자인 고르기」. 서버가 구성을 맡기고 「디자인」 카드를 붙인다. 실패는 카드가 받는다. */
    beginDesign: (brewId: string) => decide(`brews/${brewId}/design`, {}),
    /** 「디자인」 카드의 「첫 화면 보기」. 서버가 디자인 대화에 그리기를 보내고 그 첫 화면의 카드를 붙인다. 실패는 카드가 받는다. */
    drawDesign: (brewId: string, styleId: string, layoutId: string, graphic: DesignGraphic) => decide(`brews/${brewId}/design/draw`, { styleId, layoutId, graphic }),
    /** 「디자인」 카드의 「이 스타일로 만들기」. 서버가 고른 첫 화면으로 생성을 맡기고 「생성」 카드를 붙인다. 실패는 카드가 받는다. */
    startGeneration: (brewId: string) => decide(`brews/${brewId}/generation`, {}),
    /** 에이전트가 저장한 지면 고침 되돌리기. 실패를 카드가 직접 보여 주도록 오류를 다시 던진다. */
    undoPageEdit: (editId: string) => decide(`page-edits/${editId}/undo`, {}),
    /** 에이전트가 저장한 기록 되돌리기. 기록은 휴지통으로 간다. 실패를 카드가 직접 보여 주도록 오류를 다시 던진다. */
    undoInterviewAnswer: (toolId: string) => decide(`interview-answers/${toolId}/undo`, {}),
    undoSavedRecord: (recordId: string) => decide(`saved-records/${recordId}/undo`, {}),
  };
}
