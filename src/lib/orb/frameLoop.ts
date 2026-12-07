// A requestAnimationFrame loop that can be paused and is always cleaned up.
// The scheduler is injected, so tests can check that no frame is left pending after stop().

export type FrameScheduler = {
  request: (cb: (time: number) => void) => number;
  cancel: (id: number) => void;
};

export type FrameLoop = {
  start: () => void;
  stop: () => void;
  readonly running: boolean;
};

/** onFrame receives the frame time and the milliseconds since the previous frame (capped, so a resumed tab does not jump). */
export function createFrameLoop(scheduler: FrameScheduler, onFrame: (time: number, dtMs: number) => void, maxDtMs = 64): FrameLoop {
  let id: number | null = null;
  let last: number | null = null;

  const tick = (time: number) => {
    id = null;
    const dt = last === null ? 16 : Math.min(maxDtMs, Math.max(0, time - last));
    last = time;
    onFrame(time, dt);
    // onFrame may have stopped the loop.
    if (running) id = scheduler.request(tick);
  };

  let running = false;

  return {
    start() {
      if (running) return;
      running = true;
      last = null;
      id = scheduler.request(tick);
    },
    stop() {
      running = false;
      if (id !== null) scheduler.cancel(id);
      id = null;
      last = null;
    },
    get running() {
      return running;
    },
  };
}
