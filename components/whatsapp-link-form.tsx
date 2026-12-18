"use client";

import { useState } from "react";
import {
  createWhatsAppLinkCode,
  unlinkWhatsApp,
} from "@/app/(app)/settings/whatsapp-actions";
import { formatDate } from "@/lib/format";

export type WhatsAppLinkInfo = {
  id: string;
  phone: string;
  linkedAt: string;
};

export function WhatsAppLinkForm({
  link,
  sandboxNumber,
}: {
  link: WhatsAppLinkInfo | null;
  sandboxNumber: string | null;
}) {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState<{ code: string; phone: string; expiresAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const inputClass =
    "w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal focus:ring-2 focus:ring-teal/20";

  async function handleCreate() {
    setError(null);
    setBusy(true);
    const formData = new FormData();
    formData.set("phone", phone);
    try {
      const result = await createWhatsAppLinkCode(formData);
      if (!result.ok) {
        setError(result.error);
      } else {
        setCode({ code: result.code, phone: result.phone, expiresAt: result.expiresAt });
      }
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
    }
    setBusy(false);
  }

  async function handleUnlink(id: string) {
    setError(null);
    setBusy(true);
    const formData = new FormData();
    formData.set("id", id);
    try {
      const result = await unlinkWhatsApp(formData);
      if (!result.ok) setError(result.error ?? "Couldn't unlink that number.");
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
    }
    setBusy(false);
  }

  const expiresLabel = code
    ? new Date(code.expiresAt).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="mt-3 flex flex-col gap-4 text-sm">
      {link ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-white px-4 py-3">
          <div>
            <p className="font-medium text-teal">{link.phone}</p>
            <p className="text-xs text-ink-muted">Linked {formatDate(link.linkedAt.slice(0, 10))}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleUnlink(link.id)}
            disabled={busy}
            className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-50 disabled:opacity-50"
          >
            Unlink
          </button>
        </div>
      ) : (
        <p className="text-ink-muted">
          No WhatsApp number is linked yet. Joining the Twilio sandbox alone does not link your
          account — create a code here, then send it from your WhatsApp number.
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <label className="font-medium" htmlFor="whatsapp-phone">
          Your WhatsApp number (international format)
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="whatsapp-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 512 555 0100"
            className={`${inputClass} max-w-xs`}
          />
          <button
            type="button"
            onClick={() => void handleCreate()}
            disabled={busy || !phone.trim()}
            className="rounded-md bg-teal px-4 py-2 text-sm font-medium text-white hover:bg-teal-dark disabled:opacity-50"
          >
            {busy ? "Working…" : "Get verification code"}
          </button>
        </div>
      </div>

      {code && (
        <div role="status" className="rounded-md border border-amber bg-amber-soft/50 p-4">
          <p className="font-medium text-ink">
            Send this from WhatsApp {code.phone} to {sandboxNumber ?? "the Twilio sandbox number"}:
          </p>
          <p className="mt-2 font-mono text-lg font-semibold text-teal">LINK {code.code}</p>
          <p className="mt-1 text-xs text-ink-muted">
            Single use, expires at {expiresLabel}. Create a new code if it expires.
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
