import { useEffect, useState } from "react";

/** Milliseconds left until `expiresAtUtc`, refreshed every second (never below 0). */
export function useCountdown(expiresAtUtc: string): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return Math.max(0, new Date(expiresAtUtc).getTime() - now);
}

/** 1_781_000 ms becomes "29:41". */
export function formatRemaining(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
