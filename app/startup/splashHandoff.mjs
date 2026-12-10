// The native screen hides only after a laid-out, decoded logo has a frame to draw.
export function createSplashHandoff({ frame, hide, ready }) {
  let laidOut = false, loaded = false, started = false, disposed = false, generation = 0;
  function attempt() {
    if (disposed || started || !laidOut || !loaded) return;
    started = true;
    const current = generation;
    frame(() => frame(async () => {
      if (disposed || current !== generation) return;
      try { await hide(); }
      catch { /* An already-hidden/dev-client splash must not block startup. */ }
      if (!disposed && current === generation) ready();
    }));
  }
  return {
    layout() { laidOut = true; attempt(); },
    imageLoaded() { loaded = true; attempt(); },
    activate() { if (disposed) { disposed = false; started = false; attempt(); } },
    dispose() { disposed = true; generation += 1; },
  };
}
