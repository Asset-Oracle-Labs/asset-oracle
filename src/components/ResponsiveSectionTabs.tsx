import { Children, isValidElement, useLayoutEffect, useRef, type ReactElement, type ReactNode } from "react";

/**
 * A row of section buttons, always side by side on every screen (never a dropdown). If the buttons do not fit, the
 * row slides sideways. Each child must be a button with an onClick; the selected one is the button marked
 * aria-pressed, aria-selected, aria-current or the "active" class.
 */
type ButtonProps = {
  onClick?: () => void;
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
  "aria-pressed"?: boolean | "true" | "false";
  "aria-selected"?: boolean | "true" | "false";
  "aria-current"?: string | boolean;
};

function isSelected(props: ButtonProps): boolean {
  const truthy = (value: unknown) => value === true || value === "true" || (typeof value === "string" && value !== "false" && value !== "");
  return truthy(props["aria-pressed"]) || truthy(props["aria-selected"]) || truthy(props["aria-current"])
    || /(^|\s)(active|is-active|primary-button)(\s|$)/.test(props.className ?? "");
}

type Props = {
  as?: "nav" | "div";
  className: string;
  ariaLabel?: string;
  role?: string;
  children: ReactNode;
};

export default function ResponsiveSectionTabs({ as = "nav", className, ariaLabel, role, children }: Props) {
  const rowRef = useRef<HTMLElement>(null);
  const buttons = Children.toArray(children).filter((child): child is ReactElement<ButtonProps> =>
    isValidElement(child) && typeof (child.props as ButtonProps).onClick === "function");
  const selectedIndex = Math.max(0, buttons.findIndex((button) => isSelected(button.props)));

  // Owner's rule (6 Dec 2026): section tabs are always side by side, on every phone, never a dropdown. When they do
  // not all fit, the row slides sideways and the selected tab is brought into view.
  useLayoutEffect(() => {
    const row = rowRef.current;
    const selected = row?.children[selectedIndex] as HTMLElement | undefined;
    if (!row || !selected || row.scrollWidth <= row.clientWidth) return;
    row.scrollLeft = Math.max(0, selected.offsetLeft - row.offsetLeft - (row.clientWidth - selected.offsetWidth) / 2);
  }, [selectedIndex, buttons.length]);

  const Row = as;
  return (
    <div className="responsive-section-tabs">
      <Row ref={rowRef as never} className={`${className} responsive-section-tabs-row`} aria-label={ariaLabel} role={role}>
        {children}
      </Row>
    </div>
  );
}
