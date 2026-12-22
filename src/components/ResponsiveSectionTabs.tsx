import { Children, isValidElement, useEffect, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from "react";

/**
 * A row of section buttons, always side by side on one line on every screen (never a dropdown, never two-line names).
 * If the buttons do not fit, the row swipes sideways and fades at the edge that has more buttons past it. Each child
 * must be a button with an onClick; the selected one is the button marked aria-pressed, aria-selected, aria-current
 * or the "active" class.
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

  // Owner's rules (6 and 22 Dec 2026): section tabs are always side by side on one line, on every phone and computer,
  // never a dropdown. When they do not all fit, the row swipes sideways and the selected tab is brought into view.
  useLayoutEffect(() => {
    const row = rowRef.current;
    const selected = row?.children[selectedIndex] as HTMLElement | undefined;
    if (!row || !selected || row.scrollWidth <= row.clientWidth) return;
    row.scrollLeft = Math.max(0, selected.offsetLeft - row.offsetLeft - (row.clientWidth - selected.offsetWidth) / 2);
  }, [selectedIndex, buttons.length]);

  // Which edges have more buttons past them (owner, 22 Dec 2026): the row fades there so it reads as "swipe for more".
  const [more, setMore] = useState({ left: false, right: false });
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const update = () => {
      const left = row.scrollLeft > 2;
      const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 2;
      setMore((current) => (current.left === left && current.right === right ? current : { left, right }));
    };
    update();
    row.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(row);
    window.addEventListener("resize", update);
    return () => {
      row.removeEventListener("scroll", update);
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [buttons.length]);

  const Row = as;
  return (
    <div className={`responsive-section-tabs${more.left ? " has-more-left" : ""}${more.right ? " has-more-right" : ""}`}>
      <Row ref={rowRef as never} className={`${className} responsive-section-tabs-row`} aria-label={ariaLabel} role={role}>
        {children}
      </Row>
    </div>
  );
}
