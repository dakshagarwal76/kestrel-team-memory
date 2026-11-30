"use client";

import { useEffect, useState } from "react";

const KEY = "kestrel-model";

export function readModel(): string {
  if (typeof window === "undefined") return "cursor";
  return localStorage.getItem(KEY) || "cursor";
}

export function writeModel(id: string) {
  localStorage.setItem(KEY, id);
  window.dispatchEvent(new Event("kestrel-model"));
}

export function useSavedModel(): string {
  const [model, setModel] = useState("cursor");
  useEffect(() => {
    const sync = () => setModel(readModel());
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("kestrel-model", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("kestrel-model", sync);
    };
  }, []);
  return model;
}
