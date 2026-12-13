import { createContext, useContext } from "react";

export interface ReadOnlyState {
  /** True while the app is in a read-only mode such as View As. */
  readOnly: boolean;
  /** Why writes are disabled; shown as the tooltip, e.g. "Read-only in View As". */
  message?: string;
}

export const ReadOnlyContext = createContext<ReadOnlyState>({ readOnly: false });

/** The current read-only state (always `{ readOnly: false }` without a provider). */
export function useReadOnly(): ReadOnlyState {
  return useContext(ReadOnlyContext);
}
