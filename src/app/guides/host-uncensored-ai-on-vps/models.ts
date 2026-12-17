export type GuideModel = {
  id: string;
  name: string;
  repo: string;
  file: string;
  ram: string;
  disk: string;
  download: string;
  note: string;
  shards?: number;
};

export const guideModels: GuideModel[] = [
  {
    id: "gemma12", name: "Gemma 4 12B Heretic", repo: "llmfan46/gemma-4-12B-it-uncensored-heretic-GGUF",
    file: "gemma-4-12B-it-uncensored-heretic-Q4_K_M.gguf", ram: "32 GB", disk: "80 GB", download: "8.54 GB",
    note: "Start here. This is the smallest model in this walkthrough, using the Q4_K_M file.",
  },
  {
    id: "qwen27", name: "Qwen3.8 27B Abliterated", repo: "mrfakename/Qwen3.8-27B-abliterated-GGUF",
    file: "Qwen3.8-27B-abliterated-UD-Q4_K_XL.gguf", ram: "64 GB", disk: "100 GB", download: "17.66 GB",
    note: "This example uses the publisher's UD-Q4_K_XL file. Allow more memory than the Gemma 12B setup.",
  },
  {
    id: "gemma31", name: "Gemma 4 31B Heretic", repo: "llmfan46/gemma-4-31B-it-uncensored-heretic-v1-GGUF",
    file: "gemma-4-31B-it-uncensored-heretic-Q4_K_M.gguf", ram: "64 GB", disk: "100 GB", download: "18.69 GB",
    note: "A larger Gemma option in Q4_K_M format. Check that your VPS plan offers enough RAM before buying.",
  },
  {
    id: "deepseek", name: "DeepSeek V4.1 Flash Uncensored", repo: "Adolphsson/DeepSeek-V4.1-Flash-UNCENSORED-GGUF",
    file: "DeepSeek-V4.1-Flash-UNCENSORED-Q2_K-00001-of-00006.gguf", ram: "512 GB", disk: "500 GB", download: "270.64 GB across six files", shards: 6,
    note: "Advanced CPU setup. Even this Q2_K version is huge and sacrifices more precision. It does not fit the Hostinger 32 GB plan linked above. Confirm a suitable high-memory VPS is available before ordering.",
  },
];

export function modelDownloadCommand(model: GuideModel) {
  if (model.shards) {
    return `mkdir -p "$HOME/ai-models/${model.id}"
for part in 00001 00002 00003 00004 00005 00006; do
  file="DeepSeek-V4.1-Flash-UNCENSORED-Q2_K-\${part}-of-00006.gguf"
  curl --fail --location --retry 3 --continue-at - \\
    "https://huggingface.co/${model.repo}/resolve/main/$file" \\
    --output "$HOME/ai-models/${model.id}/$file" || break
done`;
  }
  return `mkdir -p "$HOME/ai-models/${model.id}"
curl --fail --location --retry 3 --continue-at - \\
  'https://huggingface.co/${model.repo}/resolve/main/${model.file}' \\
  --output "$HOME/ai-models/${model.id}/${model.file}"`;
}

export function modelStartCommand(model: GuideModel) {
  return `sudo docker run -d \\
  --name ai-model \\
  --restart unless-stopped \\
  -p 127.0.0.1:8080:8080 \\
  -v "$HOME/ai-models:/models:ro" \\
  ghcr.io/ggml-org/llama.cpp:server \\
  -m /models/${model.id}/${model.file} \\
  --alias private-ai \\
  --ctx-size 4096 \\
  --parallel 1 \\
  --host 0.0.0.0 \\
  --port 8080`;
}

export function deploymentPrompt(model: GuideModel) {
  return `Help me deploy ${model.name} on a CPU VPS.

Use this guide: https://www.indishmarketer.com/guides/host-uncensored-ai-on-vps
Runtime: the official ggml-org/llama.cpp Docker server image.
Model repository: https://huggingface.co/${model.repo}
Model file: ${model.file}${model.shards ? " (download all six matching Q2_K shards into the same folder)" : ""}.
Planning budget: ${model.ram} RAM and ${model.disk} free disk, with Ubuntu 24.04 LTS on x86-64.

1. Ask which provider and region I chose. Inspect an existing VPS before proposing a new purchase. Check the model license, current runtime support, file size, available RAM and disk. Do not assume these planning budgets are benchmarks.
2. Use Hostinger's official MCP for supported provider actions. Vultr's official MCP is read-only: use its official API to provision a server if needed. Keep API credentials in my local environment or secret store, never in chat, logs, code or Git.
3. Show me the plan, recurring cost and exact target server before any purchase. Ask before reinstalling, deleting, replacing existing services or changing access. Never infer permission to spend money from this prompt.
4. Use an SSH connection I authorize to install Docker, download the model and run the server. Provider MCP access alone does not give you a shell. Review any GitHub deployment script before running it; the model weights come from Hugging Face, not a Git clone.
5. Persist the model folder, bind port 8080 to 127.0.0.1, use a 4096-token context and one request at a time, and enable restart after a reboot. Do not expose the model port publicly.
6. Check the container logs and /health. Test a harmless short prompt. Report the results you actually observe, without inventing speed measurements.
7. Give me the SSH port-forward command, browser address, restart command and a short explanation of what you changed.`;
}
