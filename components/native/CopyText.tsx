/** Render the inline links used in the approved copy without allowing HTML. */
export function CopyText({ text }: { text?: string | null }) {
  return (text ?? '').split(/(\[[^\]\n]+\]\((?:https?:\/\/|mailto:|\/(?!\/)|#)[^\s)]+\))/g).map((part, index) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    return index % 2 && link ? <a key={index} href={link[2]}>{link[1]}</a> : part;
  });
}
