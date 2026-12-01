"use client";

import { useState } from "react";

import { AGENT_MODEL_TIERS, type AgentModelTier } from "@expresso/contracts";

import { Icon } from "@/components/ui/Icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { AGENT_MODEL_LABELS, useAgentModel } from "./agent-model";
import styles from "./AgentModelPicker.module.css";

/** 등급마다 언제 고르는지. 이름 옆에 작게 둔다. */
const HINTS: Record<AgentModelTier, string> = { haiku: "빠른 답", sonnet: "기본", opus: "깊은 판단" };

/** 메뉴는 문서 끝(portal)에 뜬다. 입력창의 「바깥 누르면 접기」는 이 표시로 메뉴 안의 조작을 안쪽으로 본다. */
export const AGENT_MODEL_MENU_ATTR = "data-agent-model-menu";

/**
 * AI 대화 모델 단추. 홈 입력창과 대화 입력창이 같은 값을 쓴다(`useAgentModel`).
 * 단추 모양은 놓이는 입력창이 정한다(`className`).
 */
export function AgentModelPicker({ className }: { className?: string | undefined }) {
  const [model, setModel] = useAgentModel();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<button type="button" />}
        className={className}
        aria-label={`모델: ${AGENT_MODEL_LABELS[model]}`}
        {...{ [AGENT_MODEL_MENU_ATTR]: "" }}
      >
        {AGENT_MODEL_LABELS[model]}
        <Icon name="caret-down" size={11} />
      </PopoverTrigger>
      <PopoverContent align="end" side="top" sideOffset={6} className={styles.menu} {...{ [AGENT_MODEL_MENU_ATTR]: "" }}>
        <div role="menu" aria-label="대화 모델">
          {AGENT_MODEL_TIERS.map((tier) => (
            <button
              key={tier}
              type="button"
              role="menuitemradio"
              aria-checked={tier === model}
              className={styles.item}
              onClick={() => { setModel(tier); setOpen(false); }}
            >
              <span className={styles.name}>{AGENT_MODEL_LABELS[tier]}</span>
              <span className={styles.hint}>{HINTS[tier]}</span>
              {tier === model ? <Icon name="check" size={14} className={styles.check} /> : null}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
