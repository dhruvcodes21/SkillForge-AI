"use client";

import { useEffect, useState } from "react";

import type { AppMode } from "@/lib/types";

const KEY = "skillforge:mode";

export function useRoleMode() {
  const [mode, setModeState] = useState<AppMode>("candidate");

  useEffect(() => {
    const stored = window.localStorage.getItem(KEY);
    if (stored === "candidate" || stored === "recruiter") {
      setModeState(stored);
    }

    const handler = () => {
      const value = window.localStorage.getItem(KEY);
      if (value === "candidate" || value === "recruiter") {
        setModeState(value);
      }
    };

    window.addEventListener("storage", handler);
    window.addEventListener("skillforge-mode", handler);
    return () => {
      window.removeEventListener("storage", handler);
      window.removeEventListener("skillforge-mode", handler);
    };
  }, []);

  const setMode = (value: AppMode) => {
    window.localStorage.setItem(KEY, value);
    setModeState(value);
    window.dispatchEvent(new Event("skillforge-mode"));
  };

  return { mode, setMode };
}
