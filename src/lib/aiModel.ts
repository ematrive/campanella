// The OpenRouter model for the rules written in plain words: chosen in Settings, kept on this
// computer (like the key). Empty = the app's default.
const KEY = "campanella:ai-model";

export function aiModel(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function setAiModel(id: string) {
  try {
    if (id.trim()) localStorage.setItem(KEY, id.trim());
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: the choice lasts until the app closes */
  }
}

// Who answers: "openrouter" (the key) or an agent installed on the computer ("claude", "codex",
// "agy"), chosen in Settings and kept on this computer.
const ENGINE = "campanella:ai-engine";
export type AiEngine = "openrouter" | "claude" | "codex" | "agy";

export function aiEngine(): AiEngine {
  try {
    return (localStorage.getItem(ENGINE) as AiEngine | null) ?? "openrouter";
  } catch {
    return "openrouter";
  }
}

export function setAiEngine(e: AiEngine) {
  try {
    if (e === "openrouter") localStorage.removeItem(ENGINE);
    else localStorage.setItem(ENGINE, e);
  } catch {
    /* private mode */
  }
}
