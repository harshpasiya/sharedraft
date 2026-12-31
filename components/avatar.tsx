const COLOURS = 6;

/** Each person keeps one colour everywhere: avatar, document card and access list. */
export const personClass = (name: string) =>
  `person-${[...name].reduce((hash, letter) => (hash * 29 + letter.codePointAt(0)!) % 9973, 7) % COLOURS}`;

export function Avatar({ name }: { name: string }) {
  const initials = name.split(" ").filter(Boolean).map((part) => [...part][0]).slice(0, 2).join("").toUpperCase();
  return <span className={`avatar ${personClass(name)}`} title={name} aria-hidden="true">{initials}</span>;
}
