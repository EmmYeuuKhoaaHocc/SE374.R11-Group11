import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import { Replayer, type eventWithTime } from "rrweb";

import { REPLAY_STYLE_RULES, fitReplayerToContainer } from "./fit";

export interface ConnectViewerOptions {
  sessionId: string;
  hubUrl: string;
  /** The element the user's screen is drawn into. */
  container: HTMLElement;
  /** The session ended (user pressed Stop, expiry, or the officer ended it). */
  onEnded: () => void;
  onError?: (error: unknown) => void;
}

export interface Viewer {
  /** Disconnects; does not end the session (call the end endpoint for that). */
  disconnect: () => Promise<void>;
}

/** Officer side: receives the masked events and replays them live. */
export async function connectViewer(options: ConnectViewerOptions): Promise<Viewer> {
  const connection = new HubConnectionBuilder()
    .withUrl(options.hubUrl, { withCredentials: true })
    .withAutomaticReconnect([0, 1000, 3000, 5000, 10000])
    .configureLogging(LogLevel.Warning)
    .build();

  let replayer: Replayer | undefined;
  let stopFitting: (() => void) | undefined;
  let ended = false;
  const pending: eventWithTime[] = [];

  const feed = (events: eventWithTime[]) => {
    if (!replayer) {
      pending.push(...events);
      // a Replayer needs the Meta and FullSnapshot events before it can start
      const hasSnapshot = pending.some((e) => e.type === 2);
      if (!hasSnapshot) return;
      replayer = new Replayer([], {
        root: options.container,
        liveMode: true,
        mouseTail: false,
        UNSAFE_replayCanvas: false,
        insertStyleRules: REPLAY_STYLE_RULES,
      });
      stopFitting = fitReplayerToContainer(replayer, options.container);
      replayer.startLive();
      for (const event of pending.splice(0)) replayer.addEvent(event);
      return;
    }
    for (const event of events) replayer.addEvent(event);
  };

  connection.on("Events", (chunk: string) => {
    try {
      feed(JSON.parse(chunk) as eventWithTime[]);
    } catch (error) {
      options.onError?.(error);
    }
  });
  connection.on("Ended", () => {
    ended = true;
    options.onEnded();
  });
  connection.onreconnected(() => {
    void connection.invoke("Join", options.sessionId).catch((error) => options.onError?.(error));
  });

  await connection.start();
  await connection.invoke<string>("Join", options.sessionId);

  return {
    async disconnect() {
      stopFitting?.();
      if (!ended) replayer?.pause();
      await connection.stop();
    },
  };
}
