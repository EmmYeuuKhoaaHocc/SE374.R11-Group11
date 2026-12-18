import { Replayer, type eventWithTime } from "rrweb";

import { REPLAY_STYLE_RULES, fitReplayerToContainer } from "./fit";

export interface RecordingPlayer {
  play: () => void;
  pause: () => void;
  restart: () => void;
  /** Milliseconds from the first to the last event. */
  durationMs: number;
  /** Current position in milliseconds. */
  position: () => number;
  destroy: () => void;
}

/** Plays a finished recording (the masked events stored by the server) into <paramref name="container"/>. */
export function createRecordingPlayer(events: eventWithTime[], container: HTMLElement): RecordingPlayer {
  const replayer = new Replayer(events, {
    root: container,
    mouseTail: false,
    UNSAFE_replayCanvas: false,
    insertStyleRules: REPLAY_STYLE_RULES,
  });
  const stopFitting = fitReplayerToContainer(replayer, container);
  const meta = replayer.getMetaData();
  return {
    play: () => replayer.play(replayer.getCurrentTime()),
    pause: () => replayer.pause(),
    restart: () => replayer.play(0),
    durationMs: meta.totalTime,
    position: () => replayer.getCurrentTime(),
    destroy: () => {
      stopFitting();
      replayer.destroy();
    },
  };
}
