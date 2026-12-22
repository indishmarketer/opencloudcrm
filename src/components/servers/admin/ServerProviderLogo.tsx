"use client";

import { useId, useRef, useState } from "react";
import SafeImage from "@/components/SafeImage";

const button = "rounded-lg border border-line bg-paper px-3 py-2 text-xs disabled:opacity-50";

export default function ServerProviderLogo({ name, url, referenceUrl, onReference, onLogo, onBrowse, onBusy }: {
  name: string; url: string; referenceUrl: string;
  onReference: (value: string) => void; onLogo: (value: string) => void;
  onBrowse: () => void; onBusy: (busy: boolean) => void;
}) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"fetch" | "upload" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function importLogo(file?: File) {
    setBusy(file ? "upload" : "fetch"); onBusy(true); setMessage(""); setError("");
    try {
      const form = new FormData();
      if (file) { form.append("file", file); form.append("name", name); }
      const response = await fetch("/api/console/servers/logo", file
        ? { method: "POST", body: form }
        : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reference_url: referenceUrl, name }) });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Could not import the logo.");
      onLogo(result.url);
      setMessage("Saved to your media library. Check the preview, then save the provider to use it.");
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not import the logo."); }
    finally { setBusy(null); onBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  return <section className="space-y-4 rounded-xl border border-line p-4 bg-white" aria-labelledby={`${id}-title`}>
    <div className="flex items-center gap-4">
      {url && <div className="flex h-20 w-24 shrink-0 items-center justify-center rounded-lg border border-line bg-white p-2"><SafeImage src={url} alt={`${name || "Provider"} logo preview`} width={80} height={64} className="max-h-16 w-auto object-contain" /></div>}
      <div><h4 id={`${id}-title`} className="text-sm font-medium">Provider logo</h4><p className="mt-1 text-xs leading-relaxed text-ink-soft">Upload an image, choose an existing one, or fetch from a reference URL.</p></div>
    </div>
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={!!busy} className={button} onClick={() => fileRef.current?.click()}>{busy === "upload" ? "Uploading…" : "Upload logo"}</button>
      <button type="button" disabled={!!busy} className={button} onClick={onBrowse}>Choose from media library</button>
      {url && <button type="button" disabled={!!busy} onClick={() => { onLogo(""); setMessage(""); setError(""); }} className="px-2 text-xs underline">Remove logo</button>}
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" aria-label="Upload provider logo" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importLogo(file); }} />
    </div>
    <div>
      <label htmlFor={`${id}-reference`} className="mb-1.5 block text-sm font-medium">Reference URL</label>
      <div className="flex flex-col gap-2 sm:flex-row"><input id={`${id}-reference`} type="url" value={referenceUrl} onChange={(event) => { onReference(event.target.value); setError(""); }} placeholder="https://provider.com or a direct image URL" maxLength={2000} className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent" /><button type="button" disabled={!!busy || !referenceUrl.trim()} onClick={() => void importLogo()} className={button}>{busy === "fetch" ? "Fetching…" : "Fetch logo"}</button></div>
      <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">Used only to find the logo. Visitor clicks still use your destination URL. PNG, JPG, WEBP or GIF, up to 5 MB.</p>
    </div>
    {message && <p role="status" className="text-xs leading-relaxed text-ink-soft">{message}</p>}
    {error && <p role="alert" className="text-xs leading-relaxed text-red-700">{error}</p>}
  </section>;
}
