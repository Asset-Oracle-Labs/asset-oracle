import type { ReactNode } from "react";
import { mailtoLink } from "../config/site";

type EmailLinkProps = {
  subject: string;
  className?: string;
  children: ReactNode;
};

/** A link that opens an email with a subject. Shows a plain note while no contact address is set. */
export default function EmailLink({ subject, className, children }: EmailLinkProps) {
  const href = mailtoLink(subject);
  if (!href) return <span className="site-note">Contact email coming soon.</span>;
  return <a className={className} href={href}>{children}</a>;
}
