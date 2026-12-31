const PATHS = {
  back: "M12 4 6 10l6 6",
  undo: "M7 4 3.5 7.5 7 11M4 7.5h8a4.5 4.5 0 0 1 0 9H8",
  redo: "m13 4 3.5 3.5L13 11M16 7.5H8a4.5 4.5 0 0 0 0 9h4",
  bullets: "M8 5h9M8 10h9M8 15h9M3.5 5h.01M3.5 10h.01M3.5 15h.01",
  numbers: "M9 5h8M9 10h8M9 15h8M2.8 4 4 3.2V7M2.8 12.6c.3-1 2.2-1 2.2.2 0 1-2.2 1.8-2.2 3.2H5",
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"
      strokeWidth={1.7} aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
