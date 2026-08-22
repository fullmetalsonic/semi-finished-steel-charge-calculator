import { useEffect, useState } from "react";

export function useStoredState(key, initialValue, migrate = (value) => value) {
  const [value, setValue] = useState(() => {
    try {
      const stored = window.localStorage.getItem(key);
      return stored ? { ...initialValue, ...migrate(JSON.parse(stored)) } : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    window.localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
}
