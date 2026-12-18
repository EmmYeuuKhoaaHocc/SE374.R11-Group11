import * as TabsPrimitive from "@radix-ui/react-tabs";
import {
  forwardRef,
  type ComponentPropsWithRef,
  type ReactNode,
} from "react";

import styles from "./Tabs.module.css";

export type TabsOrientation = "horizontal" | "vertical";
export type TabsActivationMode = "automatic" | "manual";

export interface TabsProps extends Omit<ComponentPropsWithRef<"div">, "children" | "dir"> {
  children: ReactNode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  orientation?: TabsOrientation;
  activationMode?: TabsActivationMode;
  dir?: "ltr" | "rtl";
}

export interface TabsListProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  children: ReactNode;
  loop?: boolean;
}

export interface TabsTriggerProps extends Omit<ComponentPropsWithRef<"button">, "children" | "value"> {
  value: string;
  children: ReactNode;
}

export interface TabsContentProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  value: string;
  children: ReactNode;
  forceMount?: boolean;
}

/** Accessible tabs with controlled or uncontrolled selection and Radix keyboard behavior. */
export const Tabs = forwardRef<HTMLDivElement, TabsProps>(function Tabs({
  activationMode = "automatic",
  children,
  className,
  defaultValue,
  dir,
  onValueChange,
  orientation = "horizontal",
  value,
  ...props
}, ref) {
  return (
    <TabsPrimitive.Root
      {...props}
      ref={ref}
      className={[styles.root, className].filter(Boolean).join(" ")}
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      orientation={orientation}
      activationMode={activationMode}
      dir={dir}
    >
      {children}
    </TabsPrimitive.Root>
  );
});

export const TabsList = forwardRef<HTMLDivElement, TabsListProps>(function TabsList(
  { children, className, ...props },
  ref,
) {
  return (
    <TabsPrimitive.List ref={ref} className={[styles.list, className].filter(Boolean).join(" ")} {...props}>
      {children}
    </TabsPrimitive.List>
  );
});

export const TabsTrigger = forwardRef<HTMLButtonElement, TabsTriggerProps>(function TabsTrigger(
  { children, className, ...props },
  ref,
) {
  return (
    <TabsPrimitive.Trigger ref={ref} className={[styles.trigger, className].filter(Boolean).join(" ")} {...props}>
      {children}
    </TabsPrimitive.Trigger>
  );
});

export const TabsContent = forwardRef<HTMLDivElement, TabsContentProps>(function TabsContent(
  { children, className, forceMount, ...props },
  ref,
) {
  return (
    <TabsPrimitive.Content
      ref={ref}
      className={[styles.content, className].filter(Boolean).join(" ")}
      forceMount={forceMount ? true : undefined}
      {...props}
    >
      {children}
    </TabsPrimitive.Content>
  );
});
