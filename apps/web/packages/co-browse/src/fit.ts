import type { Replayer } from "rrweb";

/** Ensures replayed recordings keep the live-share banner in sticky document flow rather than fixed over the header. */
export const REPLAY_STYLE_RULES = [
  '[data-testid="live-share-banner"] { position: sticky !important; }',
];

/**
 * The replayed page is drawn at the size of the user's browser window. Scale it down to the width of the officer's
 * frame (never up), so the whole page is visible instead of a cropped corner, and keep it that way when the user
 * resizes their window or the officer resizes theirs. Returns a function that stops watching.
 */
export function fitReplayerToContainer(replayer: Replayer, container: HTMLElement): () => void {
  let size = { width: 0, height: 0 };

  const apply = () => {
    if (!size.width || !size.height) return;
    const available = container.clientWidth;
    const scale = available > 0 ? Math.min(1, available / size.width) : 1;
    const wrapper = replayer.wrapper;
    wrapper.style.transformOrigin = "top left";
    wrapper.style.transform = scale < 1 ? `scale(${scale})` : "";
    // the scaled page takes less room than its unscaled box: let the frame be as tall as what is drawn
    container.style.height = `${Math.ceil(size.height * scale)}px`;
  };

  replayer.on("resize", (dimension: unknown) => {
    const next = dimension as { width: number; height: number };
    size = { width: next.width, height: next.height };
    apply();
  });

  const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(apply);
  observer?.observe(container);
  return () => observer?.disconnect();
}
