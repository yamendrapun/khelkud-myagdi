"use client";

import { useTransition } from "react";
import { deleteAd, deleteBracket, deleteEvent, toggleAd, toggleVerify } from "@/lib/actions";
import { Button, type ButtonProps } from "./ui/button";

function ActionButton({ run, confirmText, children, ...rest }: { run: () => Promise<void>; confirmText?: string } & ButtonProps) {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() => {
        if (confirmText && !window.confirm(confirmText)) return;
        start(() => run());
      }}
      {...rest}
    >
      {children}
    </Button>
  );
}

export const DeleteEventButton = ({ id, label, confirmText }: { id: number; label: string; confirmText: string }) => (
  <ActionButton run={() => deleteEvent(id)} confirmText={confirmText} className="text-destructive">
    {label}
  </ActionButton>
);

export const DeleteBracketButton = ({ id, label, confirmText }: { id: number; label: string; confirmText: string }) => (
  <ActionButton run={() => deleteBracket(id)} confirmText={confirmText} className="text-destructive">
    {label}
  </ActionButton>
);

export const ToggleAdButton = ({ id, label }: { id: number; label: string }) => <ActionButton run={() => toggleAd(id)}>{label}</ActionButton>;

export const DeleteAdButton = ({ id, label, confirmText }: { id: number; label: string; confirmText: string }) => (
  <ActionButton run={() => deleteAd(id)} confirmText={confirmText} className="text-destructive">
    {label}
  </ActionButton>
);

export const VerifyButton = ({ id, label }: { id: string; label: string }) => <ActionButton run={() => toggleVerify(id)}>{label}</ActionButton>;
