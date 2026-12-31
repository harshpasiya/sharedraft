/** Shown at once when a document is opened, while the server reads it. */
export default function Loading() {
  return (
    <div className="editor-page" aria-busy="true" aria-label="Opening document">
      <div className="bar" />
      <main className="paper"><div className="tiptap skeleton"><i /><i /><i /><i /></div></main>
    </div>
  );
}
