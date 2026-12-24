import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import samples from "./samples.json";
import {
  loadStoredState,
  parseScriptsFile,
  sampleScripts,
  saveStoredState,
  wordCount,
  type Script,
} from "./scripts";

type Phase = "ready" | "countdown" | "running" | "paused" | "done";
type Size = "small" | "medium" | "large" | "huge";

const SAMPLES = sampleScripts(samples);
const SIZES: Record<Size, number> = { small: 32, medium: 44, large: 60, huge: 80 };
const MIN_WPM = 80;
const MAX_WPM = 220;
const DELAYS = ["3", "5", "10"] as const;

function clampWpm(value: number): number {
  return Math.min(MAX_WPM, Math.max(MIN_WPM, value));
}

export default function App() {
  const stored = useRef(loadStoredState()).current;
  const [scripts, setScripts] = useState<Script[]>(stored.scripts ?? SAMPLES);
  const [usingSamples, setUsingSamples] = useState(stored.scripts === null);
  const [selectedId, setSelectedId] = useState(scripts[0]?.id ?? SAMPLES[0].id);
  const [edits, setEdits] = useState<Record<string, string>>(stored.edits);
  const [size, setSize] = useState<Size>("medium");
  const [wpm, setWpm] = useState(150);
  const [delay, setDelay] = useState("5");
  const [mirrored, setMirrored] = useState(false);
  const [phase, setPhase] = useState<Phase>("ready");
  const [count, setCount] = useState(0);
  const [canFill, setCanFill] = useState(false);
  const [fileError, setFileError] = useState("");
  const [fileNote, setFileNote] = useState("");

  const screen = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const progress = useRef(0);
  const phaseRef = useRef(phase);
  const delayRef = useRef(delay);
  phaseRef.current = phase;
  delayRef.current = delay;

  const selected = scripts.find((script) => script.id === selectedId) ?? scripts[0];
  const words = selected ? (edits[selected.id] ?? selected.words) : "";
  const wordsInScript = wordCount(words);
  const seconds = Math.round((wordsInScript / wpm) * 60);

  function place() {
    const el = copy.current;
    if (el) el.style.transform = `translateY(${-progress.current * el.offsetHeight}px)`;
  }

  function persist(nextScripts: Script[] | null, nextEdits: Record<string, string>) {
    saveStoredState({ scripts: nextScripts, edits: nextEdits });
  }

  function rewind() {
    progress.current = 0;
    place();
    setPhase("ready");
  }

  function toggle() {
    const current = phaseRef.current;
    if (current === "running") {
      setPhase("paused");
    } else if (current === "countdown") {
      setPhase(progress.current > 0 ? "paused" : "ready");
    } else if (current === "paused") {
      setPhase("running");
    } else {
      progress.current = 0;
      place();
      setCount(Number(delayRef.current));
      setPhase("countdown");
    }
    screen.current?.focus();
  }

  function changeSpeed(by: number) {
    setWpm((current) => clampWpm(current + by));
  }

  function selectScript(id: string) {
    setSelectedId(id);
    rewind();
  }

  function replaceScripts(
    next: Script[],
    samplesOnly: boolean,
    nextEdits: Record<string, string> = edits,
  ) {
    setScripts(next);
    setUsingSamples(samplesOnly);
    setSelectedId(next[0].id);
    setEdits(nextEdits);
    rewind();
    persist(samplesOnly ? null : next, nextEdits);
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setFileNote("");
    try {
      const text = await file.text();
      const parsed = parseScriptsFile(text);
      if (!parsed.ok) {
        setFileError(parsed.error);
        return;
      }
      setFileError("");
      setFileNote(`Loaded ${parsed.scripts.length} scripts from ${file.name}. They stay in this browser.`);
      const keptEdits = Object.fromEntries(
        Object.entries(edits).filter(([id]) => !id.startsWith("loaded-")),
      );
      replaceScripts(parsed.scripts, false, keptEdits);
    } catch {
      setFileError("That file could not be read.");
    }
  }

  function restoreSamples() {
    setFileError("");
    setFileNote("Showing the sample scripts.");
    replaceScripts(SAMPLES, true);
  }

  useEffect(() => {
    setCanFill(Boolean(document.fullscreenEnabled));
  }, []);

  useEffect(() => {
    place();
  }, [selectedId, size, words]);

  useEffect(() => {
    const el = copy.current;
    if (!el) return;
    const observer = new ResizeObserver(() => place());
    observer.observe(el);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("textarea, input, select, button, summary")) return;

      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        if (!event.repeat) toggle();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        changeSpeed(10);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        changeSpeed(-10);
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (phase !== "countdown") return;
    if (count <= 0) {
      setPhase("running");
      return;
    }
    const id = window.setTimeout(() => setCount((current) => current - 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, count]);

  useEffect(() => {
    if (phase !== "running") return;
    let last = performance.now();
    let id = 0;
    const step = (now: number) => {
      const elapsed = Math.min(0.25, (now - last) / 1000);
      last = now;
      progress.current = Math.min(
        1,
        progress.current + (elapsed * wpm) / 60 / wordsInScript,
      );
      place();
      if (progress.current >= 1) {
        setPhase("done");
        return;
      }
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [phase, wpm, wordsInScript]);

  const mainLabel =
    phase === "running"
      ? "Pause"
      : phase === "countdown"
        ? "Cancel"
        : phase === "paused"
          ? "Resume"
          : phase === "done"
            ? "Go again"
            : "Start";

  return (
    <main className="page">
      <h1>Teleprompter</h1>
      <p className="summary">
        Pick a script, put your phone's camera right beside or above this screen,
        and press Start. Tap the script to pause or resume.
      </p>

      <div className="controls">
        <label className="field">
          <span>Script</span>
          <select
            value={selected?.id ?? ""}
            onChange={(event) => selectScript(event.target.value)}
          >
            {scripts.map((script, index) => (
              <option key={script.id} value={script.id}>
                {index + 1}. {script.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Wait before scrolling</span>
          <select value={delay} onChange={(event) => setDelay(event.target.value)}>
            {DELAYS.map((value) => (
              <option key={value} value={value}>
                {value} seconds
              </option>
            ))}
          </select>
        </label>

        <fieldset className="sizes">
          <legend>Text size</legend>
          {(["small", "medium", "large", "huge"] as const).map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="size"
                value={value}
                checked={size === value}
                onChange={() => setSize(value)}
              />
              {value[0].toUpperCase() + value.slice(1)}
            </label>
          ))}
        </fieldset>
      </div>

      <div className="controls">
        <button type="button" className="primary" onClick={toggle}>
          {mainLabel}
        </button>
        <button type="button" onClick={rewind} disabled={phase === "ready"}>
          Start over
        </button>
        <button
          type="button"
          onClick={() => changeSpeed(-10)}
          disabled={wpm <= MIN_WPM}
        >
          Slower
        </button>
        <button
          type="button"
          onClick={() => changeSpeed(10)}
          disabled={wpm >= MAX_WPM}
        >
          Faster
        </button>
        {canFill ? (
          <button
            type="button"
            onClick={() => {
              const el = screen.current;
              if (!el) return;
              el.focus();
              el.requestFullscreen().catch(() => setCanFill(false));
            }}
          >
            Full screen
          </button>
        ) : null}
        <p className="pace">
          {wpm} words a minute, about {seconds} seconds
        </p>
      </div>

      <div
        ref={screen}
        className="screen"
        role="button"
        tabIndex={0}
        aria-label="Script. Tap to start, pause or resume."
        onClick={toggle}
      >
        <div
          className="marker"
          style={{
            top: 72 + SIZES[size] * 0.35,
            height: SIZES[size] * 0.6,
          }}
        />
        <div
          className="mirror"
          style={{ transform: mirrored ? "scaleX(-1)" : "none" }}
        >
          <div
            ref={copy}
            className="copy"
            style={{
              maxWidth: `${SIZES[size] * 18}px`,
              fontSize: SIZES[size],
              opacity: phase === "countdown" ? 0.25 : 1,
            }}
          >
            {words}
          </div>
        </div>
        {phase === "countdown" && count > 0 ? (
          <div className="countdown">{count}</div>
        ) : null}
      </div>

      <p className="hint">
        On a keyboard, click the script once, then use the space bar to start or
        pause and the up and down arrows to change speed.
      </p>

      <label className="toggle">
        <input
          type="checkbox"
          checked={mirrored}
          onChange={(event) => setMirrored(event.target.checked)}
        />
        Mirror the text (only for teleprompter glass)
      </label>

      <section className="files">
        <h2>Your scripts</h2>
        <p>
          Load a JSON file from this computer. The file stays in the browser.
          Loading a file replaces the list below.
        </p>
        <div className="controls">
          <button type="button" onClick={() => fileInput.current?.click()}>
            Load scripts
          </button>
          <button type="button" onClick={restoreSamples} disabled={usingSamples}>
            Use sample scripts
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={onFile}
          />
        </div>
        {fileError ? (
          <p className="error" role="alert">
            {fileError}
          </p>
        ) : null}
        {fileNote ? <p className="note">{fileNote}</p> : null}
      </section>

      <details className="edit">
        <summary>Change the wording</summary>
        <p>
          Your changes show in the teleprompter right away and stay in this
          browser.
        </p>
        <textarea
          aria-label="Script wording"
          value={words}
          rows={9}
          onChange={(event) => {
            if (!selected) return;
            const next = { ...edits, [selected.id]: event.target.value };
            setEdits(next);
            persist(usingSamples ? null : scripts, next);
          }}
        />
      </details>
    </main>
  );
}
