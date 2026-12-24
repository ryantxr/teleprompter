export type Script = {
  id: string;
  name: string;
  words: string;
};

export type StoredState = {
  scripts: Script[] | null;
  edits: Record<string, string>;
};

const STORAGE_KEY = "teleprompter.v1";

export function sampleScripts(
  samples: { name: string; words: string }[],
): Script[] {
  return samples.map((sample, index) => ({
    id: `sample-${index + 1}`,
    name: sample.name,
    words: sample.words,
  }));
}

export function parseScriptsFile(
  text: string,
): { ok: true; scripts: Script[] } | { ok: false; error: string } {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return { ok: false, error: "That file isn't valid JSON." };
  }

  if (!Array.isArray(data)) {
    return { ok: false, error: "The file must be a JSON array of scripts." };
  }

  if (data.length === 0) {
    return { ok: false, error: "The file doesn't contain any scripts." };
  }

  const scripts: Script[] = [];
  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return {
        ok: false,
        error: `Script ${i + 1} must be an object with a name and words.`,
      };
    }

    const record = item as Record<string, unknown>;
    if (typeof record.name !== "string" || typeof record.words !== "string") {
      return {
        ok: false,
        error: `Script ${i + 1} needs a name and words, both as text.`,
      };
    }

    scripts.push({
      id: `loaded-${i}`,
      name: record.name,
      words: record.words,
    });
  }

  return { ok: true, scripts };
}

function isScript(value: unknown): value is Script {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.name === "string" &&
    typeof record.words === "string"
  );
}

export function loadStoredState(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { scripts: null, edits: {} };

    const data = JSON.parse(raw) as unknown;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { scripts: null, edits: {} };
    }

    const record = data as Record<string, unknown>;
    const scripts = Array.isArray(record.scripts)
      ? record.scripts.filter(isScript)
      : null;
    const edits: Record<string, string> = {};
    if (record.edits && typeof record.edits === "object" && !Array.isArray(record.edits)) {
      for (const [key, value] of Object.entries(record.edits as Record<string, unknown>)) {
        if (typeof value === "string") edits[key] = value;
      }
    }

    return {
      scripts: scripts && scripts.length > 0 ? scripts : null,
      edits,
    };
  } catch {
    return { scripts: null, edits: {} };
  }
}

export function saveStoredState(state: StoredState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private browsing or a full disk should not break reading.
  }
}

export function wordCount(words: string): number {
  const trimmed = words.trim();
  if (!trimmed) return 1;
  return trimmed.split(/\s+/).length;
}
