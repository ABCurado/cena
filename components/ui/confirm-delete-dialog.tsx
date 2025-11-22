"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "./button";
import { Card } from "./card";

interface ConfirmDeleteDialogProps {
  open: boolean;
  title: string;
  description?: string;
  nameToType: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

export function ConfirmDeleteDialog({
  open,
  title,
  description,
  nameToType,
  confirmLabel = "Delete",
  onConfirm,
  onClose,
}: ConfirmDeleteDialogProps) {
  const [input, setInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setInput("");
      setSubmitting(false);
      // focus soon after open
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  if (!open) return null;

  const canConfirm = input.trim() === nameToType;

  const handleConfirm = async () => {
    if (!canConfirm || submitting) return;
    try {
      setSubmitting(true);
      await onConfirm();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/40"
        onClick={() => !submitting && onClose()}
      />
      <Card className="relative z-10 w-[95%] max-w-sm p-5">
        <h3 className="text-lg font-semibold mb-2 text-destructive">{title}</h3>
        {description && (
          <p className="text-sm text-muted-foreground mb-3">{description}</p>
        )}
        <p className="text-sm mb-2">
          Type <span className="font-semibold">{nameToType}</span> to confirm.
        </p>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="w-full px-3 py-2 border rounded-md bg-background mb-4"
          placeholder={nameToType}
        />
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!canConfirm || submitting}
            className="bg-destructive text-destructive-foreground hover:opacity-90"
          >
            {submitting ? "Deleting..." : confirmLabel}
          </Button>
        </div>
      </Card>
    </div>
  );
}













