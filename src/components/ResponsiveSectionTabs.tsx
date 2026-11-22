import { Children, isValidElement, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import BrandedSelect from "./BrandedSelect";

/**
 * A row of section buttons that stays a row while it fits on one line, and turns into the branded dropdown when it
 * does not (for example on a phone). The buttons stay in the page, hidden, so the row is measured again whenever
 * the screen changes size. Each child must be a button with an onClick; the selected one is the button marked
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

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
  return "";
}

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
  const wrapRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLElement>(null);
  const [collapsed, setCollapsed] = useState(false);

  const buttons = Children.toArray(children).filter((child): child is ReactElement<ButtonProps> =>
    isValidElement(child) && typeof (child.props as ButtonProps).onClick === "function");
  const options = buttons.map((button, index) => ({ value: String(index), label: textOf(button.props.children).trim() || `Section ${index + 1}` }));
  const selectedIndex = Math.max(0, buttons.findIndex((button) => isSelected(button.props)));

  useLayoutEffect(() => {
    const row = rowRef.current;
    const wrap = wrapRef.current;
    if (!row || !wrap) return;
    const measure = () => {
      const items = Array.from(row.children) as HTMLElement[];
      if (items.length < 2) { setCollapsed(false); return; }
      const top = items[0].offsetTop;
      const wraps = items.some((item) => Math.abs(item.offsetTop - top) > 2);
      const overflows = row.scrollWidth > row.clientWidth + 1;
      setCollapsed(wraps || overflows);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [buttons.length]);

  const Row = as;
  return (
    <div ref={wrapRef} className={`responsive-section-tabs${collapsed ? " is-collapsed" : ""}`}>
      <Row ref={rowRef as never} className={`${className} responsive-section-tabs-row`} aria-label={ariaLabel} role={role} aria-hidden={collapsed || undefined}>
        {children}
      </Row>
      {collapsed && buttons.length > 1 && (
        <BrandedSelect
          ariaLabel={ariaLabel ?? "Section"}
          value={String(selectedIndex)}
          options={options}
          onChange={(value) => buttons[Number(value)]?.props.onClick?.()}
          className="responsive-section-tabs-select"
        />
      )}
    </div>
  );
}
