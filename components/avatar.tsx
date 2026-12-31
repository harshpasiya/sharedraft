/** Each person keeps one colour everywhere: avatar, document card and access list. */
export const personClass = (name: string) => `person-${name.charCodeAt(0) % 3}`;

export function Avatar({ name }: { name: string }) {
  const initials = name.split(" ").map((part) => part[0]).join("").slice(0, 2);
  return <span className={`avatar ${personClass(name)}`} title={name} aria-hidden="true">{initials}</span>;
}
