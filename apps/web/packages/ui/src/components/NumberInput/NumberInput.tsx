import { forwardRef } from "react";

import { TextField, type TextFieldProps } from "../TextField";

export type NumberInputProps = Omit<TextFieldProps, "type">;

/** Native number input with the shared TextField label, hint and error contract. */
export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(function NumberInput(props, ref) {
  return <TextField {...props} ref={ref} type="number" inputMode="decimal" />;
});
