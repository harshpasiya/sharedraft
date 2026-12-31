"use client";

import { useEffect, useState } from "react";

/** Filled in after loading, because the server does not know the reader's clock or language. */
export function TimeAgo({ date }: { date: string }) {
  const [label, setLabel] = useState("");
  useEffect(() => {
    const minutes = Math.round((Date.now() - Date.parse(date)) / 60_000);
    const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
    setLabel(
      minutes < 1 ? "just now"
        : minutes < 60 ? format.format(-minutes, "minute")
        : minutes < 1440 ? format.format(-Math.round(minutes / 60), "hour")
        : new Date(date).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" }),
    );
  }, [date]);
  return <time dateTime={date}>{label}</time>;
}
