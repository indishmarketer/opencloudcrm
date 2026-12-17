"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import styles from "@/app/guides/host-uncensored-ai-on-vps/guide.module.css";

export default function GuideCommand({ command, label, location = "On your VPS", wrap = false }: {
  command: string;
  label: string;
  location?: string;
  wrap?: boolean;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(command);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div className={styles.command}>
      <div className={styles.commandBar}>
        <span>{location}</span>
        <button type="button" onClick={copyCommand} aria-label={`Copy ${label}`}>
          {status === "copied" ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          {status === "copied" ? "Copied" : "Copy"}
        </button>
      </div>
      <pre tabIndex={0} aria-label={label} className={wrap ? styles.wrappedCommand : undefined}><code>{command}</code></pre>
      <span className={styles.copyStatus} role="status" aria-live="polite">
        {status === "copied" ? `${label} copied.` : status === "failed" ? "Select the command text and copy it with your keyboard." : ""}
      </span>
    </div>
  );
}
