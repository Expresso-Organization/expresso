"use client";

import { useSyncExternalStore } from "react";

import { AgentModelTierSchema, DEFAULT_AGENT_MODEL, type AgentModelTier } from "@expresso/contracts";

/**
 * AI 대화에 쓸 모델 등급. 홈 입력창과 대화 입력창의 모델 단추가 같은 값을 읽고 쓴다.
 *
 * 이 브라우저에 남긴다 — 대화를 바꾸거나 새로고침해도 고른 값이 그대로다. 보내는 말마다 이 값을 실어
 * 서버가 그 등급의 모델로 답한다(`useAgentConversation`).
 */
const KEY = "expresso.agent.model";
const listeners = new Set<() => void>();

export const AGENT_MODEL_LABELS: Record<AgentModelTier, string> = { haiku: "Haiku", sonnet: "Sonnet", opus: "Opus" };

export function readAgentModel(): AgentModelTier {
  if (typeof window === "undefined") return DEFAULT_AGENT_MODEL;
  try {
    const parsed = AgentModelTierSchema.safeParse(window.localStorage.getItem(KEY));
    return parsed.success ? parsed.data : DEFAULT_AGENT_MODEL;
  } catch {
    return DEFAULT_AGENT_MODEL;
  }
}

export function setAgentModel(model: AgentModelTier) {
  try {
    window.localStorage.setItem(KEY, model);
  } catch {
    // 저장할 수 없는 브라우저(사생활 모드 등)에서는 이번 화면에서만 바뀐다.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // 다른 탭에서 바꾼 값도 따라간다.
  const storage = (event: StorageEvent) => { if (event.key === KEY) listener(); };
  window.addEventListener("storage", storage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", storage); };
}

export function useAgentModel(): [AgentModelTier, (model: AgentModelTier) => void] {
  const model = useSyncExternalStore(subscribe, readAgentModel, () => DEFAULT_AGENT_MODEL);
  return [model, setAgentModel];
}
