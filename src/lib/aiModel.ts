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
