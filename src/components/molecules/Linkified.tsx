const URL = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;

/** Plain text with web addresses turned into links. */
export function Linkified({ text }: { text: string }) {
  return text.split(URL).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all font-medium text-accent-ink underline underline-offset-2">
        {part}
      </a>
    ) : (
      part
    ),
  );
}

