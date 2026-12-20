"use client";

import { useEffect, useState } from "react";

export function useCooldown() {
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (remaining <= 0) return;
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [remaining]);

  function start(seconds: number) {
    setRemaining(Math.max(0, Math.ceil(seconds)));
  }

  return { remaining, start };
}
