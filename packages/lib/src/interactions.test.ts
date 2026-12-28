import { afterEach, describe, expect, it, vi } from "vitest";
import { createGraphInteractions } from "./interactions";
import type { GraphRenderer } from "./types";

type Listener = (event: Event) => void;

function createEventTarget() {
  const listeners = new Map<string, Set<Listener>>();

  return {
    addEventListener(type: string, listener: Listener) {
      const set = listeners.get(type) ?? new Set<Listener>();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener(type: string, listener: Listener) {
      listeners.get(type)?.delete(listener);
    },
    dispatch(type: string, event: { key: string }) {
      for (const listener of listeners.get(type) ?? []) {
        listener(event as unknown as Event);
      }
    }
  };
}

function setup() {
  const canvas = createEventTarget();
  const windowTarget = createEventTarget();
  const body = {};
  const documentStub = { activeElement: body as unknown, body };

  vi.stubGlobal("window", windowTarget);
  vi.stubGlobal("document", documentStub);

  const renderer = {
    selectedNodes: new Int32Array([1]),
    selectedEdges: new Int32Array([]),
    unselectAll: vi.fn(),
    flush: vi.fn()
  };
  const onDeleteSelectedItems = vi.fn();

  createGraphInteractions(
    canvas as unknown as HTMLCanvasElement,
    renderer as unknown as GraphRenderer,
    { onDeleteSelectedItems }
  );

  return {
    canvas,
    windowTarget,
    documentStub,
    renderer,
    onDeleteSelectedItems
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createGraphInteractions - keyboard", () => {
  it("deletes the selected items when the page has the focus", () => {
    const { windowTarget, renderer, onDeleteSelectedItems } = setup();

    windowTarget.dispatch("keydown", { key: "Delete" });

    expect(onDeleteSelectedItems).toHaveBeenCalledWith([1], []);
    expect(renderer.unselectAll).toHaveBeenCalled();
  });

  it("deletes the selected items when the canvas has the focus", () => {
    const { canvas, windowTarget, documentStub, onDeleteSelectedItems } =
      setup();
    documentStub.activeElement = canvas;

    windowTarget.dispatch("keydown", { key: "Backspace" });

    expect(onDeleteSelectedItems).toHaveBeenCalledWith([1], []);
  });

  it("ignores Delete and Backspace while another element has the focus", () => {
    const { windowTarget, documentStub, renderer, onDeleteSelectedItems } =
      setup();
    // Typing in a textbox anywhere on the page must not delete the
    // selected items (#12).
    documentStub.activeElement = { tagName: "INPUT" };

    windowTarget.dispatch("keydown", { key: "Delete" });
    windowTarget.dispatch("keydown", { key: "Backspace" });

    expect(onDeleteSelectedItems).not.toHaveBeenCalled();
    expect(renderer.unselectAll).not.toHaveBeenCalled();
  });
});
