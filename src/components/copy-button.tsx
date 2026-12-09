"use client";

import { useState } from "react";
import { Button, type ButtonProps } from "./ui/button";

export function CopyButton({ text, label, doneLabel, ...rest }: { text: string; label: string; doneLabel: string } & ButtonProps) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {}
      }}
      {...rest}
    >
      {done ? doneLabel : label}
    </Button>
  );
}
