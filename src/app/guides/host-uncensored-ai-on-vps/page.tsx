import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, Check, ChevronRight, Cpu, HardDrive, MemoryStick, Server, Terminal } from "lucide-react";
import GuideCommand from "@/components/guides/GuideCommand";
import { sharePageMetadata } from "@/lib/ogImage";
import { SITE_URL } from "@/lib/liveSiteUrl";
import { serializeJsonLd } from "@/lib/jsonLd";
import {
  apiCommand, chapters, checkServerCommand, connectCommand, downloadModelCommand,
  healthCommand, hosting, installDockerCommand, logsCommand, restartCommand,
  sources, startModelCommand, tunnelCommand, usageCommand,
} from "./commands";
import styles from "./guide.module.css";

const path = "/guides/host-uncensored-ai-on-vps";
const title = "How to host uncensored AI on a VPS";
const description = "Run a downloadable AI model on your own VPS. Follow the Ubuntu, Docker and Gemma setup, open a private browser chat, and troubleshoot common problems.";

export async function generateMetadata(): Promise<Metadata> {
  return sharePageMetadata(path, title, description);
}

function SourceLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}<span className={styles.srOnly}> (opens in a new tab)</span></a>;
}

function StepTitle({ number, children }: { number: number; children: React.ReactNode }) {
  return <div className={styles.stepTitle}><span aria-hidden="true">{String(number).padStart(2, "0")}</span><h2>{children}</h2></div>;
}

function Outcome({ children }: { children: React.ReactNode }) {
  return <div className={styles.outcome}><Check size={17} aria-hidden="true" /><p>{children}</p></div>;
}

function HostingLinks() {
  return (
    <div className={styles.hostingLinks}>
      <a href={hosting.hostinger} target="_blank" rel="sponsored nofollow noopener noreferrer">Hostinger VPS<ArrowRight size={17} aria-hidden="true" /></a>
      <a href={hosting.vultr} target="_blank" rel="sponsored nofollow noopener noreferrer">Vultr VPS<ArrowRight size={17} aria-hidden="true" /></a>
    </div>
  );
}

export default function UncensoredAiVpsGuide() {
  return (
    <main className={styles.guide}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd({
        "@context": "https://schema.org", "@type": "TechArticle", headline: title,
        description, url: `${SITE_URL}${path}`, inLanguage: "en", dateModified: "2026-12-17",
      }) }} />

      <header className={styles.hero}>
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}><Link href="/">Home</Link><ChevronRight size={14} aria-hidden="true" /><span>VPS setup guide</span></nav>
        <div className={styles.heroGrid}>
          <div>
            <h1>Host uncensored AI<br /><span>on your own VPS.</span></h1>
            <p className={styles.intro}>Choose a server, download a model, and open your own chat. This guide walks through a complete CPU setup with Ubuntu, Docker and Gemma.</p>
            <div className={styles.heroActions}><a href="#choose-a-vps" className={styles.primary}>Start the setup<ArrowDown size={17} aria-hidden="true" /></a><a href="#before-you-start">Check what you need<ArrowRight size={16} aria-hidden="true" /></a></div>
            <p className={styles.updated}>Six steps · One model · Your own server<span>Updated 17 December 2026</span></p>
          </div>
          <div className={styles.setupPanel} aria-label="What this walkthrough sets up">
            <div className={styles.setupPanelHeading}><Server size={20} aria-hidden="true" /><span>Your setup</span><span className={styles.privateBadge}>Private access</span></div>
            <div className={styles.setupLine}><span>Server</span><strong>Ubuntu 24.04 VPS</strong></div>
            <div className={styles.setupLine}><span>Model</span><strong>Gemma 4 12B · Q4_K_M</strong></div>
            <div className={styles.setupLine}><span>Runtime</span><strong>llama.cpp in Docker</strong></div>
            <div className={styles.connectionPath}><span>Your browser</span><span aria-hidden="true">→</span><span>SSH connection</span><span aria-hidden="true">→</span><strong>Your VPS</strong></div>
            <p>The model runs on the VPS. You reach its chat interface through an SSH connection from your computer.</p>
          </div>
        </div>
      </header>

      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <nav aria-label="Guide contents"><p>In this guide</p>{chapters.map(chapter => <a key={chapter.id} href={`#${chapter.id}`}>{chapter.label}</a>)}</nav>
          <Link className={styles.sidebarHelp} href="/book/discovery-call">Get setup help<ArrowRight size={15} aria-hidden="true" /></Link>
        </aside>

        <article className={styles.article}>
          <section id="before-you-start" className={styles.section}>
            <h2>A quick look before you start</h2>
            <p>An uncensored model is a model modified or trained to refuse fewer requests. It can still refuse, make mistakes or miss instructions. Choose a specific downloadable model and check its license before using it for work.</p>
            <p>I started looking into these models after Claude refused a video-script request and Gemini did not produce it either. Here, the focus is the next practical step: running a model on a server you control.</p>
            <div className={styles.requirements}>
              <div><MemoryStick size={20} aria-hidden="true" /><strong>32 GB RAM</strong><span>A comfortable starting budget for this worked example, with room for the runtime.</span></div>
              <div><Cpu size={20} aria-hidden="true" /><strong>8 vCPU</strong><span>Choose an x86-64 server. CPU speed and memory bandwidth affect replies.</span></div>
              <div><HardDrive size={20} aria-hidden="true" /><strong>80 GB free disk</strong><span>Room for Ubuntu, Docker, the model download and working space.</span></div>
            </div>
            <p className={styles.note}>These are practical planning targets, not measured minimum requirements. The example uses one chat at a time and a 4,096-token context. Long prompts take more work, so allow time for replies.</p>
            <p>You also need a fresh Ubuntu 24.04 LTS VPS, SSH access, and a terminal on your computer. Use Windows Terminal, Terminal on macOS, or your usual Linux terminal.</p>
          </section>

          <section id="choose-a-vps" className={styles.section}>
            <StepTitle number={1}>Choose a VPS with enough memory</StepTitle>
            <p>Choose the server by its resources. The model file used below is about 8.5 GB, and the running server needs extra memory. An 8 GB VPS cannot hold this model comfortably.</p>
            <p>For this walkthrough, start with 32 GB RAM and 8 vCPU. Select Ubuntu 24.04 LTS and a region near you. Keep the server IP address and the SSH username your provider gives you.</p>
            <div className={styles.hostingBox}>
              <h3>Host your model on a VPS.</h3>
              <p>Choose the resources above, then review the billing period, total and renewal price before checkout.</p>
              <HostingLinks />
              <small>Referral links. I may earn a commission if you sign up, at no extra cost to you. The Hostinger link opens a 32 GB plan; verify the current resources before buying.</small>
            </div>
            <Outcome>You have a running Ubuntu VPS, its IP address and working SSH credentials.</Outcome>
          </section>

          <section id="connect" className={styles.section}>
            <StepTitle number={2}>Connect to your server</StepTitle>
            <p>Open a terminal on your computer. Replace <code>YOUR_USER</code> and <code>YOUR_SERVER_IP</code> with the values from your provider. Keep your password or private key out of shared screenshots.</p>
            <GuideCommand command={connectCommand} label="SSH connection command" location="On your computer" />
            <p>Once you are connected, check the server architecture, memory and free disk space:</p>
            <GuideCommand command={checkServerCommand} label="Server resource checks" />
            <p>For this walkthrough, <code>uname -m</code> should show <code>x86_64</code>. Check that the memory and disk match the plan you selected.</p>
            <Outcome>Your terminal is connected to the VPS and you have checked its resources.</Outcome>
          </section>

          <section id="install-docker" className={styles.section}>
            <StepTitle number={3}>Install Docker</StepTitle>
            <p>Docker runs the model server in a container. On a fresh Ubuntu 24.04 VPS, add Docker&apos;s official package repository, install the engine, then run its test container.</p>
            <GuideCommand command={installDockerCommand} label="Docker installation commands" />
            <p>The final command should print Docker&apos;s hello-world confirmation. If Docker is already installed and working, skip the installation and run <code>sudo docker run --rm hello-world</code>.</p>
            <p className={styles.source}>Reference: <SourceLink href={sources.docker}>Docker&apos;s Ubuntu installation guide</SourceLink>.</p>
            <Outcome>Docker can download and run a container on your VPS.</Outcome>
          </section>

          <section id="download-model" className={styles.section}>
            <StepTitle number={4}>Download the model file</StepTitle>
            <p>This example uses <strong>Gemma 4 12B Heretic in Q4_K_M GGUF format</strong>. GGUF is the model-file format our runtime reads. Q4_K_M is a compressed version that uses less memory than the full-precision weights.</p>
            <p>Open the <SourceLink href={sources.model}>community model card</SourceLink> to check the publisher, license and description. The <SourceLink href={sources.modelFiles}>file list</SourceLink> shows the available downloads.</p>
            <GuideCommand command={downloadModelCommand} label="Gemma model download" />
            <p>Leave the terminal open while the download finishes. The command saves the file in <code>~/ai-models</code>. Running it again can resume an interrupted download.</p>
            <p className={styles.note}>The filename matters. These instructions use the Q4_K_M GGUF file from the linked repository, not a Safetensors checkpoint or another Gemma variant.</p>
            <Outcome>The complete model file is saved on your VPS.</Outcome>
          </section>

          <section id="start-model" className={styles.section}>
            <StepTitle number={5}>Start your model server</StepTitle>
            <p>Run the standard llama.cpp server image with the downloaded file. The model stays in your server&apos;s model folder, and Docker restarts the container after a reboot.</p>
            <GuideCommand command={startModelCommand} label="Start the model server" />
            <p>This uses a 4,096-token context and one request at a time. The model name exposed to connected applications is <code>gemma-vps</code>. The server&apos;s port is bound to <code>127.0.0.1</code>, so you will reach it through SSH in the next step.</p>
            <p>Check the startup log and health endpoint:</p>
            <GuideCommand command={logsCommand} label="Model startup logs" />
            <GuideCommand command={healthCommand} label="Model health check" />
            <p>While the model loads, the health check can return a 503 response. Once it is ready, the expected response is <code>{'{"status":"ok"}'}</code>. If the container exits, read the log before moving on.</p>
            <p className={styles.source}>References: <SourceLink href={sources.runtime}>llama.cpp container images</SourceLink> and <SourceLink href={sources.server}>server options and health checks</SourceLink>.</p>
            <Outcome>The health endpoint reports that your model is ready.</Outcome>
          </section>

          <section id="open-chat" className={styles.section}>
            <StepTitle number={6}>Open the chat on your computer</StepTitle>
            <p>Open a second terminal on your computer. Use the same SSH username and server IP, and keep this connection running:</p>
            <GuideCommand command={tunnelCommand} label="Private browser connection" location="On your computer, in a second terminal" />
            <p>The terminal can appear blank while it holds the connection open. Open <code>http://127.0.0.1:8080</code> in your browser. The model server&apos;s built-in chat interface should load.</p>
            <p>Start with a short prompt, such as explaining a topic in three sentences. Check that the reply follows your request. The first reply and long prompts may take longer on a VPS.</p>
            <Outcome>You can chat in your browser while the model runs on your VPS.</Outcome>
            <details className={styles.details}>
              <summary>Connect an application through the API</summary>
              <p>llama.cpp also offers an OpenAI-compatible API. An application on the VPS can use <code>http://127.0.0.1:8080/v1</code>. On your own computer, that address works while the SSH connection above is open.</p>
              <GuideCommand command={apiCommand} label="API test request" />
              <p>Use a server-side application for API calls. This walkthrough keeps the endpoint private; it does not set up a public customer-facing service.</p>
            </details>
          </section>

          <section id="keep-it-running" className={styles.section}>
            <h2>Keep the setup working</h2>
            <p>Check the container&apos;s resource use when you try longer prompts. Watch available RAM and allow disk space for logs and future model files.</p>
            <GuideCommand command={usageCommand} label="Container resource usage" />
            <p>If you need to restart the model server:</p>
            <GuideCommand command={restartCommand} label="Restart the model server" />
            <p>Keep the model folder backed up, apply Ubuntu and Docker updates, and record the model filename and container image version that work for you. Closing the SSH browser connection ends your access from that computer; the model container keeps running on the VPS.</p>
          </section>

          <section id="other-models" className={styles.section}>
            <h2>Use Qwen or a larger Gemma model</h2>
            <p>Follow the same pattern for a compatible GGUF model: check the model card, download one file, and change the <code>-m</code> path in the start command. Give each container a different name and host port if you keep more than one.</p>
            <div className={styles.tableWrap}><table><caption>Planning another model on a VPS</caption><thead><tr><th>Model option</th><th>What to check</th></tr></thead><tbody>
              <tr><td><SourceLink href={sources.model}>Gemma 4 12B Heretic</SourceLink></td><td>The worked example. Start with the Q4_K_M file and the resources listed above.</td></tr>
              <tr><td><SourceLink href={sources.qwen}>Qwen3.8 27B Abliterated</SourceLink></td><td>Choose a compatible GGUF. Its 4-bit file is larger, so increase your RAM budget and check context-memory use.</td></tr>
              <tr><td><SourceLink href={sources.gemma31}>Gemma 4 31B Heretic</SourceLink></td><td>Allow more RAM for the larger weights and context. Start with a short context and one request at a time.</td></tr>
            </tbody></table></div>
            <p>A file&apos;s download size is not its total running-memory requirement. Test the exact model, context and workload before relying on it for daily work.</p>
          </section>

          <section id="troubleshooting" className={styles.section}>
            <h2>If something does not work</h2>
            <div className={styles.faq}>
              <details><summary>The container exits or says it was killed</summary><p>Read <code>sudo docker logs ai-model</code>. Check available RAM with <code>free -h</code>. An out-of-memory exit often needs a smaller model, a shorter context or more RAM. Restarting the same oversized setup will not fix the cause.</p></details>
              <details><summary>The browser cannot connect</summary><p>Check the health endpoint on the VPS first. Then confirm the second SSH connection is still open and that you used the same IP and username. If port 8080 is busy on your computer, use <code>ssh -N -L 8081:127.0.0.1:8080 YOUR_USER@YOUR_SERVER_IP</code>, then open <code>http://127.0.0.1:8081</code>.</p></details>
              <details><summary>The download stopped</summary><p>Check disk space with <code>df -h</code>. Run the same download command again to resume. If the publisher moved or renamed the file, use the linked file list to find the current download.</p></details>
              <details><summary>The model file cannot be opened</summary><p>Confirm the download finished and the name in <code>-m</code> matches the file saved inside <code>~/ai-models</code>. The container sees that folder as <code>/models</code>.</p></details>
              <details><summary>Replies take too long</summary><p>Try a shorter prompt and keep one conversation active. Check the CPU and memory readings. CPU replies depend heavily on your processor, memory bandwidth, model and prompt length. A larger model can be slower even when it fits in RAM.</p></details>
              <details><summary>Docker says the container name is already in use</summary><p>The container already exists. Check it with <code>sudo docker ps -a --filter name=ai-model</code>. Use <code>sudo docker start ai-model</code> if it is stopped, or inspect its logs if it is already running.</p></details>
            </div>
          </section>

          <section id="questions" className={styles.section}>
            <h2>Common questions</h2>
            <div className={styles.faq}>
              <details><summary>Am I hosting the model, or just connecting to an API?</summary><p>You download the model weights to your VPS and run inference there. This worked example does not send prompts to a remote model API.</p></details>
              <details><summary>Can I self-host Venice using these steps?</summary><p>Venice is a hosted service. This walkthrough runs a downloadable community model independently. Running your own app that calls Venice&apos;s API is a different setup.</p></details>
              <details><summary>Will any open model work on a VPS?</summary><p>No. The exact model must fit the server&apos;s memory and work with the runtime. Start with a compatible, quantized file and check its model card. A downloadable model can still be too large for the VPS you choose.</p></details>
              <details><summary>Does uncensored mean every answer will be correct?</summary><p>No. A model that refuses fewer requests can still be wrong. Check facts, links and instructions before using its output.</p></details>
              <details><summary>Can I open the model port to everyone?</summary><p>This guide uses private access through SSH. A public application needs its own authentication, HTTPS, access rules and usage limits. Keep this setup private while you evaluate it.</p></details>
            </div>
          </section>

          <section className={styles.help} aria-labelledby="setup-help">
            <Terminal size={25} aria-hidden="true" />
            <h2 id="setup-help">Work through your setup with me.</h2>
            <p>Bring your model choice, server resources and the step you are on. We can work through the setup and decide what fits your workflow.</p>
            <Link href="/book/discovery-call" className={styles.primary}>Book a setup call<ArrowRight size={17} aria-hidden="true" /></Link>
            <Link href="/contact" className={styles.helpContact}>Send a question instead<ArrowRight size={15} aria-hidden="true" /></Link>
          </section>

          <footer className={styles.guideFooter}><p>References checked 17 December 2026. The commands follow the linked project documentation. Server performance varies; no response-speed benchmark is claimed.</p><a href="#before-you-start">Back to the guide<ArrowRight size={14} aria-hidden="true" /></a></footer>
        </article>
      </div>
    </main>
  );
}
