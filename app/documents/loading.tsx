import { Brand } from "@/components/brand";

/** Shown at once, while the server reads the list. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading documents">
      <div className="bar"><Brand /></div>
      <div className="list">
        <h1>Documents</h1>
        <div className="cards waiting"><span className="sheet" /><span className="sheet" /><span className="sheet" /></div>
      </div>
    </div>
  );
}
