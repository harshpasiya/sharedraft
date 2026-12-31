export function Avatar({ name }: { name: string }) {
  const color = name.charCodeAt(0) % 3;
  const initials = name.split(" ").map((part) => part[0]).join("").slice(0, 2);
  return <span className={`avatar avatar-${color}`} aria-hidden="true">{initials}</span>;
}
