"use client";
import { createContext, startTransition, useCallback, useContext, useMemo, useState, useRef, useEffect } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import type { Route } from "next";
import { useChangedSinceMount } from "@/components/motion/useChangedSinceMount";
import { LogoMark } from "@/components/brand/Logo";
import { Icon } from "@/components/ui/Icon";
import { showToast } from "@/components/ui/toast";
import { AttachmentsProvider, ComposerAttachments, SentAttachments, WorkMaterialsCard, useAttachmentState } from "./WorkMaterials";
import { useRouter } from "next/navigation";
import { AssistantRuntimeProvider, useExternalStoreRuntime, useAui, useAuiState, type ThreadMessageLike, type ToolCallMessagePartComponent } from "@assistant-ui/react";
import { AgentChatAccessSchema, AgentResourceDetailSchema } from "@expresso/contracts";
import type { AgentContext, AgentMessage, AgentPageSelection, AiEditProposalDetail, CareerDocumentBootstrap } from "@expresso/contracts";
import { ResourcePreview, type PreviewResource } from "./ResourcePreview";
import { isBelowTool, toolPartFor, type ToolPartContext } from "./tool-parts";
import { AgentConsentDialog } from "./AgentConsentDialog";
import { BrewDesignCard } from "./BrewDesignCard";
import { BrewGenerationCard } from "./BrewGenerationCard";
import { DesignBrews } from "./design-brews";
import { BrewProgress } from "./BrewProgress";
import { BrewInterviewCard } from "./BrewInterviewCard";
import { BrewMaterialsCard } from "./BrewMaterialsCard";
import { BrewStartCard } from "./BrewStartCard";
import { ConversationSwitcher } from "./ConversationSwitcher";
import { useFlowingText } from "./useFlowingText";
import { useHeldTools } from "./useHeldTools";
import { AiProposalDiff } from "@/features/career-editor/ai/AiProposalDiff";
import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import { ToolGroupRoot, ToolGroupContent, ToolGroupTrigger } from "@/components/assistant-ui/elements/tool-group.aui";
import { Button } from "@/components/ui/button";
import type { ThreadGroupPart } from "@/components/assistant-ui/elements/thread.aui";
import type { PropsWithChildren, ReactNode } from "react";
import "@/styles/agent-chat-framework.css";
import { agentRequest, useAgentConversation } from "./useAgentConversation";
import { AGENT_CHAT_CLOSE, AGENT_CHAT_OPEN, AGENT_CONVERSATIONS_EVENT, peekAgentHandoff, takeAgentHandoff } from "./agent-handoff";
import { ToolStep } from "./ToolStep";
import styles from "./AgentChat.module.css";
import { AgentModelPicker } from "./AgentModelPicker";

/** 프레임워크 원본 Thread를 사용하고 도메인 도구의 승인 화면만 확장합니다. */
const ChatContext = createContext<ReturnType<typeof useAgentConversation> | null>(null);
/** 공고 상세 우측 레일에서 여는 대화의 공고. 첫 화면과 시작 제안이 이 공고를 기준으로 바뀐다. */
export type AgentChatJob = { id: string; title: string; company: string };
const JobContext = createContext<AgentChatJob | null>(null);
/** 새 대화가 무엇을 하러 열렸는가. 「새 포트폴리오」(`/home?new=portfolio`)는 포트폴리오를 시작하는 세 갈래를 보인다. */
const WelcomeContext = createContext<"portfolio" | null>(null);
/**
 * 다듬기 화면에서 연 대화의 지면. 첫 화면 · 입력창 위 대상 표시 · 고침 카드의 되돌리기가 이것을 본다. `revision`은 화면이
 * 보고 있는 최신 판 번호다 — 고침 카드는 자기 판이 최신이 아니면 되돌리기를 막는다.
 */
export type AgentChatPage = { portfolioId: string; title: string; revision: number; selection: AgentPageSelection | null };
const PageContext = createContext<AgentChatPage | null>(null);
/** 지금 말을 보낼 수 있는가(사용 설정 · 동의 · 이번 달 크레딧). 부품이 답을 받을지 정할 때 쓴다. */
const SendContext = createContext(false);
/**
 * 고침 카드의 판이 화면의 최신 판인가. 화면이 더 뒤의 판을 보고 있을 때만 false다. 고침 직후 화면이 아직 옛 판을 보고 있으면
 * (새로고침 전) 모르는 것(undefined)으로 두고 서버가 판단한다.
 */
function pageEditLatest(page: AgentChatPage | null, edit: { portfolioId: string; revision: number }) {
  if (page?.portfolioId !== edit.portfolioId) return undefined;
  return page.revision === edit.revision ? true : page.revision > edit.revision ? false : undefined;
}
function AssistantIdentity() {
  const running = useAuiState(s => s.message.status?.type === "running");
  return <div className={styles.identity}><LogoMark size={20} /><span>Expresso AI</span>{running ? <span className={styles.working}>함께 살펴보는 중</span> : null}</div>;
}
const STARTERS = [
  { icon: "target", title: "공고와 경험 비교", description: "이 기회에 맞는 내 경험 찾기", prompt: "연결한 공고의 요구사항과 내 커리어 기록을 비교해 줘." },
  { icon: "chat-circle-dots", title: "경험 구체화", description: "역할과 성과를 질문으로 정리", prompt: "내 커리어 기록에서 역할·행동·성과가 부족한 부분을 질문해 줘." },
  { icon: "pencil-line", title: "기록 다듬기", description: "더 잘 읽히는 문장으로 제안", prompt: "연결한 기록의 문장을 다듬는 변경 제안을 만들어 줘." },
];
/** 공고 하나만 연결된 대화에서도 답할 수 있는 것만 둔다 — 기록을 연결해야 하는 제안은 없다. */
const JOB_STARTERS = [
  { icon: "list-checks", title: "요건과 내 기록 비교", prompt: "이 공고의 자격 요건을 내 커리어 기록과 비교해 줘. 근거가 있는 요건과 근거가 약하거나 없는 요건을 나눠서 알려 줘." },
  { icon: "magnifying-glass", title: "이 공고가 보는 역량", prompt: "이 공고가 가장 중요하게 보는 역량과 경험을 우선순위대로 정리해 줘." },
  { icon: "chat-circle-dots", title: "부족한 요건 보완 질문", prompt: "근거가 약하거나 없는 요건부터 내 경험을 확인할 질문을 한 번에 하나씩 해 줘." },
];
function useStarter() {
  const runtime = useAui();
  const welcome = useRef<HTMLDivElement>(null);
  const start = (prompt: string) => { runtime.thread.composer().setText(prompt); welcome.current?.closest(".aui-thread-root")?.querySelector<HTMLTextAreaElement>(".aui-composer-input")?.focus(); };
  return { welcome, start };
}
function ChatWelcome() {
  const job = useContext(JobContext);
  const page = useContext(PageContext);
  const welcome = useContext(WelcomeContext);
  return job ? <JobWelcome job={job} /> : page ? <PageWelcome page={page} /> : welcome === "portfolio" ? <PortfolioWelcome /> : <GeneralWelcome />;
}
/** 「새 포트폴리오」의 세 갈래. 입력창에 말을 넣고, 공고 주소 · 글은 사용자가 이어 붙인다. */
const PORTFOLIO_STARTERS = [
  { icon: "briefcase", title: "공고로 만들기", description: "지원할 공고에 맞춰", prompt: "지원할 공고에 맞춰 포트폴리오를 만들고 싶어. 맞는 공고부터 같이 찾아 줘." },
  { icon: "link", title: "공고 주소나 글로 만들기", description: "목록에 없는 공고를 붙여 넣어", prompt: "이 공고로 포트폴리오를 만들어 줘.\n" },
  { icon: "note-pencil", title: "공고 없이 만들기", description: "보여 주고 싶은 것에 맞춰", prompt: "공고 없이 포트폴리오를 만들고 싶어." },
];
function PortfolioWelcome() {
  const { welcome, start } = useStarter();
  return <div ref={welcome} className={styles.welcome}>
    <div className={styles.welcomeMark}><LogoMark size={44} /></div>
    <h1>새 포트폴리오</h1>
    <p>지원할 공고가 있으면 공고에 맞춰, 없으면 보여 주고 싶은 것에 맞춰 만듭니다.</p>
    <div className={styles.starters}>{PORTFOLIO_STARTERS.map(item => <Button key={item.title} variant="ghost" className={styles.starter} onClick={() => start(item.prompt)}><Icon name={item.icon} size={19} /><strong>{item.title}</strong><span>{item.description}</span><Icon name="arrow-up-right" size={14} /></Button>)}</div>
  </div>;
}
/** 다듬기 화면의 시작 제안. 모두 고른 요소 하나를 고치는 말이라 요소를 고르기 전에는 막는다. */
const PAGE_STARTERS = [
  { icon: "arrows-in-line-horizontal", title: "더 짧게 다듬기", prompt: "이 요소의 글을 뜻은 그대로 두고 더 짧게 다듬어 줘." },
  { icon: "chart-bar", title: "성과가 먼저 보이게", prompt: "이 요소에서 성과와 수치가 먼저 읽히도록 고쳐 줘. 출처에 없는 수치는 넣지 마." },
  { icon: "text-aa", title: "제목을 강조색으로", prompt: "이 요소의 제목을 강조색으로 바꿔 줘." },
];
function PageWelcome({ page }: { page: AgentChatPage }) {
  const { welcome, start } = useStarter();
  return <div ref={welcome} className={styles.jobWelcome}>
    <span className={styles.jobCompany}>{page.title}</span>
    <h1 className={styles.jobTitle}>{page.selection ? page.selection.label : "고칠 요소를 고르세요"}</h1>
    <p>{page.selection ? "이 요소를 말로 고칩니다. 고친 내용은 새 판으로 저장되고 되돌릴 수 있습니다." : "지면이나 목차에서 요소를 고르면 그 요소를 말로 고칩니다."}</p>
    <div className={styles.jobStarters}>{PAGE_STARTERS.map(item => <Button key={item.title} variant="ghost" className={styles.jobStarter} disabled={!page.selection} onClick={() => start(item.prompt)}><Icon name={item.icon} size={16} /><span>{item.title}</span><Icon name="arrow-up-right" size={13} /></Button>)}</div>
  </div>;
}
/** 보낼 말이 가리킬 요소. 다듬기 화면에서 요소를 골랐을 때만 입력창 위에 보인다. */
/** 입력창 위 — 고칠 요소와 붙일 그림. */
function ComposerHead() {
  const state = useContext(ChatContext)!;
  return <><BrewProgress conversation={state.conversation} disabled={state.pending || state.conversation?.run?.status === "running"} onInterview={state.beginInterview} onDesign={state.beginDesign} onResume={async brewId => { Array.from(document.querySelectorAll<HTMLElement>(`[data-brew-progress="${brewId}"]`)).at(-1)?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); }} /><ComposerTarget /><ComposerAttachments /></>;
}
/** 보내기 단추 앞 — 이 대화의 다음 답을 만들 모델. 홈 입력창의 단추와 같은 값이다. */
function ComposerModel() { return <AgentModelPicker className={styles.composerModel} />; }
/** 보낸 말 위 — 가리킨 요소와 붙인 그림. */
function UserMessageHead() { return <><UserMessageTarget /><SentAttachments /></>; }
function ComposerTarget() {
  const selection = useContext(PageContext)?.selection;
  if (!selection) return null;
  return <div className={styles.target} aria-label="고칠 요소"><Icon name="cursor-click" size={12} /><span>{selection.label}</span></div>;
}
/** 보낸 말이 가리킨 요소. 저장된 메시지의 selection을 그대로 보인다. */
function UserMessageTarget() {
  const selection = useAuiState(s => (s.message.metadata.custom as { selection?: AgentPageSelection } | undefined)?.selection);
  if (!selection) return null;
  return <div className={`${styles.target} ${styles.sentTarget}`}><Icon name="cursor-click" size={12} /><span>{selection.label}</span></div>;
}
function JobWelcome({ job }: { job: AgentChatJob }) {
  const { welcome, start } = useStarter();
  return <div ref={welcome} className={styles.jobWelcome}>
    <span className={styles.jobCompany}>{job.company}</span>
    <h1 className={styles.jobTitle}>{job.title}</h1>
    <p>이 공고를 기준으로 내 기록을 살펴봅니다.</p>
    <div className={styles.jobStarters}>{JOB_STARTERS.map(item => <Button key={item.title} variant="ghost" className={styles.jobStarter} onClick={() => start(item.prompt)}><Icon name={item.icon} size={16} /><span>{item.title}</span><Icon name="arrow-up-right" size={13} /></Button>)}</div>
  </div>;
}
function GeneralWelcome() {
  const { welcome, start } = useStarter();
  return <div ref={welcome} className={styles.welcome}>
    <div className={styles.welcomeMark}><LogoMark size={44} /></div>
    <span className={styles.eyebrow}>내 기록에서, 다음 기회까지</span>
    <h1>내 경험을,<br /><span>다음 기회로.</span></h1>
    <p>관심 있는 공고와 커리어 기록을 연결해 주세요.<br />어떤 경험을 보여줄지 함께 정리합니다.</p>
    <div className={styles.starters}>{STARTERS.map(item => <Button key={item.title} variant="ghost" className={styles.starter} onClick={() => start(item.prompt)}><Icon name={item.icon} size={19} /><strong>{item.title}</strong><span>{item.description}</span><Icon name="arrow-up-right" size={14} /></Button>)}</div>
  </div>;
}
/** 작업 흔적의 아이콘. 키는 서버가 보내는 도구 이름(platform/agent/runtime.ts의 step 이름)이다. */
const TOOL_ICONS: Record<string, string> = {
  "기록 목록 확인": "list-bullets", "기록 읽기": "book-open-text", "요건 대조": "list-checks", "새 기록 초안": "note-pencil", "구직 목표 변경": "target", "기록 변경 제안": "pencil-line",
  "보완점 정리": "target", "준비 계획 초안": "calendar-check", "계획 진행 확인": "chart-line-up", "계획 재배치 초안": "arrows-clockwise",
  "지면 요소 읽기": "cursor-click", "지면 요소 고침": "pencil-simple-line", "기억 갱신": "bookmark-simple", "기록 저장": "note-pencil",
  "약속": "calendar-check", "약속 갱신": "calendar-check", "목표 요건 집계": "chart-bar", "목표 진단": "chart-bar", "기록에 더하기": "pencil-line", "공고 찾기": "briefcase", "활동 찾기": "trophy", "비교 표": "table",
  "포트폴리오 제작": "coffee", "재료 고르기": "list-checks", "AI 대화": "chat-circle-dots", "답 저장": "floppy-disk", "디자인": "palette", "견본 다시 받기": "swatches", "첫 화면 고치기": "pencil-simple-line", "생성": "magic-wand", "레포 읽기": "github-logo", "작업물 붙이기": "images",
};
/**
 * 도구 호출 하나를 작업 흔적의 한 단계로 그린다. 결과의 모양으로 단계 아래를 나눈다 — 요건 대조 · 보완점 · 새 기록 · 준비 계획 ·
 * 재배치는 카드(카드가 요약을 담으므로 단계 요약은 비운다), 기록 변경 제안은 승인 화면, 그 밖은 요약만. 승인 · 거절은 AI를 부르지 않으므로 실행 중에만 막는다.
 */
const RecordTool: ToolCallMessagePartComponent = props => {
  const state = useContext(ChatContext)!;
  const page = useContext(PageContext);
  const tool = state.conversation?.messages.flatMap(message => message.tools).find(tool => tool.id === props.toolCallId);
  const busy = state.pending || state.conversation?.run?.status === "running";
  const name = tool?.name ?? props.toolName;
  const savedAnswers = state.conversation?.messages.flatMap(message => message.tools).filter(item => item.name === "답 저장" && item.status === "complete").length ?? 0;
  const step = (detail: ReactNode, summary: string | null = tool?.summary ?? null) => <ToolStep status={tool?.status ?? (props.status.type === "running" ? "running" : "complete")} icon={TOOL_ICONS[name] ?? "wrench"} title={name} summary={summary ?? undefined}>{detail}</ToolStep>;
  // 방금 붙은 카드는 잠시 진행 중으로만 보인다(`useHeldTools`).
  if (useContext(HeldContext).has(props.toolCallId)) return <ToolStep status="running" icon={TOOL_ICONS[name] ?? "wrench"} title={name} />;
  // 대화에서 시작한 제작. 진행과 결과는 카드가 서버에서 읽는다. 제작을 여는 일은 AI를 부르지 않으므로 실행 중에만 막는다.
  if (tool?.brewStart) return step(<BrewStartCard conversationId={state.id} start={tool.brewStart} disabled={busy} onOpen={() => state.openBrew(tool.brewStart!.startId)} onAnnounce={() => state.announceBrew(tool.brewStart!.startId)} />, null);
  // 서버가 붙인 「재료 고르기」. 목록과 고른 것은 카드가 읽고 저장한다. 고르기는 AI를 부르지 않아 답이 도는 동안에도 쓸 수 있지만,
  // 「AI와 대화 시작」은 에이전트의 답을 시작하므로 그동안 막는다.
  // 인터뷰를 열면 제작이 다음 단계로 가므로 그때 다시 읽어 잠근다.
  if (tool?.brewMaterials) { const { brewId } = tool.brewMaterials; const continues = !!state.conversation?.messages.some(message => message.tools.some(item => item.brewInterview?.brewId === brewId)); return step(<BrewMaterialsCard materials={tool.brewMaterials} disabled={busy} continuesInChat={continues} refreshKey={continues ? 1 : 0} onBegin={() => state.beginInterview(brewId)} />, null); }
  // 서버가 붙인 「AI 대화」. 근거와 답한 질문은 카드가 읽는다. 답을 저장할 때마다 다시 읽는다 — 대화의 판은 글이 흐르는 동안에도 올라가므로 쓰지 않는다.
  // 「디자인 고르기」는 이 대화에서 디자인을 연다. 연 뒤에는 대화 아래의 「디자인」 카드가 이어 가므로 잠긴 카드에 링크를 두지 않는다.
  if (tool?.brewInterview) { const { brewId } = tool.brewInterview; return step(<BrewInterviewCard interview={tool.brewInterview} refreshKey={savedAnswers} continuesInChat={!!state.conversation?.messages.some(message => message.tools.some(item => item.brewDesign?.brewId === brewId))} onDesign={() => state.beginDesign(brewId)} />, null); }
  // 서버가 붙인 「디자인」. 디자인 대화의 답 하나를 그린다. 「첫 화면 보기」만 이 대화의 경로로 보내 그 카드가 대화에 붙는다.
  if (tool?.brewDesign) return step(<div data-brew-progress={tool.brewDesign.brewId}><BrewDesignCard design={tool.brewDesign} /></div>, null);
  // 에이전트가 받은 작업물을 기록에 붙였다. 무엇을 어느 기록에 붙였는지 보인다.
  if (tool?.workMaterials) return step(<WorkMaterialsCard materials={tool.workMaterials} />, null);
  // 서버가 붙인 「생성」. 진행은 제작별 상태가 읽고, 지면이 서면 가운데 무대로 간다.
  if (tool?.brewGeneration) return step(<div data-brew-progress={tool.brewGeneration.brewId}><BrewGenerationCard generation={tool.brewGeneration} /></div>, null);
  // 카드는 등록표(tool-parts.tsx)가 정한다. 카드가 요약을 담으므로 단계 요약은 비운다.
  const part = tool ? toolPartFor(tool) : undefined;
  if (tool && part?.placement === "trace") return step(part.render(tool, partContext(state, page, busy, false)), null);
  return step(tool?.proposal ? <Proposal proposal={tool.proposal} beforeDocument={tool.beforeDocument} undone={tool.undone} /> : null);
};
/** 등록표의 항목이 받아 쓰는 상태와 동작. */
function partContext(state: ReturnType<typeof useAgentConversation>, page: AgentChatPage | null, busy: boolean, canAnswer: boolean): ToolPartContext {
  return {
    conversationId: state.id, conversationVersion: state.conversation?.version, busy, canAnswer,
    pageEditLatest: edit => pageEditLatest(page, edit),
    decideDraft: state.decideDraft, decideGoalDraft: state.decideGoalDraft, decidePlanDraft: state.decidePlanDraft, decideReplanDraft: state.decideReplanDraft,
    undoPageEdit: state.undoPageEdit, answerPart: state.answerPart, undoSavedRecord: state.undoSavedRecord, undoInterviewAnswer: state.undoInterviewAnswer,
  };
}
/**
 * 답변 글 아래의 부품. 작업 흔적 밖에 그린다 — 사용자에게 건네는 화면은 에이전트가 한 일의 기록이 아니다.
 * 답을 받는 것은 마지막 답변의 부품뿐이다. 실행 중이거나 보낼 수 없는 상태에서도 받지 않는다.
 */
function BelowParts() {
  const state = useContext(ChatContext)!;
  const page = useContext(PageContext);
  const canSend = useContext(SendContext);
  const messageId = useAuiState(s => s.message.id);
  const messages = state.conversation?.messages ?? [];
  const index = messages.findIndex(message => message.id === messageId);
  const held = useContext(HeldContext);
  const tools = index < 0 ? [] : messages[index]!.tools.filter(tool => isBelowTool(tool) && !held.has(tool.id));
  if (!tools.length) return null;
  const busy = state.pending || state.conversation?.run?.status === "running";
  const context = partContext(state, page, busy, canSend && !busy && index === messages.length - 1);
  return <div className={styles.belowParts}>{tools.map(tool => <div key={tool.id}>{toolPartFor(tool)!.render(tool, context)}</div>)}</div>;
}
function ExpandedTools({ group, children }: PropsWithChildren<{ group: ThreadGroupPart }>) {
  return <ToolGroupRoot variant="ghost" defaultOpen><ToolGroupTrigger count={group.indices.length} active={group.status.type === "running"} /><ToolGroupContent><div className={styles.trace}>{children}</div></ToolGroupContent></ToolGroupRoot>;
}
function Proposal({ proposal, beforeDocument, undone }: { proposal: AiEditProposalDetail; beforeDocument?: CareerDocumentBootstrap["document"] | undefined; undone?: boolean | undefined }) {
  const state = useContext(ChatContext)!; const router = useRouter();
  const [commands, setCommands] = useState(new Set(proposal.commands.map((_, i) => i)));
  const [properties, setProperties] = useState(new Set(proposal.propertyChanges.map((_, i) => i)));
  // 적용 · 거절 · 되돌리기로 바뀐 상태 문구만 떠오른다. 값이 바뀔 때마다 새로 그려 다시 돈다.
  const status = undone ? "undone" : proposal.status;
  const swapped = useChangedSinceMount(status);
  const toggle = (current: Set<number>, index: number) => { const next = new Set(current); if (next.has(index)) next.delete(index); else next.add(index); return next; };
  return <><AiProposalDiff proposal={proposal} document={beforeDocument ?? null} commandIndexes={commands} propertyChangeIndexes={properties} onCommandToggle={index => setCommands(current => toggle(current, index))} onPropertyToggle={index => setProperties(current => toggle(current, index))} />
    <p key={status} className={`${styles.proposalStatus} ${swapped ? "ex-anim-reveal" : ""}`} data-state={status}>{undone ? "변경을 되돌렸습니다." : proposal.status === "applied" ? "기록에 적용했습니다." : proposal.status === "ready" ? "검토 후 적용해 주세요." : proposal.status === "rejected" ? "제안을 거절했습니다." : "제안을 더 이상 적용할 수 없습니다."}</p>
    {proposal.status === "ready" ? <div className={styles.actions}><Button className={styles.applyButton} disabled={state.pending || state.conversation?.run?.status === "running" || !(commands.size + properties.size)} onClick={() => void state.approve({ proposalId: proposal.proposalId, action: "apply", expectedDocumentVersion: proposal.baseDocumentVersion, commandIndexes: [...commands], propertyChangeIndexes: [...properties] }).then(() => router.refresh())}>선택한 변경 적용</Button><Button variant="outline" disabled={state.pending} onClick={() => void state.approve({ proposalId: proposal.proposalId, action: "reject", expectedDocumentVersion: proposal.baseDocumentVersion })}>거절</Button></div> : null}
    {proposal.status === "applied" && !undone ? <Button variant="outline" disabled={state.pending} onClick={() => void state.approve({ proposalId: proposal.proposalId, action: "undo", expectedDocumentVersion: proposal.appliedDocumentVersion! }).then(() => router.refresh())}>변경 되돌리기</Button> : null}
  </>;
}
/** 홈의 입력창이 대화를 시작하며 이 입력창 자리로 옮겨 오는 전환. 홈의 입력창과 이름 · 타입이 같아야 짝이 된다. */
const HOME_COMPOSER_TRANSITION = { name: "agent-composer", share: { [AGENT_CHAT_OPEN]: "composer-morph", [AGENT_CHAT_CLOSE]: "composer-return" } };
const NO_MESSAGES: AgentMessage[] = [];
/** 방금 붙어 아직 진행 중으로 보이는 카드의 id. */
const HeldContext = createContext<ReadonlySet<string>>(new Set());
const convertMessage = (message: AgentMessage): ThreadMessageLike => ({
  id: message.id, role: message.role, createdAt: new Date(message.createdAt),
  ...(message.selection || message.attachments?.length ? { metadata: { custom: { ...(message.selection ? { selection: message.selection } : {}), ...(message.attachments?.length ? { attachments: message.attachments } : {}) } } } : {}),
  content: [
    // 답변 글 아래에 그리는 부품(등록표의 below)은 작업 흔적에 넣지 않는다. BelowParts가 저장된 메시지에서 직접 그린다.
    ...message.tools.filter(tool => !isBelowTool(tool) && !(tool.status === "failed" && tool.summary === "도구 입력이 맞지 않아 다시 씁니다." && message.text.trim())).map(tool => ({ type: "tool-call" as const, toolCallId: tool.id, toolName: tool.name, args: {}, argsText: "{}", ...(tool.status === "running" ? {} : { result: { summary: tool.summary }, isError: tool.status === "failed" }) })),
    { type: "text", text: message.text },
  ],
});
export function AgentChat({ job, page, standalone = false, fresh = false, chatId = null, newHref, onRunningChange, stageHost = null, welcome = null, ...props }: {
  context?: AgentContext; contextLabel?: string; standalone?: boolean; job?: AgentChatJob;
  /** 참이면 주소에 적힌 대화만 연다. 홈이 쓴다 — 홈의 입력창이 넘긴 말(`agent-handoff`)이 있으면 그 말로 대화를 시작한다. */
  fresh?: boolean;
  /** 새 대화의 시작 화면. 「새 포트폴리오」가 `portfolio`를 넘긴다. */
  welcome?: "portfolio" | null;
  /** `fresh`일 때 주소에 적힌 대화(`?chat=`). 서버가 읽어 넘겨, 첫 렌더부터 그 대화를 불러온다. */
  chatId?: string | null;
  /** 「새 대화」가 갈 곳. 홈에서는 대화 전의 홈 화면으로 돌아간다. 주지 않으면 이 자리에서 대화를 비운다. */
  newHref?: string;
  /** 다듬기 화면의 지면. 대화는 이 포트폴리오가 연결된 가장 최근 대화로 열리고, 보내는 말에 고른 요소가 붙는다. */
  page?: AgentChatPage;
  /** 응답 진행 여부가 바뀔 때. 레일이 접혀 있으면 머리의 채팅 버튼이 진행 표시를 그린다. */
  onRunningChange?: ((running: boolean) => void) | undefined;
  /**
   * 대화에서 만드는 지면을 여는 자리. 공고 화면이 왼쪽 본문 자리를 준다(대화는 이미 오른쪽 레일에 있다). 주지 않으면 독립 채팅은
   * 대화 창 안에 자리를 두고, 지면이 서면 지면이 가운데를 차지하고 대화가 오른쪽으로 옮긴다. 그 밖의 자리(다듬기 화면 등)는 열지 않는다.
   */
  stageHost?: HTMLElement | null;
}) {
  const context: AgentContext | undefined = job ? { kind: "job", id: job.id } : page ? { kind: "portfolio", id: page.portfolioId } : props.context;
  const contextLabel = job?.title ?? page?.title ?? props.contextLabel;
  const state = useAgentConversation(context, job || page ? { restore: "context" } : fresh ? { restore: "url", initialId: chatId } : {});
  // 요청 실패는 입력 칸 아래가 아니라 알림으로 띄운다. 같은 글이 이어서 나면 알림이 하나만 남는다.
  useEffect(() => { if (state.issue) showToast(state.issue, "danger"); }, [state.issue]);
  const router = useRouter();
  // 홈에서 넘겨받은 말. 대화를 만들고 보내기 전, 첫 렌더부터 사용자 말풍선으로 그린다 — 그래야 대화 화면의 첫 장면에
  // 시작 화면이 아니라 보낸 말이 있다. 서버의 사용자 메시지가 오면 같은 id로 바꿔 그려 말풍선이 다시 마운트되지 않는다.
  // 보낼 수 없게 되면(동의 · 크레딧 · 권한 오류 · 생성이나 전송 실패) 거두고 입력창에 글을 둔다.
  const [arrival, setArrival] = useState<{ id: string; text: string; createdAt: string } | null>(() => {
    const handoff = fresh ? peekAgentHandoff() : null;
    return handoff && handoff.deliver !== false ? { id: crypto.randomUUID(), text: handoff.text, createdAt: new Date().toISOString() } : null;
  });
  const [preview, setPreview] = useState<PreviewResource | null>(null);
  const [contextTitles, setContextTitles] = useState<Record<string, string>>({});
  const contextKeys = (state.conversation?.contexts ?? []).map(ref => `${ref.kind}:${ref.id}`).join(",");
  useEffect(() => {
    const controller = new AbortController();
    const missing = contextKeys.split(",").filter(key => key && !contextTitles[key]);
    if (!missing.length) return;
    void Promise.all(missing.map(async key => {
      const [kind, id] = key.split(":");
      const path = kind === "job" ? "jobs" : kind === "record" ? "records" : "portfolios";
      try {
        const response = await fetch(`/api/agent/resources/${path}/${id}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) return null;
        return [key, AgentResourceDetailSchema.parse(await response.json()).data.title] as const;
      } catch { return null; }
    })).then(entries => {
      const titles = Object.fromEntries(entries.filter(entry => entry !== null));
      if (!controller.signal.aborted && Object.keys(titles).length) setContextTitles(current => ({ ...current, ...titles }));
    });
    return () => controller.abort();
  }, [contextKeys, contextTitles]);
  const toggleContext = (ref: AgentContext, title: string) => { setContextTitles(current => ({ ...current, [`${ref.kind}:${ref.id}`]: title })); void state.toggleContext(ref); };
  const contextDisabled = state.pending || state.conversation?.run?.status === "running" || (!!state.id && !state.conversation);
  const [access, setAccess] = useState<ReturnType<typeof AgentChatAccessSchema.parse>["data"] | null>(null);
  const [accessError, setAccessError] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  useEffect(() => { if (standalone && access?.enabled && access.consentRequired) setConsentOpen(true); }, [standalone, access?.enabled, access?.consentRequired]);
  useEffect(() => { const controller = new AbortController(); void fetch("/api/agent/access", { signal: controller.signal, cache: "no-store" }).then(async response => { if (!response.ok) throw new Error("access"); setAccess(AgentChatAccessSchema.parse(await response.json()).data); }).catch(() => { if (!controller.signal.aborted) setAccessError(true); }); return () => controller.abort(); }, []);
  // 모든 계정이 서버 인증으로 대화한다. 이번 달 크레딧을 다 쓴 계정만 보내지 못한다(개인 키를 등록한 계정은 한도를 보지 않는다).
  const canSend = !!access?.enabled && !access.consentRequired && !access.creditsExhausted;
  const running = state.conversation?.run?.status === "running";
  /**
   * 서버가 시작한 답(대화에서 시작한 제작의 분석 완료 알림)은 사용자가 보낸 말 없이 붙는다. 스레드는 사용자가 보낸 말을 따라
   * 내려가므로, 이런 답은 화면 아래에 가려진 채 붙는다. 답변이 답변 뒤에 바로 붙었으면 그 답이 보이게 끝까지 내린다.
   */
  const root = useRef<HTMLElement>(null);
  const [previous, latest] = (state.conversation?.messages ?? []).slice(-2);
  const serverStarted = previous?.role === "assistant" && latest?.role === "assistant" ? latest.id : null;
  const grown = serverStarted ? latest!.text.length : 0;
  const followed = useRef<string | null>(null);
  useEffect(() => {
    if (!serverStarted) return;
    // 답변의 자리와 글이 그려진 뒤에 내린다. 처음 붙을 때는 반드시 내리고, 글이 이어지는 동안에는 사람이 아래쪽을 보고 있을 때만 따라간다.
    const timer = window.setTimeout(() => {
      const node = root.current?.querySelector<HTMLElement>('[data-slot="aui_thread-viewport"]');
      if (!node) return;
      const first = followed.current !== serverStarted;
      followed.current = serverStarted;
      if (first || node.scrollHeight - node.scrollTop - node.clientHeight < node.clientHeight / 2) node.scrollTo({ top: node.scrollHeight });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [serverStarted, grown]);
  useEffect(() => { onRunningChange?.(running); }, [onRunningChange, running]);
  // 답변 한 번이 끝나면 크레딧이 줄었다. 사이드바는 공용 레이아웃이라 화면을 옮겨도 다시 읽지 않으므로
  // 여기서 한 번 다시 그린다. 같은 대화 안에서 실행 중 → 끝남으로 바뀔 때만 부른다.
  const runSeen = useRef<{ id: string | null; running: boolean }>({ id: null, running: false });
  useEffect(() => {
    const id = state.conversation?.id ?? null;
    const before = runSeen.current;
    runSeen.current = { id, running };
    if (before.id === id && before.running && !running) router.refresh();
  }, [router, running, state.conversation?.id]);
  const attachmentState = useAttachmentState();
  const serverMessages = state.conversation?.messages;
  // 실행 중인 답변은 0.5초마다 오는 묶음을 고르게 흘려 보인다.
  const flowing = useFlowingText(serverMessages ?? NO_MESSAGES, running);
  // 방금 붙은 카드는 1초쯤 진행 중으로 보인 뒤 펼친다.
  const held = useHeldTools(state.conversation?.id ?? null, serverMessages);
  const messages = useMemo(() => {
    const list = flowing;
    if (!arrival) return list;
    const first = list.find(message => message.role === "user");
    if (!first) return [...list, { id: arrival.id, role: "user" as const, text: arrival.text, tools: [], createdAt: arrival.createdAt }];
    return list.map(message => message === first ? { ...message, id: arrival.id } : message);
  }, [flowing, arrival]);
  const arrivalId = arrival?.id;
  const convert = useCallback((message: AgentMessage): ThreadMessageLike => {
    const converted = convertMessage(message);
    if (message.id !== arrivalId) return converted;
    return { ...converted, metadata: { ...converted.metadata, custom: { ...converted.metadata?.custom, arrival: true } } };
  }, [arrivalId]);
  const runtime = useExternalStoreRuntime({ messages, convertMessage: convert, isRunning: running, isLoading: !arrival && (state.resolving || (!!state.id && !state.conversation)), isDisabled: !!preview || !canSend || state.pending || state.resolving || (!!state.id && !state.conversation), onNew: async message => {
    const text = message.content.filter(part => part.type === "text").map(part => part.text).join("\n");
    // 올리는 중인 그림이 있으면 보내지 않고 글을 돌려 둔다 — 그림 없이 말만 가면 에이전트가 붙일 것이 없다.
    const attachments = attachmentState.take();
    if (!attachments) { showToast("그림을 올리는 중입니다. 다 올라간 뒤 다시 보내 주세요."); runtime.thread.composer.setText(text); return; }
    try { await state.send(text, page?.selection ?? undefined, attachments); } catch { runtime.thread.composer.setText(text); }
  }, onCancel: state.cancel });
  // 지면 고침이 저장되거나 되돌려지면 화면의 미리보기 · 판 번호를 다시 불러온다. 처음 불러온 대화의 카드로는 다시 부르지 않는다.
  const pageEdits = (state.conversation?.messages ?? []).flatMap(message => message.tools).flatMap(tool => tool.pageEdit && tool.status === "complete" ? [`${tool.pageEdit.editId}:${tool.pageEdit.undone}`] : []).join(",");
  const seenEdits = useRef<{ id: string | null; edits: string } | null>(null);
  useEffect(() => {
    if (!state.conversation) return;
    const seen = seenEdits.current;
    seenEdits.current = { id: state.conversation.id, edits: pageEdits };
    if (page && seen?.id === state.conversation.id && seen.edits !== pageEdits) router.refresh();
  }, [page, pageEdits, router, state.conversation]);
  // 홈의 입력창이 넘긴 말. 자료가 있으면 그 자료를 연결한 대화를 만들고, 보낼 수 있으면 바로 보낸다.
  // 동의나 키가 없어 못 보내면 입력창에 남겨 둔다 — 동의 창이 이 화면에서 열린다.
  const handoffDone = useRef(false);
  const selectConversation = state.select;
  useEffect(() => {
    if (!fresh || !access || handoffDone.current) return;
    handoffDone.current = true;
    const handoff = takeAgentHandoff();
    if (!handoff) { setArrival(null); return; }
    const hold = () => { setArrival(null); runtime.thread.composer.setText(handoff.text); };
    if (!canSend) setArrival(null);
    void (async () => {
      try {
        const created = await agentRequest("", { contexts: handoff.contexts });
        selectConversation(created.id);
        if (!canSend) { runtime.thread.composer.setText(handoff.text); return; }
        await agentRequest(`/${created.id}/messages`, { text: handoff.text, requestId: crypto.randomUUID() });
      } catch { hold(); }
    })();
  }, [fresh, access, canSend, runtime, selectConversation]);
  // 권한을 확인하지 못하면 넘겨받은 말을 보내지 못한다. 말풍선을 거두고 입력창에 둔다.
  useEffect(() => {
    if (!fresh || !accessError || handoffDone.current) return;
    handoffDone.current = true;
    setArrival(null);
    const handoff = takeAgentHandoff();
    if (handoff) runtime.thread.composer.setText(handoff.text);
  }, [fresh, accessError, runtime]);
  // 사이드바의 「최근 대화」가 새 대화와 바뀐 제목을 바로 보이도록 목록을 알린다(`SidebarConversations`가 듣는다).
  const conversationRows = JSON.stringify(state.list.map(({ id, title }) => ({ id, title })));
  useEffect(() => {
    if (standalone) window.dispatchEvent(new CustomEvent(AGENT_CONVERSATIONS_EVENT, { detail: JSON.parse(conversationRows) }));
  }, [standalone, conversationRows]);
  // 제작 ID → 그 제작의 「생성」 카드가 가리키는 생성 ID. 마지막이 가장 최근이다.
  const generationKey = (state.conversation?.messages ?? []).flatMap(message => message.tools).flatMap(tool => (tool.brewGeneration ? [`${tool.brewGeneration.brewId}:${tool.brewGeneration.generationId}`] : [])).join(",");
  const generationCards = useMemo(() => {
    const cards: Record<string, string[]> = {};
    for (const entry of generationKey ? generationKey.split(",") : []) { const [brewId, generationId] = entry.split(":") as [string, string]; (cards[brewId] ??= []).push(generationId); }
    return cards;
  }, [generationKey]);
  /**
   * 가운데에 열린 지면. 열고 닫을 때 화면 전환으로 잇는다 — 독립 채팅에서는 대화가 오른쪽으로 옮겨 가고 지면이 가운데에 들어온다.
   * 움직임을 줄이도록 설정했거나 전환을 지원하지 않는 브라우저에서는 바로 바꾼다.
   */
  const [stageSlot, setStageSlot] = useState<HTMLDivElement | null>(null);
  const host = stageHost ?? (standalone ? stageSlot : null);
  const [stagedBrew, setStagedBrew] = useState<string | null>(null);
  const stagedRef = useRef(stagedBrew);
  stagedRef.current = stagedBrew;
  const onStage = useCallback((brewId: string, open: boolean) => {
    const next = open ? brewId : stagedRef.current === brewId ? null : stagedRef.current;
    if (next === stagedRef.current) return;
    const apply = () => flushSync(() => setStagedBrew(next));
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) apply();
    else document.startViewTransition(apply);
  }, []);
  const staged = !!stagedBrew && !!host && host === stageSlot;
  // 제작 ID → 그 제작의 「디자인」 카드가 가리키는 디자인 대화의 답 ID. 여는 카드는 답 ID가 없다.
  const designKey = (state.conversation?.messages ?? []).flatMap(message => message.tools).flatMap(tool => (tool.brewDesign ? [`${tool.brewDesign.brewId}:${tool.brewDesign.designMessageId ?? ""}`] : [])).join(",");
  const designCards = useMemo(() => {
    const cards: Record<string, string[]> = {};
    for (const entry of designKey ? designKey.split(",") : []) { const [brewId, messageId] = entry.split(":") as [string, string]; (cards[brewId] ??= []).push(...(messageId ? [messageId] : [])); }
    return cards;
  }, [designKey]);
  const lastRun = state.conversation?.run;
  // 다시 보내기는 마지막 답변을 지우고 다시 쓴다. 그 실행의 답변이 마지막일 때만 둔다 — 실패한 답 뒤에 서버가 붙인 카드(재료 고르기)가
  // 있으면 지워질 것은 그 카드다. 실행의 requestId는 질문의 ID이거나(보낸 말), 답변의 ID다(서버가 시작한 알림).
  const [beforeLast, lastMessage] = (state.conversation?.messages ?? []).slice(-2);
  const canRetry = !!lastRun && ["failed", "interrupted", "cancelled"].includes(lastRun.status) && lastMessage?.role === "assistant" && (beforeLast?.id === lastRun.requestId || lastMessage.id === lastRun.requestId);
  const retryButton = canRetry ? <Button variant="outline" size="sm" className={styles.retryButton} disabled={!canSend || state.pending} onClick={() => void state.retry()}><Icon name="arrow-clockwise" size={13} />다시 보내기</Button> : null;
  const missing = context && state.conversation && !state.conversation.contexts.some(ref => ref.kind === context.kind && ref.id === context.id);
  return <ChatContext.Provider value={state}><JobContext.Provider value={job ?? null}><WelcomeContext.Provider value={welcome}><PageContext.Provider value={page ?? null}><SendContext.Provider value={canSend}><AssistantRuntimeProvider runtime={runtime}><AttachmentsProvider value={attachmentState}><HeldContext.Provider value={held}>
    {preview ? <ResourcePreview resource={preview} onClose={() => setPreview(null)} selected={!!state.conversation?.contexts.some(ref => ref.kind === preview.kind && ref.id === preview.id)} disabled={contextDisabled} onToggle={toggleContext} /> : null}
    <AgentConsentDialog open={consentOpen} onOpenChange={setConsentOpen} onConsented={() => setAccess(current => current ? { ...current, consentRequired: false } : current)} />
    <section
      ref={root}
      onPaste={event => { const files = [...event.clipboardData.files].filter(file => file.type.startsWith("image/")); if (files.length) { event.preventDefault(); attachmentState.add(files); } }}
      className={`acf-scope ${styles.root} ${job || page ? styles.rail : standalone ? styles.standalone : styles.panel}`}
      aria-label="에이전트 채팅"
      // 지난 대화의 기록을 기다리는 동안 pending, 도착하면 done — done이 되는 순간 메시지 묶음이 떠오른다.
      // 보낸 말 말풍선(arrival)은 자기 모션이 있어 두지 않는다.
      data-restore={!arrival && state.id ? (state.conversation ? "done" : "pending") : undefined}
      data-staged={staged ? "true" : undefined}
    >
      {standalone && !stageHost ? <div ref={setStageSlot} className={styles.stageSlot} /> : null}
      <div className={styles.main} style={standalone ? { viewTransitionName: "agent-chat" } : undefined}>
        <header className={styles.header}>
          <div className={styles.heading}><span className={styles.assistantMark}><LogoMark size={22} /></span><div><strong>{state.conversation?.title ?? "새 대화"}</strong><span>{running ? "답변을 준비하고 있어요" : "Expresso AI"}</span></div></div>
          <div className={styles.headerActions}><span className={standalone ? styles.compactHistory : undefined}><ConversationSwitcher contexts={state.conversation?.contexts ?? []} contextDisabled={contextDisabled} onToggleContext={toggleContext} onPreview={setPreview} currentId={state.id} conversations={state.list} disabled={state.pending} onSelect={state.select} /></span>{!standalone ? <Link aria-label="독립 채팅으로 크게 열기" title="크게 열기" href={{ pathname: "/agent", query: state.id ? { chat: state.id } : {} }}><Icon name="arrows-out-simple" size={17} /></Link> : null}<Button variant="ghost" size="icon" aria-label="새 대화" title="새 대화" disabled={state.pending} onClick={() => newHref ? startTransition(() => router.push(newHref as Route, { transitionTypes: [AGENT_CHAT_CLOSE] })) : state.select(null)}><Icon name="note-pencil" size={18} /></Button></div>
        </header>

        <div className={styles.contexts} aria-label="대화에 연결된 자료">
          <span className={styles.contextLabel}><Icon name="paperclip" size={14} />함께 보는 자료</span>
          <div className={styles.referenceItems}>{state.conversation?.contexts.map((ref, index) => {
            const title = contextTitles[`${ref.kind}:${ref.id}`] ?? (context?.id === ref.id && contextLabel ? contextLabel : `${ref.kind === "job" ? "채용 공고" : ref.kind === "record" ? "커리어 기록" : "포트폴리오"} ${index + 1}`);
            return <span className={styles.reference} data-kind={ref.kind} key={`${ref.kind}:${ref.id}`}><button className={styles.referenceTitle} onClick={() => setPreview({ ...ref, title })}><Icon name={ref.kind === "job" ? "target" : ref.kind === "record" ? "notebook" : "browsers"} size={14} /><span>{title}</span></button><button className={styles.referenceRemove} aria-label={`${title} AI 문맥에서 제외`} disabled={contextDisabled} onClick={() => toggleContext(ref, title)}><Icon name="x" size={12} /></button></span>;
          })}
          {!state.id && contextLabel ? <span className={styles.reference} data-kind={context?.kind}><Icon name={context?.kind === "job" ? "target" : context?.kind === "portfolio" ? "browsers" : "notebook"} size={14} />{contextLabel}</span> : null}
          {missing ? <Button variant="ghost" className={styles.attachButton} disabled={running || state.pending} onClick={() => void state.attach()}><Icon name="plus" size={13} /><span>{contextLabel ?? "현재 자료"} 연결</span></Button> : null}
          {!state.conversation?.contexts.length && !contextLabel ? <><Link className={styles.referenceEmpty} href="/jobs"><Icon name="plus" size={12} />공고</Link><Link className={styles.referenceEmpty} href="/career/experience"><Icon name="plus" size={12} />기록</Link></> : null}</div>
        </div>
        {access?.enabled && access.consentRequired ? <div role="alert" className={styles.apiKeyField}><p>채팅을 시작하려면 AI 사용 동의가 필요합니다.</p><small>대화와 연결된 커리어 기록을 AI 모델에 전달합니다.</small><Button variant="outline" onClick={() => setConsentOpen(true)}>AI 사용 동의 확인</Button></div> : null}
        {accessError ? <p role="alert" className={styles.error}>채팅 사용 권한을 확인하지 못했습니다. 새로고침해 주세요.</p> : !access ? (arrival ? null : <p role="status" className={styles.status}>채팅 사용 권한 확인 중…</p>) : !access.enabled ? <p className={styles.status}>에이전트 채팅이 아직 활성화되지 않았습니다.</p> : access.creditsExhausted ? <p role="alert" className={styles.status}>이번 달 AI 크레딧을 모두 썼습니다. 다음 달에 다시 대화할 수 있습니다.</p> : null}
        {/* 디자인 카드가 있는 제작마다 디자인 상태를 하나씩 두고, 그 제작의 카드들이 함께 읽는다. */}
        <DesignBrews cards={designCards} generations={generationCards} onDraw={state.drawDesign} onMake={state.startGeneration} stageHost={host} stagedBrew={stagedBrew} onStage={onStage}>
          <div className={styles.thread}><Thread autoFocus={standalone} composerTransition={fresh ? HOME_COMPOSER_TRANSITION : undefined} components={{ Welcome: ChatWelcome, AssistantHeader: AssistantIdentity, AssistantFooter: BelowParts, ToolFallback: RecordTool, ToolGroup: ExpandedTools, ComposerHeader: ComposerHead, ComposerTools: ComposerModel, UserMessageHeader: UserMessageHead }} /></div>
        </DesignBrews>
        <div className={styles.footnote}><Icon name="check-circle" size={12} /><span>{page ? "지면 고침은 바로 새 판으로 저장되고 카드에서 되돌릴 수 있습니다." : "저장·반영 결과는 각 카드에서 확인할 수 있습니다."}</span></div>
        {lastRun?.status === "cancelled" ? <div role="status" className={`${styles.status} ${styles.runNotice}`}><span>응답을 중지했습니다.</span>{retryButton}</div> : null}
        {lastRun?.error ? <div role="alert" className={`${styles.error} ${styles.runNotice}`}><span>{lastRun.error}</span>{retryButton}</div> : null}
      </div>
      {standalone && !staged ? <ConversationSwitcher contexts={state.conversation?.contexts ?? []} contextDisabled={contextDisabled} onToggleContext={toggleContext} onPreview={setPreview} inline currentId={state.id} conversations={state.list} disabled={state.pending} onSelect={state.select} /> : null}
    </section>
  </HeldContext.Provider></AttachmentsProvider></AssistantRuntimeProvider></SendContext.Provider></PageContext.Provider></WelcomeContext.Provider></JobContext.Provider></ChatContext.Provider>;
}
