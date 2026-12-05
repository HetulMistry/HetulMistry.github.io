import { useEffect, useState } from "react";

export function useFormattedTimestamp() {
  const [timestamp, setTimestamp] = useState("");

  useEffect(() => {
    const update = () => {
      setTimestamp(
        new Date().toLocaleString(undefined, {
          year: "numeric",
          month: "short",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      );
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  return timestamp;
}
