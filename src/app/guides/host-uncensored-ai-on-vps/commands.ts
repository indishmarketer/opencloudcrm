export const connectCommand = "ssh YOUR_USER@YOUR_SERVER_IP";

export const checkServerCommand = `uname -m
free -h
df -h /`;

export const installDockerCommand = `sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

sudo tee /etc/apt/sources.list.d/docker.sources > /dev/null <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "$VERSION_CODENAME")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo docker run --rm hello-world`;

export const downloadModelCommand = `mkdir -p "$HOME/ai-models"

curl --fail --location --retry 3 --continue-at - \\
  'https://huggingface.co/llmfan46/gemma-4-12B-it-uncensored-heretic-GGUF/resolve/main/gemma-4-12B-it-uncensored-heretic-Q4_K_M.gguf' \\
  --output "$HOME/ai-models/gemma-4-12b-q4.gguf"`;

export const startModelCommand = `sudo docker run -d \\
  --name ai-model \\
  --restart unless-stopped \\
  -p 127.0.0.1:8080:8080 \\
  -v "$HOME/ai-models:/models:ro" \\
  ghcr.io/ggml-org/llama.cpp:server \\
  -m /models/gemma-4-12b-q4.gguf \\
  --alias gemma-vps \\
  --ctx-size 4096 \\
  --parallel 1 \\
  --host 0.0.0.0 \\
  --port 8080`;

export const logsCommand = "sudo docker logs --tail 50 ai-model";
export const healthCommand = "curl --fail --silent --show-error http://127.0.0.1:8080/health";
export const tunnelCommand = "ssh -N -L 8080:127.0.0.1:8080 YOUR_USER@YOUR_SERVER_IP";
export const apiCommand = `curl http://127.0.0.1:8080/v1/chat/completions \\
  -H 'Content-Type: application/json' \\
  -d '{
    "model": "gemma-vps",
    "messages": [{"role": "user", "content": "Explain what a VPS is in three short sentences."}],
    "max_tokens": 128
  }'`;

export const restartCommand = "sudo docker restart ai-model";
export const usageCommand = "sudo docker stats --no-stream ai-model";

export const sources = {
  model: "https://huggingface.co/llmfan46/gemma-4-12B-it-uncensored-heretic-GGUF",
  modelFiles: "https://huggingface.co/llmfan46/gemma-4-12B-it-uncensored-heretic-GGUF/tree/main",
  docker: "https://docs.docker.com/engine/install/ubuntu/",
  runtime: "https://github.com/ggml-org/llama.cpp/blob/master/docs/docker.md",
  server: "https://github.com/ggml-org/llama.cpp/tree/master/tools/server",
  qwen: "https://huggingface.co/mrfakename/Qwen3.8-27B-abliterated-GGUF",
  gemma31: "https://huggingface.co/llmfan46/gemma-4-31B-it-uncensored-heretic-v1-GGUF",
};

export const chapters = [
  { id: "before-you-start", label: "Before you start" },
  { id: "choose-a-vps", label: "1. Choose a VPS" },
  { id: "connect", label: "2. Connect to the server" },
  { id: "install-docker", label: "3. Install Docker" },
  { id: "download-model", label: "4. Download the model" },
  { id: "start-model", label: "5. Start the model" },
  { id: "open-chat", label: "6. Open your chat" },
  { id: "keep-it-running", label: "Keep it running" },
  { id: "other-models", label: "Use another model" },
  { id: "troubleshooting", label: "Troubleshooting" },
  { id: "questions", label: "Common questions" },
];

export const hosting = {
  hostinger: "https://www.hostinger.com/cart?page=vps-hosting&position=3&pricing_table=vps_kvm_hosting&product=vps%3Avps_kvm_8%3A24&referral_type=cart_link&REFERRALCODE=1SHUBHO63&referral_id=01a24769-d315-70ee-9e59-a7697bca5aef",
  vultr: "https://www.vultr.com/?ref=9937337",
};
