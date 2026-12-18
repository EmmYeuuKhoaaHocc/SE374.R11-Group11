import { useMemo, type ReactNode } from "react";

import { ReadOnlyContext, type ReadOnlyState } from "./read-only-context";

export interface ReadOnlyProviderProps extends ReadOnlyState {
  children: ReactNode;
}

/** Tells every `WriteAction` below it whether the app is read-only. Place once near the app root. */
export function ReadOnlyProvider({ readOnly, message, children }: ReadOnlyProviderProps) {
  const value = useMemo(() => ({ readOnly, message }), [readOnly, message]);
  return <ReadOnlyContext.Provider value={value}>{children}</ReadOnlyContext.Provider>;
}
