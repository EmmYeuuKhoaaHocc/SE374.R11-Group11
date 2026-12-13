import { HubConnection, HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import { addCustomEvent, record, type eventWithTime } from "rrweb";

import { BLOCK_SELECTOR, DEFAULT_EXCLUDED_PATHS, MASK_ALL_TEXT_SELECTOR, isExcludedPath, maskNodeText } from "./masking";

export interface StartSharingOptions {
  /** The live session id from IAM. */
  sessionId: string;
  /** SignalR hub url on the gateway, e.g. `/api/v1/support-live/hub`. */
  hubUrl: string;
  /** Paths that are never captured. Defaults to payment and sign-in pages. */
  excludedPaths?: readonly string[];
  /** The session ended (officer, user, expiry) or the recording is full. */
  onEnded: (reason: "ended" | "recording-full") => void;
  /** The connection failed in a way the user should know about. */
  onError?: (error: unknown) => void;
  /** How often buffered events are sent. */
  flushMs?: number;
}

export interface Sharing {
  /** Stops capturing and tells the server to end the session. */
  stop: () => Promise<void>;
}

/**
 * Starts sharing this browser's screen with the officer: joins the session on the hub, captures the page with rrweb,
 * masks it here, and sends it in small batches. Only call this after the user clicked Allow.
 */
export async function startSharing(options: StartSharingOptions): Promise<Sharing> {
  const excluded = options.excludedPaths ?? DEFAULT_EXCLUDED_PATHS;
  const flushMs = options.flushMs ?? 500;

  const connection: HubConnection = new HubConnectionBuilder()
    // default transports: WebSockets, then Server-Sent Events, then long polling. A proxy that blocks WebSockets
    // (strict networks) therefore still works, only slower.
    .withUrl(options.hubUrl, { withCredentials: true })
    .withAutomaticReconnect([0, 1000, 3000, 5000, 10000])
    .configureLogging(LogLevel.Warning)
    .build();

  let buffer: eventWithTime[] = [];
  let stopped = false;
  let stopRecording: (() => void) | undefined;
  let wasExcluded = isExcludedPath(window.location.pathname, excluded);

  const flush = async () => {
    if (buffer.length === 0 || connection.state !== "Connected") return;
    const batch = buffer;
    buffer = [];
    try {
      await connection.invoke("SendEvents", options.sessionId, JSON.stringify(batch));
    } catch (error) {
      if (!stopped) options.onError?.(error);
    }
  };

  const finish = (reason: "ended" | "recording-full") => {
    if (stopped) return;
    stopped = true;
    stopRecording?.();
    window.clearInterval(timer);
    void connection.stop();
    options.onEnded(reason);
  };

  connection.on("Ended", () => finish("ended"));
  connection.on("RecordingFull", () => finish("recording-full"));
  connection.on("ViewerJoined", () => record.takeFullSnapshot(true));
  // after a reconnect the viewer may have missed chunks: start again from a full snapshot
  connection.onreconnected(() => {
    void connection.invoke("Join", options.sessionId).then(() => record.takeFullSnapshot(true));
  });

  await connection.start();
  await connection.invoke<string>("Join", options.sessionId);

  stopRecording = record({
    emit(event) {
      // Checked at emit time, so nothing captured on an excluded page is ever buffered, even in the first moments
      // after a navigation. Custom events (paused / resumed markers) are ours and always pass.
      const nowExcluded = isExcludedPath(window.location.pathname, excluded);
      if (event.type !== 5 && nowExcluded) return;
      buffer.push(event);
    },
    // 1. every input value
    maskAllInputs: true,
    // 2. marked elements (data-sensitive: all text) and 3. sensitive-looking text anywhere. rrweb calls maskTextFn only
    // for nodes matched by maskTextSelector, so every element is selected and maskNodeText decides per node.
    maskTextSelector: MASK_ALL_TEXT_SELECTOR,
    maskTextFn: maskNodeText,
    // kept out of the capture altogether
    blockSelector: BLOCK_SELECTOR,
    // the viewer joins late or reconnects: a checkout gives them a recoverable point every 30 seconds
    checkoutEveryNms: 30_000,
    recordCanvas: false,
    collectFonts: false,
  });

  const timer = window.setInterval(() => {
    const nowExcluded = isExcludedPath(window.location.pathname, excluded);
    if (nowExcluded !== wasExcluded) {
      wasExcluded = nowExcluded;
      addCustomEvent(nowExcluded ? "cobrowse-paused" : "cobrowse-resumed", {});
      // leaving an excluded page: the viewer's picture is stale, give it a fresh one
      if (!nowExcluded) record.takeFullSnapshot(true);
    }
    void flush();
  }, flushMs);

  return {
    async stop() {
      if (stopped) return;
      try {
        await connection.invoke("Stop", options.sessionId);
      } finally {
        finish("ended");
      }
    },
  };
}
