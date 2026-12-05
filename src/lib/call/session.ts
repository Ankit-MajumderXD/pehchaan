// State for one listening session. Lives only in memory: nothing is saved or uploaded.

import { getDemoScript } from "./demoScripts.ts";

export type CallSource = "none" | "mic" | "demo";

export type CallState = {
  source: CallSource;
  running: boolean;
  /** Finished sentences, oldest first. */
  lines: string[];
  /** Words the browser is still recognising. */
  interim: string;
  error: string | null;
  demoId: string | null;
  /** Index of the next demo line to show. */
  demoNext: number;
};

export type CallAction =
  | { type: "START_MIC" }
  | { type: "START_DEMO"; id: string }
  | { type: "DEMO_NEXT" }
  | { type: "FINAL"; text: string }
  | { type: "INTERIM"; text: string }
  | { type: "STOP" }
  | { type: "RESET" }
  | { type: "ERROR"; message: string };

/** Only the most recent lines are kept, so memory stays small on long calls. */
export const MAX_LINES = 60;

export const initialCallState: CallState = {
  source: "none",
  running: false,
  lines: [],
  interim: "",
  error: null,
  demoId: null,
  demoNext: 0,
};

function append(lines: string[], text: string): string[] {
  return [...lines, text].slice(-MAX_LINES);
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function callReducer(state: CallState, action: CallAction): CallState {
  switch (action.type) {
    case "START_MIC":
      return {
        ...initialCallState,
        source: "mic",
        running: true,
        // Resuming the microphone keeps the words heard so far.
        lines: state.source === "mic" ? state.lines : [],
      };

    case "START_DEMO": {
      const script = getDemoScript(action.id);
      if (!script || script.lines.length === 0) return state;
      return {
        ...initialCallState,
        source: "demo",
        running: script.lines.length > 1,
        lines: [script.lines[0]],
        demoId: script.id,
        demoNext: 1,
      };
    }

    case "DEMO_NEXT": {
      if (state.source !== "demo" || !state.running || !state.demoId) return state;
      const script = getDemoScript(state.demoId);
      if (!script || state.demoNext >= script.lines.length) return { ...state, running: false };
      const demoNext = state.demoNext + 1;
      return {
        ...state,
        lines: append(state.lines, script.lines[state.demoNext]),
        demoNext,
        running: demoNext < script.lines.length,
      };
    }

    case "FINAL": {
      if (state.source !== "mic") return state;
      const text = action.text.trim();
      if (!text) return { ...state, interim: "" };
      // After Stop, the browser may still deliver the words we already kept from the interim text.
      const last = state.lines[state.lines.length - 1];
      if (!state.running && last !== undefined && same(last, text)) return state;
      return { ...state, lines: append(state.lines, text), interim: "" };
    }

    case "INTERIM":
      if (state.source !== "mic" || !state.running) return state;
      return { ...state, interim: action.text.trim() };

    case "STOP": {
      // Keep any words still on screen, so the person does not lose what they saw.
      const lines = state.interim ? append(state.lines, state.interim) : state.lines;
      return { ...state, running: false, interim: "", lines };
    }

    case "RESET":
      return initialCallState;

    case "ERROR":
      return { ...state, running: false, interim: "", error: action.message };
  }
}

/** The text that is checked and shown. */
export function transcriptText(state: CallState): string {
  return [...state.lines, state.interim].filter(Boolean).join("\n");
}
