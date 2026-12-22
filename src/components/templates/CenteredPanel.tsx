import type { ReactNode } from "react";
import { Card } from "../atoms/Card";
import { LaurelMark } from "../atoms/LaurelMark";

/** Narrow centered card with the logo on top: sign-in, join, and "you need to sign in" pages. */
export function CenteredPanel({
  eyebrow,
  title,
  description,
  children,
  banner,
}: {
  /** An image across the top of the card (a tournament's banner). */
  banner?: string | null;
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Card padding="none" className="mx-auto max-w-md overflow-hidden px-6 py-10 sm:px-10">
      {banner && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={banner} alt="" aria-hidden className="-mx-6 -mt-10 mb-8 aspect-[3/1] w-[calc(100%+3rem)] max-w-none object-cover sm:-mx-10 sm:w-[calc(100%+5rem)]" />
      )}
      <div className="text-center">
        <LaurelMark className="mx-auto h-10 w-10 text-accent-strong" />
        {eyebrow && <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-subtle">{eyebrow}</p>}
        <h1 className={`font-display text-3xl font-semibold text-ink ${eyebrow ? "mt-1" : "mt-4"}`}>{title}</h1>
        {description && <div className="mt-2 text-muted">{description}</div>}
      </div>
      {children && <div className="mt-8">{children}</div>}
    </Card>
  );
}
