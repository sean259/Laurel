import Link from "next/link";
import { playerHref } from "@/lib/profile";

/** A player's name; with `link`, it opens their profile (lib/profile.ts). */
export function PlayerName({ name, link, className = "" }: { name: string; link?: boolean; className?: string }) {
  if (!link || !name.trim()) return <span className={className}>{name}</span>;
  return (
    <Link href={playerHref(name)} className={`underline-offset-2 hover:text-accent-ink hover:underline ${className}`} title={`${name}’s profile`}>
      {name}
    </Link>
  );
}
