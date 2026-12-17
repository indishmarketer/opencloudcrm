import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import BlogNewsletterPopup from "@/components/BlogNewsletterPopup";
import GuideCommand from "@/components/guides/GuideCommand";
import GuideModelSetup from "@/components/guides/GuideModelSetup";
import { sharePageMetadata } from "@/lib/ogImage";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { serializeJsonLd } from "@/lib/jsonLd";
import { checkServerCommand, connectCommand, healthCommand, hosting, installDockerCommand, logsCommand, restartCommand, sources, tunnelCommand, usageCommand } from "./commands";
import styles from "./guide.module.css";

const path = "/guides/host-uncensored-ai-on-vps";
const title = "How to host uncensored AI on a VPS";
const description = "Host uncensored AI on a VPS with Hostinger or Vultr. Follow the video tutorials, use model-specific CPU commands, or give an AI agent the deployment prompt.";
const imageRoot = "/guides/uncensored-ai";

export async function generateMetadata(): Promise<Metadata> {
  const metadata = await sharePageMetadata(path, title, description, `${SITE_URL}${imageRoot}/gemma-gguf.jpg`);
  return { ...metadata, openGraph: { ...metadata.openGraph, type: "article" } };
}

function Reference({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}

function HostingActions() {
  return <div className={styles.hostingActions} aria-label="VPS hosting options">
    <a className={styles.referral} href={hosting.hostinger} target="_blank" rel="sponsored nofollow noopener noreferrer">Get a Hostinger VPS</a>
    <a className={styles.referral} href={hosting.vultr} target="_blank" rel="sponsored nofollow noopener noreferrer">Get a Vultr VPS</a>
  </div>;
}

function Screenshot({ file, alt, children, width = 1521, height = 667, priority = false }: {
  file: string; alt: string; children: React.ReactNode; width?: number; height?: number; priority?: boolean;
}) {
  return <figure className={styles.figure}>
    <a href={`${imageRoot}/${file}`} target="_blank" rel="noopener noreferrer" aria-label={`Enlarge: ${alt}`}>
      <Image src={`${imageRoot}/${file}`} alt={alt} width={width} height={height} sizes="(max-width: 820px) 100vw, 780px" preload={priority} />
    </a>
    <figcaption>{children}</figcaption>
  </figure>;
}

function Tutorial({ id, provider, name, creator, href }: { id: string; provider: string; name: string; creator: string; href: string }) {
  return <figure className={styles.tutorial}>
    <iframe src={`https://www.youtube-nocookie.com/embed/${id}`} title={name} loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
    <a className={styles.referral} href={href} target="_blank" rel="sponsored nofollow noopener noreferrer">Set up your {provider} VPS</a>
    <figcaption><Reference href={`https://www.youtube.com/watch?v=${id}`}>{name}</Reference> by {creator}. The button is my referral link. I may earn a commission at no extra cost to you.</figcaption>
  </figure>;
}

export default function UncensoredAiVpsGuide() {
  return <article className={styles.article}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd({
      "@context": "https://schema.org", "@type": "TechArticle", headline: title, description,
      url: `${SITE_URL}${path}`, image: `${SITE_URL}${imageRoot}/gemma-gguf.jpg`, inLanguage: "en", dateModified: "2026-12-17",
    }) }} />
    <header className={styles.header}>
      <h1>{title}</h1>
      <p className={styles.subtitle}>Set up a server on Hostinger or Vultr, choose your model, and open your own private chat. Follow the steps yourself or let an AI agent handle the commands.</p>
    </header>
    <Screenshot file="gemma-gguf.jpg" alt="Gemma 4 12B Heretic GGUF files on Hugging Face, including the 8.54 GB Q4_K_M download" priority>
      The actual model files on <Reference href={sources.modelFiles}>Hugging Face</Reference>. The Q4_K_M file is the starting example in this guide.
    </Screenshot>
    <p>I deployed an uncensored AI model on a VPS for personal use. I use it to draft content for my website and help me write code. I wanted to choose the model and manage the setup myself.</p>
    <p>In this tutorial, I’ll walk you through that setup. You can use Qwen, DeepSeek or one of the Gemma models below. Start with a model that fits your server, then follow the installation steps.</p>
    <div className={styles.contents}>
      <nav aria-labelledby="guide-contents-title">
        <h2 id="guide-contents-title">In this guide</h2>
        <ol>
          <li><a href="#server-size">Choose a model and check the server requirements</a></li>
          <li><a href="#hostinger">Set up your VPS on Hostinger</a></li>
          <li><a href="#vultr">Set up your VPS on Vultr</a></li>
          <li><a href="#manual-setup">Install and run the model yourself</a></li>
          <li><a href="#ai-agent">Let an AI agent handle the setup</a></li>
          <li><a href="#troubleshooting">Fix common setup problems</a></li>
          <li><a href="#questions">Common questions</a></li>
        </ol>
      </nav>
      <HostingActions />
      <p className={styles.referralNote}>Referral links. I may earn a commission at no extra cost to you. The Hostinger link opens the 32 GB plan for the Gemma 12B example. Check the requirements below before buying.</p>
    </div>

    <section id="server-size">
      <h2>Choose the model before buying the server</h2>
      <p>This is a CPU-only walkthrough. Use Ubuntu 24.04 LTS on an x86-64 VPS with SSH access. For your first setup, I suggest the smaller Gemma model.</p>
      <ul>
        <li><strong>Gemma 4 12B Heretic:</strong> plan around 32 GB RAM and 80 GB free disk. The Q4_K_M download is about 8.54 GB.</li>
        <li><strong>Qwen3.8 27B Abliterated:</strong> plan around 64 GB RAM and 100 GB free disk. The selected UD-Q4_K_XL file is about 17.66 GB.</li>
        <li><strong>Gemma 4 31B Heretic:</strong> plan around 64 GB RAM and 100 GB free disk. Its Q4_K_M file is about 18.69 GB.</li>
        <li><strong>DeepSeek V4.1 Flash Uncensored:</strong> an advanced setup. Even the Q2_K download is about 270.64 GB. A 512 GB RAM and 500 GB free-disk budget gives much more room, but confirm the exact configuration before buying.</li>
      </ul>
      <p>These are planning budgets, not measured minimums. The model needs memory beyond its download size. Replies can be slow on a VPS, especially with long prompts. Start with one conversation and a short context.</p>
      <p>The Hostinger referral link below opens its 32 GB plan for the Gemma 12B example. Choose a different plan or provider for the larger setups. Always check the resources, billing period, total cost and renewal price.</p>
      <HostingActions />
    </section>

    <section id="hostinger">
      <h2>1. Set up a VPS on <a href={hosting.hostinger} target="_blank" rel="sponsored nofollow noopener noreferrer">Hostinger</a></h2>
      <p>Choose this section if you use Hostinger. Once your server is ready, skip the Vultr section and continue to the model installation.</p>
      <ol>
        <li>Choose a VPS with enough memory for your model. For the first Gemma 12B example, use the 32 GB plan.</li>
        <li>Choose a server location near you.</li>
        <li>Select <strong>Plain OS</strong>, then <strong>Ubuntu 24.04 LTS</strong>. You do not need a separate control panel for this walkthrough.</li>
        <li>Finish the initial setup. Save your SSH credentials privately and wait for the server to become ready.</li>
        <li>Open <strong>VPS → Manage</strong> in hPanel. Find the IP address and SSH access details. The web console is useful if you need to check a connection problem.</li>
      </ol>
      <Screenshot file="hostinger-dashboard.png" alt="Hostinger's example VPS dashboard showing Ubuntu, the server IP address, SSH details and resource usage" width={1023} height={345}>
        Hostinger&apos;s own <Reference href="https://www.hostinger.com/support/5726606-how-to-use-the-vps-dashboard-in-hostinger/">dashboard example</Reference>. This is where you find the server details, not a screenshot of my private account.
      </Screenshot>
      <p>The video below walks through Ubuntu setup, SSH keys and the dashboard. It uses a smaller demo plan. Use the memory budget for your chosen model above.</p>
      <Tutorial id="oDzkmotLgks" provider="Hostinger" name="Hostinger VPS Tutorial 2026: Step-by-Step Guide for Beginners" creator="Metics Media" href={hosting.hostinger} />
      <p>Hostinger also offers application templates. Those follow their own setup steps. This walkthrough uses plain Ubuntu and llama.cpp so all four model options follow the same installation path.</p>
    </section>

    <section id="vultr">
      <h2>2. Set up a VPS on <a href={hosting.vultr} target="_blank" rel="sponsored nofollow noopener noreferrer">Vultr</a></h2>
      <p>Use this section instead if you choose Vultr. You only need one provider.</p>
      <ol>
        <li>In the Vultr dashboard, choose <strong>Deploy</strong> to create a new server.</li>
        <li>Choose a CPU instance and a nearby region. Check the RAM and disk against the model budget above.</li>
        <li>Select <strong>Ubuntu 24.04 LTS x64</strong>. Add your SSH public key if you already use one.</li>
        <li>Give the server a name, check backup charges and the total price, then deploy it.</li>
        <li>Wait for <strong>Running</strong>. Open the instance details and save the IP address and SSH login information privately.</li>
      </ol>
      <p>This tutorial shows the deployment screen and SSH login. It demonstrates a small server and a newer Ubuntu release. For this guide, use Ubuntu 24.04 LTS and the resources required by your model.</p>
      <Tutorial id="ZYd_7Vg992A" provider="Vultr" name="How to Create a Linux VPS Server on Vultr: Complete Configuration" creator="Happy Ghost" href={hosting.vultr} />
      <p>You now have the same starting point on either provider: an Ubuntu VPS and SSH access. The installation below works the same way on both.</p>
    </section>

    <section id="manual-setup">
      <h2>3. Connect to your VPS</h2>
      <p>Open Windows Terminal, Terminal on macOS, or your Linux terminal. Replace the username and IP address with the details from your hosting dashboard.</p>
      <GuideCommand command={connectCommand} label="SSH connection command" location="On your computer" />
      <p>Use an account with sudo access, or the initial root account supplied by your provider. Check the server before downloading anything:</p>
      <GuideCommand command={checkServerCommand} label="Server resource checks" />
      <p><code>uname -m</code> should show <code>x86_64</code>. Check the available RAM and free disk against your chosen model.</p>
    </section>

    <section id="install-docker">
      <h2>4. Install Docker</h2>
      <p>Docker runs the model server. On a fresh Ubuntu VPS, use these commands from <Reference href={sources.docker}>Docker&apos;s official installation guide</Reference>.</p>
      <GuideCommand command={installDockerCommand} label="Docker installation commands" />
      <p>The last command should print the hello-world confirmation. If Docker already works on your server, skip the installation.</p>
    </section>

    <section id="model-setup">
      <h2>5. Download and start your model</h2>
      <p>Choose one model below. Its download command and start command will appear in order. The model card explains who published it and which license applies.</p>
      <p>The application code comes from <Reference href="https://github.com/ggml-org/llama.cpp">llama.cpp on GitHub</Reference>. We use its ready-made Docker image. The weights come from Hugging Face as GGUF files. You do not need to clone the model repository.</p>
      <GuideModelSetup />
      <p>The model runs with a 4,096-token context and one request at a time. Its files stay on your VPS, and Docker restarts it after a reboot. The model port stays private on <code>127.0.0.1</code>.</p>
      <Screenshot file="qwen-model.jpg" alt="Qwen3.8 27B Abliterated GGUF model card on Hugging Face">
        Each model has its own files and license. <Reference href={sources.qwen}>Qwen&apos;s model card</Reference> is a separate download from the Gemma example.
      </Screenshot>
      <p>Check the startup log, then the health endpoint:</p>
      <GuideCommand command={logsCommand} label="Model startup logs" />
      <GuideCommand command={healthCommand} label="Model health check" />
      <p>A 503 response can mean the model is still loading. Once it is ready, expect <code>{'{"status":"ok"}'}</code>. If the container exits, check the log before continuing.</p>
    </section>

    <section id="open-chat">
      <h2>6. Open your chat</h2>
      <p>Open a second terminal on your computer. Keep this SSH connection running:</p>
      <GuideCommand command={tunnelCommand} label="Private browser connection" location="On your computer" />
      <p>Now open <code>http://127.0.0.1:8080</code> in your browser. This is llama.cpp&apos;s built-in chat. Try a short prompt first, such as asking it to explain a topic in three sentences.</p>
      <p>The blank terminal is normal. It holds the connection open. Closing it ends browser access from your computer, but the model keeps running on the VPS.</p>
    </section>

    <section id="ai-agent">
      <h2>Let an AI agent handle the setup</h2>
      <p>If you use a coding agent with terminal access, it can run the installation for you. It needs access to your provider and an authorized SSH connection to the VPS. Connecting a provider MCP alone does not give it a server shell.</p>
      <h3>Hostinger: connect its official MCP</h3>
      <p>For Codex CLI, add the hosted MCP and sign in through the browser:</p>
      <GuideCommand command={'codex mcp add hostinger --url https://mcp.hostinger.com\ncodex mcp login hostinger'} label="Hostinger MCP connection" location="On your computer" />
      <p><Reference href="https://github.com/hostinger/mcp">Hostinger&apos;s official MCP</Reference> supports provider actions. Ask the agent to inspect the existing VPS first, then use SSH to install Docker and the model. Hostinger&apos;s web-console agent is another option for commands on an existing VPS.</p>
      <h3>Vultr: use its API for provisioning, then SSH</h3>
      <p>Vultr has an <Reference href="https://github.com/vultr/vultr-mcp">official MCP server</Reference>, but the current release is read-only. It can inspect your account; it cannot create or change a server. For deployment, the agent needs <Reference href="https://www.vultr.com/api/">Vultr&apos;s API</Reference> and SSH access.</p>
      <p>You can connect the read-only MCP in Codex with:</p>
      <GuideCommand command={'codex mcp add vultr --url https://mcp.vultr.com/mcp\ncodex mcp login vultr'} label="Vultr MCP connection" location="On your computer" />
      <p>For API provisioning, create a key in your Vultr account and keep it in your local secret store or terminal environment as <code>VULTR_API_KEY</code>. Follow the account&apos;s API access rules. Never paste the key into the prompt or commit it to GitHub. For Hostinger&apos;s local API-token MCP mode, use <code>HOSTINGER_API_TOKEN</code>; the hosted OAuth connection above does not need it.</p>
      <Screenshot file="vultr-mcp.jpg" alt="Vultr's official MCP documentation showing that its current server is read-only" width={894} height={297}>
        Check the current capabilities before asking an agent to deploy. <Reference href="https://github.com/vultr/vultr-mcp">Vultr&apos;s MCP documentation</Reference> separates account inspection from API provisioning.
      </Screenshot>
      <h3>Copy this prompt into your agent</h3>
      <p>Choose the model, then copy the prompt. It tells the agent to check the server, use the correct files, and report what actually worked. You still approve any server purchase or changes to an existing service.</p>
      <GuideModelSetup mode="agent" />
      <p>Get a VPS with the resources your model needs, then use the prompt above to work through the installation.</p>
      <HostingActions />
    </section>

    <section id="troubleshooting">
      <h2>If something goes wrong</h2>
      <h3>The container stops</h3>
      <p>Read <code>sudo docker logs ai-model</code> and check RAM with <code>free -h</code>. An out-of-memory error calls for a smaller model, a shorter context, or more memory.</p>
      <h3>The browser does not connect</h3>
      <p>Check the health endpoint on the VPS first. Then check that the second SSH terminal is still open. If port 8080 is busy on your computer, use <code>ssh -N -L 8081:127.0.0.1:8080 YOUR_USER@YOUR_SERVER_IP</code> and open <code>http://127.0.0.1:8081</code>.</p>
      <h3>The model file will not load</h3>
      <p>Check that the download finished and the filename matches the start command. DeepSeek needs all six Q2_K shards in the same folder. Use the current <Reference href={sources.runtime}>llama.cpp server image</Reference> and check the model card for compatibility notes.</p>
      <h3>Replies take too long</h3>
      <p>Start with short prompts and one conversation. CPU speed and memory bandwidth matter. A model that fits in RAM can still be too slow for your workflow.</p>
      <p>To check resource use or restart the container:</p>
      <GuideCommand command={`${usageCommand}\n${restartCommand}`} label="Model maintenance commands" />
    </section>

    <section id="questions">
      <h2>A few common questions</h2>
      <h3>Can I host Venice this way?</h3>
      <p>Venice is a hosted service. These steps run downloadable community models independently. An app that calls the Venice API is a different setup.</p>
      <h3>Can I use the same model on Hostinger and Vultr?</h3>
      <p>Yes, when the server has enough memory, disk and a compatible CPU runtime. The provider setup differs. The Ubuntu installation commands are the same. Check that the provider actually offers the resources for your selected model.</p>
      <h3>Is my model open to everyone?</h3>
      <p>This setup binds the port to localhost and uses SSH for access. A public app needs authentication, HTTPS and usage limits before you share it with other people.</p>
      <h3>Does self-hosting make the model accurate?</h3>
      <p>No. Check its facts and review its output before publishing. A model can refuse less and still give a poor answer.</p>
    </section>
    <section className={styles.endNote}>
      <h2>Get help with your setup</h2>
      <p>Bring your model choice, VPS plan and the step you reached. <Link href="/book/discovery-call">Book a setup call</Link> or <Link href="/contact">send me a question</Link>.</p>
    </section>
    <BlogNewsletterPopup postSlug="host-uncensored-ai-on-vps" delayMs={5000} timerOnly context="guide" />
  </article>;
}
