import { forwardRef, type ComponentPropsWithRef, type CSSProperties } from "react";

import styles from "./Skeleton.module.css";

export type SkeletonShape = "text" | "rect" | "rounded" | "circle";

export interface SkeletonProps extends ComponentPropsWithRef<"span"> {
  shape?: SkeletonShape;
  width?: CSSProperties["width"];
  height?: CSSProperties["height"];
}

/** A non-announcing loading placeholder. Put it inside a labelled status region when loading needs to be announced. */
export const Skeleton = forwardRef<HTMLSpanElement, SkeletonProps>(function Skeleton({
  "aria-hidden": ariaHidden = true,
  className,
  height,
  shape = "text",
  style,
  width,
  ...props
}, ref) {
  const skeletonStyle = {
    ...style,
    ...(width === undefined ? {} : { "--ns-skeleton-width": width }),
    ...(height === undefined ? {} : { "--ns-skeleton-height": height }),
  } as CSSProperties;

  return (
    <span
      {...props}
      ref={ref}
      className={[styles.root, styles[shape], className].filter(Boolean).join(" ")}
      aria-hidden={ariaHidden}
      style={skeletonStyle}
    />
  );
});
