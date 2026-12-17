"use client";

import { useState } from "react";
import GuideCommand from "@/components/guides/GuideCommand";
import { deploymentPrompt, guideModels, modelDownloadCommand, modelStartCommand } from "@/app/guides/host-uncensored-ai-on-vps/models";
import styles from "@/app/guides/host-uncensored-ai-on-vps/guide.module.css";

export default function GuideModelSetup({ mode = "manual" }: { mode?: "manual" | "agent" }) {
  const [selected, setSelected] = useState(guideModels[0].id);
  const model = guideModels.find(item => item.id === selected)!;
  return <div>
    <fieldset className={styles.modelChoice}>
      <legend>{mode === "agent" ? "Choose the model for your agent" : "Choose the model to install"}</legend>
      {guideModels.map(item => <label key={item.id}>
        <input type="radio" name={`model-${mode}`} value={item.id} checked={selected === item.id} onChange={() => setSelected(item.id)} />
        <span>{item.name}<small>{item.ram} RAM planning budget · {item.download} download</small></span>
      </label>)}
    </fieldset>
    <div aria-live="polite" className={styles.modelInfo}>
      <h3>{model.name}</h3>
      <p>{model.note}</p>
      <p>Plan around <strong>{model.ram} RAM</strong> and <strong>{model.disk} free disk</strong>. These are planning targets, not tested minimums or speed guarantees. <a href={`https://huggingface.co/${model.repo}`} target="_blank" rel="noopener noreferrer">Read the model card</a> before downloading.</p>
    </div>
    {mode === "agent" ? <GuideCommand command={deploymentPrompt(model)} label={`${model.name} deployment prompt`} location="Paste into your coding agent" wrap /> : <>
      <p>Download the file on your VPS. An interrupted download can resume when you run the same command again.</p>
      <GuideCommand command={modelDownloadCommand(model)} label={`${model.name} download`} />
      {model.shards ? <p>Wait for all six files to finish. Keep their names unchanged in the same folder. The start command points to the first shard so llama.cpp can find the rest.</p> : null}
      <p>Then start the model. These commands assume a fresh setup. Run one model at a time; if <code>ai-model</code> already exists, inspect it before replacing it.</p>
      <GuideCommand command={modelStartCommand(model)} label={`${model.name} start command`} />
    </>}
  </div>;
}
