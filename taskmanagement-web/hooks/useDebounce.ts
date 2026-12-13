import { useEffect, useState } from "react";

// Returns `value`, but only after it has stopped changing for `delayMs`.
// While the user keeps typing, the timer restarts and the old value is kept.
export function useDebounce<T>(value: T, delayMs = 400): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer); // typing again cancels the previous timer
  }, [value, delayMs]);

  return debounced;
}