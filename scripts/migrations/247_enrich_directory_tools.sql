-- Enrich all directory tools with varied personal ratings, concise short descriptions,
-- structured pointers, Who It's For & Limitations, Quick Details, and initial Featured Picks.

UPDATE directory_tools SET
  description = 'AIMonitor.pro is a GEO analytics platform that helps businesses monitor and improve their brand visibility across leading AI models, including ChatGPT, Gemini, Claude, Perplexity, and DeepSeek. The platform tracks brand mentions, rankings, sentiment, Share of Voice, query coverage, and sources influencing AI-generated answers.',
  rating = 4.2,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Track brand mentions across ChatGPT, Gemini, Claude, Perplexity, and DeepSeek', 'Monitor AI answer rankings, sentiment, and Share of Voice', 'Identify citation sources influencing LLM recommendations', 'Measure prompt and query coverage over time']::text[],
  who_its_for = ARRAY['SEO and GEO teams tracking visibility in AI search answers', 'SaaS brands monitoring how AI assistants recommend competitors', 'Agencies reporting AI visibility metrics for clients']::text[],
  limitations = ARRAY['Paid subscription required with no permanent free tier', 'AI model outputs vary by prompt phrasing and region', 'Focused on AI search monitoring rather than classic Google rank tracking']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Paid"},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"SEO Tools"},{"label":"Website","value":"aimonitor.pro"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'aimonitor-pro';

UPDATE directory_tools SET
  description = 'Activepieces is an automation tool that connects your apps and runs the boring stuff for you. You build a flow, pick a trigger like a new form entry, and tell it what should happen next. It''s open source, so you can use their cloud or run it on your own server.',
  rating = 4.8,
  featured = true,
  pricing_summary = 'Free tier · Open-source',
  highlights = ARRAY['Build automations with a drag and drop editor, or describe what you want in plain words', 'Connect to 700+ apps like Gmail, Slack, Google Sheets, and HubSpot', 'Set up AI agents that handle one job from start to end, like sorting support emails', 'Self-host it if you want full control over your data', 'Add team features like single sign-on and audit logs on bigger plans']::text[],
  who_its_for = ARRAY['It''s a good fit if Zapier feels too pricey, or if you like the idea of owning your automation setup', 'Non technical folks can use the visual builder, and developers can write their own pieces in TypeScript']::text[],
  limitations = ARRAY['Self-hosting requires Docker or server setup', 'Cloud free tier caps monthly task runs', 'Smaller app catalog than Zapier for niche legacy software', 'Paid plans needed for SSO and advanced team controls']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan to get started, and paid plans add more runs and team features. Since it''s open source, you can also host the community edition yourself for free."},{"label":"Deployment","value":"Available (Docker, self-hosted, or Cloud)"},{"label":"Category","value":"Automation Tools · No-code automation"},{"label":"Alternatives","value":"If you want something similar, look at n8n (also open source), Make for visual flows, or Zapier if you want the biggest app library."},{"label":"Website","value":"activepieces.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'activepieces';

UPDATE directory_tools SET
  description = 'Adobe Firefly is Adobe''s AI tool for making images, video, and audio from a text prompt. You type what you want, pick a style, and it gives you a few options to work with. It also lives inside Photoshop, Premiere, and Adobe Express, so you can use it right where you already edit.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Turn a text prompt into images, short video clips, sound effects, or vector graphics', 'Use Generative Fill to add or remove things in a photo', 'Pick between Adobe''s own models and partner models for different looks', 'Work on the go with the mobile app', 'Send your results straight into other Adobe apps']::text[],
  who_its_for = ARRAY['Firefly makes the most sense for designers and marketers who already use Adobe tools', 'Adobe says its own models are trained on content it has the rights to, which matters if you make work for clients']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Text rendering and fine details may need multiple generations', 'Commercial rights and privacy mode depend on plan tier']::text[],
  quick_details = '[{"label":"Pricing Model","value":"You can try it on a free plan with a small number of generative credits each month. Paid Firefly plans and Creative Cloud plans give you more credits, and you can buy extra credits if you run out."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Image Tools · Image generator"},{"label":"Alternatives","value":"Other good picks are Midjourney for artistic images, Ideogram for images with text, and Leonardo.Ai for more creative control."},{"label":"Website","value":"adobe.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'adobe-firefly';

UPDATE directory_tools SET
  description = 'Ahrefs is one of the best known SEO tools out there. It shows you who links to a website, which keywords bring in traffic, and how your site compares to your competitors. These days it also tracks how brands show up in AI answers, not just in Google.',
  rating = 4.8,
  featured = true,
  pricing_summary = 'Paid',
  highlights = ARRAY['Check any site''s backlinks and top pages with Site Explorer', 'Find keyword ideas with search volume and difficulty in Keywords Explorer', 'Run a site audit to find broken links, slow pages, and other SEO problems', 'Track your rankings over time and see where competitors beat you', 'See how often your brand gets mentioned in AI search tools']::text[],
  who_its_for = ARRAY['Ahrefs is great for SEO folks, content marketers, and agencies who need solid data every day', 'If you only check your site now and then, the free Ahrefs Webmaster Tools might be enough for you']::text[],
  limitations = ARRAY['Higher starting price than entry-level SEO tools', 'Strict credit limits on lower tiers for heavy crawling', 'Free Webmaster Tools only covers your own verified sites']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Ahrefs is a paid tool with monthly plans that go up based on how many users and projects you need. There''s a limited free version for site owners, so you can check your own site before paying."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"SEO Tools · All-in-one SEO"},{"label":"Alternatives","value":"Semrush is the closest match. Ubersuggest is a cheaper option, and Google Search Console is free for your own site."},{"label":"Website","value":"ahrefs.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'ahrefs';

UPDATE directory_tools SET
  description = 'AutoGPT started as one of the most famous open source AI agent projects on GitHub. Now it''s also a hosted product where you get a small team of AI helpers, each with a job, like writing SEO content, researching sales leads, or handling admin tasks. You give them a brief in plain English and they get to work.',
  rating = 4.3,
  featured = false,
  pricing_summary = 'Free tier · Open-source',
  highlights = ARRAY['Hand off tasks to AI specialists like a content writer or an executive assistant', 'Write your request in normal language, no prompts or code needed', 'Run tasks on a schedule, like a weekly report', 'Use the open source version to build and run your own agents']::text[],
  who_its_for = ARRAY['It suits solo founders and small teams who want to pass off repeat work without hiring', 'Developers who like to tinker can still use the open source project and build agents from scratch']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Autonomous agents still need guardrails and human review', 'Token and API costs can grow on long multi-step runs']::text[],
  quick_details = '[{"label":"Pricing Model","value":"The hosted version has a 7 day free trial, then a monthly subscription (about $50 a month as of October 2026). The open source code on GitHub is free to use."},{"label":"Deployment","value":"Open-source / Self-hosted or Cloud"},{"label":"Category","value":"AI Agents · Agent platform"},{"label":"Alternatives","value":"You could also try Lindy for business tasks, Relevance AI for no code agents, or CrewAI and LangGraph if you want to build agents yourself."},{"label":"Website","value":"agpt.co"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'autogpt';

UPDATE directory_tools SET
  description = 'Bland is a voice AI platform for making and taking phone calls with AI agents. Businesses use it to answer calls, book appointments, qualify leads, and move people off old phone menus. It''s built for bigger companies that handle a lot of calls and care a lot about data security.',
  rating = 4.3,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Build phone agents that talk like a person and take actions during the call', 'Handle inbound and outbound calls at large volume', 'Connect the agent to your own systems and transfer calls to a human when needed', 'See the full call log and why the agent did what it did', 'Run calls in 40+ languages']::text[],
  who_its_for = ARRAY['Bland is aimed at larger teams in areas like healthcare, insurance, and finance', 'Bland says it runs its own speech and language models in house, which helps teams with strict privacy rules']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Requires telephony/SIP configuration for live phone numbers', 'Latency and voice quality depend on network and LLM speed']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Bland is a paid product. Pricing depends on how many minutes you use and which plan you''re on, so check their pricing page or talk to their sales team for a quote."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Voice Agents · AI phone calls"},{"label":"Alternatives","value":"Other voice AI platforms to compare are Retell AI, Vapi, Synthflow, and ElevenLabs Agents."},{"label":"Website","value":"bland.ai"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'bland-ai';

UPDATE directory_tools SET
  description = 'Bolt.new lets you build a working web app just by chatting with it. You describe what you want, and it writes the code, runs it in your browser, and shows you a live preview. When you''re happy, you can deploy it without setting anything up on your computer.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Turn a plain text idea into a full stack web app', 'See your app running right away in the browser', 'Keep asking for changes in chat until it looks right', 'Start from templates for things like landing pages and dashboards', 'Deploy your app and share a live link']::text[],
  who_its_for = ARRAY['It''s great for founders, marketers, and product folks who want a quick prototype or simple tool without hiring a developer', 'Developers also use it to skip the setup and get to a first version faster']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'AI-generated code still requires testing and security review', 'Heavy usage can hit fast-request or token quotas']::text[],
  quick_details = '[{"label":"Pricing Model","value":"You can start for free with a limited number of AI tokens. Paid plans give you more tokens each month, which you''ll want if you build often."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Coding Tools · App builder"},{"label":"Alternatives","value":"Lovable and Replit do very similar things. If you''re a developer, Cursor or Claude Code give you more control."},{"label":"Website","value":"bolt.new"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'bolt-new';

UPDATE directory_tools SET
  description = 'Brevo (it used to be called Sendinblue) is an all in one marketing tool for email, SMS, and WhatsApp. You can send newsletters, set up automated emails, and keep your contacts in a simple CRM. It''s popular with small businesses because the free plan is pretty generous.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Send email campaigns and newsletters with a drag and drop editor', 'Set up automations, like a welcome series or an abandoned cart email', 'Send transactional emails such as receipts and password resets', 'Reach people on SMS, WhatsApp, and push notifications too', 'Track deals with a basic sales pipeline', 'Connect with tools like Shopify and WordPress']::text[],
  who_its_for = ARRAY['Brevo works well for small businesses, creators, and online stores that want email and messaging in one place without a big monthly bill', 'Developers like it for sending app emails through its API']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'List growth increases monthly tier pricing', 'Deliverability depends on proper SPF, DKIM, and DMARC setup']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan with a daily sending limit. Paid plans are based on how many emails you send each month, not how many contacts you have, which can save money if your list is big."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Email Marketing · Email platform"},{"label":"Alternatives","value":"Compare it with MailerLite for simple email, Mailchimp for an all in one option, or Kit if you''re a creator."},{"label":"Website","value":"brevo.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'brevo';

UPDATE directory_tools SET
  description = 'Buffer is a simple tool for planning and scheduling social media posts. You write your posts once, pick the channels, and Buffer publishes them at the times you set. It''s known for being easy to use, even if you''ve never used a scheduler before.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Schedule posts to Instagram, LinkedIn, X, Facebook, TikTok, Threads, Bluesky, and more', 'Plan your content on a calendar and save ideas for later', 'Reply to comments from one place', 'See simple analytics on what''s working', 'Use the built in AI assistant to rewrite or shorten posts']::text[],
  who_its_for = ARRAY['Buffer is a great pick for creators, small businesses, and nonprofits who want to post regularly without logging into every app', 'Small teams can also share access and approve posts']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Platform API limits affect some analytics and auto-posting', 'Multiple brand workspaces cost extra on higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan for a few channels. Paid plans are priced per channel, so you only pay for the accounts you actually use."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Social Media Tools · Scheduling"},{"label":"Alternatives","value":"Other schedulers worth a look are Metricool, Later, and Hootsuite for bigger teams."},{"label":"Website","value":"buffer.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'buffer';

UPDATE directory_tools SET
  description = 'Calendly is a scheduling tool that ends the back and forth of booking meetings. You share your booking link, people pick a time that works, and it lands on your calendar. It checks your availability so you never get double booked.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Share a booking page that shows only your free times', 'Connect Google, Outlook, or iCloud calendars', 'Send automatic reminders and follow ups', 'Collect payments for paid calls with Stripe or PayPal', 'Route meetings to the right person on your team', 'Get AI meeting notes and recaps on some plans']::text[],
  who_its_for = ARRAY['Calendly is handy for coaches, consultants, sales teams, and anyone who books a lot of calls', 'It''s simple enough for one person and has team features for bigger groups']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Per-seat or usage upgrades add cost as teams scale', 'Switching away later requires exporting workflows or data']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan with one event type. Paid plans add more event types, reminders, payments, and team features."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Paid Tools · Scheduling"},{"label":"Alternatives","value":"Popular alternatives include Cal.com (open source), Google Calendar booking pages, and the calendars built into GoHighLevel and HubSpot."},{"label":"Website","value":"calendly.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'calendly';

UPDATE directory_tools SET
  description = 'Canva Pro is the paid version of Canva, the online design tool that lets anyone make good looking graphics. With Pro you get the full library of templates, photos, and elements, plus handy extras like the background remover and brand kits.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Use 100+ million premium photos, videos, graphics, and templates', 'Remove backgrounds from images in one click', 'Save your brand colors, fonts, and logos in a brand kit', 'Resize one design for every social platform with Magic Resize', 'Use AI tools to write copy, edit photos, and make designs faster', 'Schedule social posts right from Canva']::text[],
  who_its_for = ARRAY['Canva Pro is great for small business owners, social media managers, and creators who make lots of graphics but aren''t designers', 'If you post every week, the time it saves adds up fast']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Per-seat or usage upgrades add cost as teams scale', 'Switching away later requires exporting workflows or data']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Canva has a free plan, and Pro is a paid upgrade billed monthly or yearly. There''s usually a free trial so you can test the Pro features first."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Paid Tools · Design"},{"label":"Alternatives","value":"For more advanced design, try Figma. Photopea is a free Photoshop style editor, and Adobe Express is Adobe''s take on Canva."},{"label":"Website","value":"canva.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'canva-pro';

UPDATE directory_tools SET
  description = 'Carrd is a dead simple way to make a one page website. You pick a template, swap in your text and images, and publish. Sites look good on phones out of the box, and you can be live in under an hour.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Build a personal profile, landing page, or link in bio page', 'Start from a template or a blank page', 'Add forms, buttons, and embeds on Pro', 'Connect your own domain on Pro', 'Add Google Analytics and remove the Carrd branding on Pro']::text[],
  who_its_for = ARRAY['Carrd is perfect for creators, freelancers, and side projects that just need one clean page', 'It''s not meant for big multi page sites or online stores']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Custom domains and CMS items require paid hosting plans', 'Exporting full dynamic sites away from the platform is limited']::text[],
  quick_details = '[{"label":"Pricing Model","value":"You can build up to three sites for free. Pro plans are paid yearly and are very cheap, starting at about $19 a year, with a 7 day free trial."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Website Builders · One page sites"},{"label":"Alternatives","value":"If you need more than one page, look at Framer, Webflow, or WordPress."},{"label":"Website","value":"carrd.co"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'carrd';

UPDATE directory_tools SET
  description = 'ChatGPT is OpenAI''s AI assistant, and probably the most used AI tool in the world. You chat with it like you would with a person, and it can write, explain, brainstorm, and help you work through problems. It can also read files, look at images, search the web, and make pictures.',
  rating = 4.9,
  featured = true,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Draft emails, blog posts, captions, and ad copy', 'Upload a PDF or spreadsheet and ask questions about it', 'Search the web and get answers with sources', 'Run deep research for longer reports', 'Create and edit images from a prompt', 'Talk to it out loud in voice mode on your phone']::text[],
  who_its_for = ARRAY['Pretty much anyone', 'Marketers use it for first drafts and ideas, students use it to learn, and teams use it to speed up everyday work', 'Just double check facts, because it can still get things wrong']::text[],
  limitations = ARRAY['Free tier limits access to flagship reasoning and image quotas', 'Can produce confident errors without source verification', 'Team and Enterprise features require per-seat paid plans']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free version with limits. Paid plans give you better models, higher limits, and extra features, and there are team and enterprise plans for businesses."},{"label":"Deployment","value":"Web, iOS, Android, macOS, Windows, API"},{"label":"Category","value":"AI Assistants · Chat assistant"},{"label":"Alternatives","value":"The main alternatives are Claude, Google Gemini, and Perplexity for research with sources."},{"label":"Website","value":"chatgpt.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'chatgpt';

UPDATE directory_tools SET
  description = 'Claude is the AI assistant made by Anthropic. It''s really good at writing, reading long documents, and working through tricky problems step by step. A lot of people like how natural its writing sounds compared to other assistants.',
  rating = 4.9,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Write and edit blog posts, emails, and reports', 'Upload long PDFs, contracts, or research and get clear summaries', 'Analyze data and make charts', 'Build small apps and documents with Artifacts', 'Organize your work into projects with your own files and instructions', 'Use it on web, desktop, and mobile']::text[],
  who_its_for = ARRAY['Claude is a good choice for writers, marketers, researchers, and anyone who works with a lot of text', 'Developers also use it a lot for coding help']::text[],
  limitations = ARRAY['Usage caps apply during peak hours on free and Pro plans', 'No native image or video generation built in', 'API usage is billed separately from consumer chat plans']::text[],
  quick_details = '[{"label":"Pricing Model","value":"You can use Claude for free with daily limits. The Pro and Max plans give you much more usage and access to the newest models, and there are Team and Enterprise plans too."},{"label":"Deployment","value":"Web, iOS, Android, Desktop, API"},{"label":"Category","value":"AI Assistants · Chat assistant"},{"label":"Alternatives","value":"You can compare it with ChatGPT, Google Gemini, and Perplexity."},{"label":"Website","value":"claude.ai"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'claude';

UPDATE directory_tools SET
  description = 'Claude Code is Anthropic''s AI coding agent. Instead of just suggesting a line of code, it reads your whole project, makes changes across many files, runs commands, and fixes bugs while you watch. It works in your terminal, in IDEs like VS Code, in a desktop app, and on the web.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Ask it to build a feature, and it plans and writes the code across files', 'Find and fix bugs, then run your tests to check the fix', 'Explain how an unfamiliar codebase works', 'Handle git tasks like commits and pull requests', 'Connect it to tools like GitHub, Slack, and databases']::text[],
  who_its_for = ARRAY['It''s made for developers, but plenty of non developers use it to build their own sites and tools too', 'If you''re comfortable telling it what you want in plain words, you can get a lot done']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'AI-generated code still requires testing and security review', 'Heavy usage can hit fast-request or token quotas']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Claude Code comes with Claude''s paid plans (Pro and Max), and teams can use it through Team or Enterprise plans or pay per use through the API."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Coding Tools · Coding agent"},{"label":"Alternatives","value":"Similar tools include Cursor, GitHub Copilot, and app builders like Replit and Lovable."},{"label":"Website","value":"anthropic.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'claude-code';

UPDATE directory_tools SET
  description = 'Copy.ai started as an AI copywriting tool and has grown into a platform for sales and marketing workflows. Besides writing content, it can run repeatable tasks like researching prospects, writing outreach emails, and turning one piece of content into many.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Write blog posts, ads, emails, and social posts with AI', 'Build workflows that run the same task again and again', 'Research accounts and draft personal outreach for sales teams', 'Repurpose a webinar or blog post into lots of smaller pieces', 'Keep your brand voice consistent across everything']::text[],
  who_its_for = ARRAY['Copy.ai is aimed at marketing and sales teams that want to scale content and outreach', 'Solo users can still use it for everyday writing']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Long-form copy benefits from human editing for brand voice', 'Per-seat pricing adds up for larger content teams']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan to try the chat and basic writing tools. Paid plans add workflows, more words, and team features."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Writing Tools · Marketing copy"},{"label":"Alternatives","value":"Other AI writing tools to compare are Jasper, plus general assistants like ChatGPT and Claude."},{"label":"Website","value":"copy.ai"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'copy-ai';

UPDATE directory_tools SET
  description = 'CrewAI is a framework and platform for building teams of AI agents that work together. Each agent gets a role, a goal, and tools, and they pass work between each other to finish bigger tasks. It started as an open source Python library and now has an enterprise platform too.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Build multi agent setups in Python with the open source framework', 'Use a no code visual editor to create agents on the platform', 'Give agents tools like web search, APIs, and your own data', 'Watch every step agents take with logs and tracing', 'Deploy agents and keep control over what they''re allowed to do']::text[],
  who_its_for = ARRAY['Developers use the open source framework to build custom agent systems', 'Bigger companies use the platform so business and tech teams can build agents together with proper controls']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Autonomous agents still need guardrails and human review', 'Token and API costs can grow on long multi-step runs']::text[],
  quick_details = '[{"label":"Pricing Model","value":"The open source framework is free. The hosted platform has a free tier to try it, with paid and enterprise plans for production use."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Agents · Multi-agent framework"},{"label":"Alternatives","value":"Other agent frameworks include LangGraph and AutoGPT. For no code agents, look at Relevance AI or Lindy."},{"label":"Website","value":"crewai.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'crewai';

UPDATE directory_tools SET
  description = 'Cursor is a code editor with AI built into every part of it. It looks and feels like VS Code, but you can chat with your codebase, ask it to make changes, and let its agent handle whole tasks. It understands your full project, not just the file you have open.',
  rating = 4.9,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Get smart autocomplete that predicts your next edit', 'Ask questions about your codebase and get answers with file links', 'Let the agent write features, fix bugs, and run commands', 'Run agents in the cloud and check in on them later', 'Connect to GitHub and Slack for team work']::text[],
  who_its_for = ARRAY['Cursor is for developers who want AI help throughout the day', 'Since it''s based on VS Code, switching over is easy and your extensions mostly come with you']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'AI-generated code still requires testing and security review', 'Heavy usage can hit fast-request or token quotas']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free Hobby plan with limited AI use. Paid plans give you more agent requests and faster models, and there are team plans for companies."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Coding Tools · Code editor"},{"label":"Alternatives","value":"You can also try GitHub Copilot, Claude Code, or Replit if you want hosting built in."},{"label":"Website","value":"cursor.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'cursor';

UPDATE directory_tools SET
  description = 'Datacircle compares APIs for finding contact data, enriching company records, and checking email addresses. Its spreadsheet-style directory shows plan prices, accuracy scores, speed, and returned data fields.',
  rating = 4.2,
  featured = false,
  pricing_summary = 'Free',
  highlights = ARRAY['Filter providers by the job you need, from contact search to company data.', 'Compare per-result prices, starting costs, and plan limits.', 'Adjust score weights to focus on price, accuracy, or performance.', 'Export comparison data as CSV or JSON.']::text[],
  who_its_for = ARRAY['Sales teams, marketers, and developers choosing an API for a workflow', 'The comparison site is free to browse', 'Providers charge separately for their APIs']::text[],
  limitations = ARRAY['Self-managed setup or community support depending on hosting', 'Check official documentation for current quotas', 'Team collaboration features require higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Free"},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Lead Generation and Enrichment"},{"label":"Website","value":"datacircle.dev"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'datacircle';

UPDATE directory_tools SET
  description = 'Descript is a video and podcast editor that works like a text document. It transcribes your recording, and then you edit the video by editing the words. Delete a sentence from the transcript and it''s gone from the video too.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Edit video and audio by editing the transcript', 'Remove filler words like "um" and "uh" in one click', 'Clean up bad audio with Studio Sound', 'Record your screen and camera', 'Add captions, and fix flubbed lines with AI voice', 'Use the AI assistant Underlord to do edits for you']::text[],
  who_its_for = ARRAY['Descript is great for podcasters, YouTubers, course creators, and marketing teams who don''t have time to learn a pro video editor', 'If you can edit a Google Doc, you can use it']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Video rendering consumes monthly minutes or credits quickly', 'Custom avatars and 4K exports require paid tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan with limited transcription and exports. Paid plans give you more transcription hours, higher export quality, and the full set of AI tools."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Video Tools · Video editing"},{"label":"Alternatives","value":"Other options are OpusClip for short clips, Runway for AI video effects, and HeyGen for avatar videos."},{"label":"Website","value":"descript.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'descript';

UPDATE directory_tools SET
  description = 'Dify is an open source platform for building AI apps like chatbots, assistants, and automated workflows. You design how the app works on a visual canvas, connect it to models like GPT or Claude, and add your own documents so it can answer from them. You can host it yourself or use Dify Cloud.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Open-source · Self-hosted',
  highlights = ARRAY['Build AI workflows by dragging and connecting blocks', 'Upload your docs and build a chatbot that answers from them (RAG)', 'Switch between many AI models from one place', 'Create agents that use tools and take actions', 'Test and compare prompts', 'Publish your app as a web page or an API']::text[],
  who_its_for = ARRAY['Dify suits developers and tech minded teams who want to build AI apps fast without writing everything from scratch', 'Self-hosting is a plus if you need to keep data in house']::text[],
  limitations = ARRAY['Requires basic technical comfort for self-hosting and updates', 'Production deployments need your own hosting and backups', 'Enterprise SSO or managed cloud costs extra']::text[],
  quick_details = '[{"label":"Pricing Model","value":"The self-hosted community version on GitHub is free. Dify Cloud has a free sandbox plan and paid plans for teams."},{"label":"Deployment","value":"Open-source / Self-hosted or Cloud"},{"label":"Category","value":"Open Source Tools · AI app builder"},{"label":"Alternatives","value":"Flowise and n8n are other open source options. Relevance AI is a hosted no code alternative."},{"label":"Website","value":"github.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'dify';

UPDATE directory_tools SET
  description = 'ElevenLabs Agents is the conversational AI side of ElevenLabs, the company famous for realistic AI voices. It lets you build voice agents that can talk with customers over the phone, on your website, or in your app, and sound a lot like a real person.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Build voice agents for support, sales, and booking calls', 'Choose from lots of natural voices, or clone your own', 'Run agents in 90+ languages', 'Connect to phone systems like Twilio and tools like Salesforce', 'Test and monitor how your agents perform', 'Use voice, chat, or both']::text[],
  who_its_for = ARRAY['It''s a strong choice when voice quality really matters, like customer facing calls', 'Developers get a full API, and non developers can set up agents in the dashboard']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Requires telephony/SIP configuration for live phone numbers', 'Latency and voice quality depend on network and LLM speed']::text[],
  quick_details = '[{"label":"Pricing Model","value":"You can start on the free plan with limited minutes. Paid plans include more credits, and big companies can get custom enterprise pricing."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Voice Agents · Conversational AI"},{"label":"Alternatives","value":"Compare it with Vapi, Retell AI, Synthflow, and Bland."},{"label":"Website","value":"elevenlabs.io"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'elevenlabs-agents';

UPDATE directory_tools SET
  description = 'Figma is a design tool that runs in your browser. Teams use it to design websites, apps, and marketing graphics together, at the same time, in the same file. It''s become the standard tool for UI and product design.',
  rating = 4.9,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Design web pages, app screens, and social graphics', 'Work on the same file live with your team', 'Build clickable prototypes to test ideas', 'Create design systems with shared components and styles', 'Hand designs to developers with Dev Mode', 'Use Figma Make to turn a prompt into a working prototype']::text[],
  who_its_for = ARRAY['Figma is for designers, product teams, and marketers who work closely with design', 'It''s also used a lot by developers who need to read designs']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Browser-based workflows can lag on very large files', 'Shared team libraries and exports sit on paid plans']::text[],
  quick_details = '[{"label":"Pricing Model","value":"The free Starter plan is enough to learn and do small projects. Paid plans add unlimited files, team libraries, and more advanced features."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Design Tools · UI design"},{"label":"Alternatives","value":"Canva is simpler for quick graphics, and Framer lets you design and publish websites in one place."},{"label":"Website","value":"figma.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'figma';

UPDATE directory_tools SET
  description = 'Flowise is an open source tool for building AI agents and chatbots with a drag and drop editor. You connect blocks for the model, memory, tools, and your data, and you get a working AI app without much code. You can run it on your own computer or server.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Open-source · Self-hosted',
  highlights = ARRAY['Build chatbots and AI agents visually by linking blocks', 'Connect your own documents so the bot can answer from them', 'Plug in lots of AI models and vector databases', 'Run it with npm or Docker', 'Embed the chatbot on your website or call it as an API']::text[],
  who_its_for = ARRAY['It''s handy for developers and makers who want to prototype AI apps fast and keep everything self-hosted']::text[],
  limitations = ARRAY['Requires basic technical comfort for self-hosting and updates', 'Production deployments need your own hosting and backups', 'Enterprise SSO or managed cloud costs extra']::text[],
  quick_details = '[{"label":"Pricing Model","value":"The open source code is free to use and self-host."},{"label":"Deployment","value":"Open-source / Self-hosted or Cloud"},{"label":"Category","value":"Open Source Tools · AI app builder"},{"label":"Alternatives","value":"Dify and n8n are active open source alternatives for building AI apps and agents."},{"label":"Website","value":"github.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'flowise';

UPDATE directory_tools SET
  description = 'Framer is a website builder for people who care about design. You design your site on a canvas like you would in a design tool, and Framer turns it into a fast, live website. It''s well known for smooth animations and great looking templates.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Design and publish a website without writing code', 'Add animations and interactions easily', 'Manage blog posts and other content with the built in CMS', 'Use AI to generate layouts, write copy, or build custom components', 'Translate your site into other languages', 'Work on the site with your team']::text[],
  who_its_for = ARRAY['Framer is loved by designers, startups, and marketers who want a landing page or portfolio that looks custom', 'It''s less suited to big online stores']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Custom domains and CMS items require paid hosting plans', 'Exporting full dynamic sites away from the platform is limited']::text[],
  quick_details = '[{"label":"Pricing Model","value":"You can build and publish on a free plan with a Framer domain. Paid site plans add a custom domain, more pages, and more CMS items."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Website Builders · Visual builder"},{"label":"Alternatives","value":"Webflow is the closest match. Carrd is great for single pages, and WordPress gives you full ownership."},{"label":"Website","value":"framer.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'framer';

UPDATE directory_tools SET
  description = 'Giggal.ai checks email addresses before you use a contact list. It returns deliverable or undeliverable results and supports checks for catch-all domains, where a mail server accepts addresses that may not have a real mailbox.',
  rating = 4.2,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Check one address or upload a CSV or Excel file with up to 50,000 addresses.', 'Export a cleaned list after checking it.', 'Use the API to check addresses in forms and apps.', 'Connect to tools such as HubSpot, Mailchimp, Zapier, and n8n.']::text[],
  who_its_for = ARRAY['Teams looking for marketing automation', 'Marketers and builders comparing Giggal.ai options']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Check official documentation for current quotas', 'Team collaboration features require higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Starter credits let you try the service. Additional checks are available through credit packs and subscription plans. See the current pricing page for limits."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Marketing Automation"},{"label":"Website","value":"giggal.ai"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'giggal-ai';

UPDATE directory_tools SET
  description = 'GitHub Copilot is GitHub''s AI coding assistant. It suggests code as you type, answers questions in a chat panel, and can now take on whole tasks as an agent. It works inside VS Code, Visual Studio, JetBrains IDEs, and right on github.com.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Get code suggestions as you type, from single lines to full functions', 'Ask questions about your code in chat', 'Assign an issue to the Copilot agent and get a pull request back', 'Get AI code reviews on your pull requests', 'Pick between different AI models for different tasks']::text[],
  who_its_for = ARRAY['Copilot is for developers of every level, especially teams already on GitHub', 'It''s one of the easiest AI coding tools to add to an existing setup']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'AI-generated code still requires testing and security review', 'Heavy usage can hit fast-request or token quotas']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan with a monthly limit on completions and chats. Paid plans for individuals and businesses give you much higher limits and access to the agent features. Students and open source maintainers can often get it free."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Coding Tools · Code assistant"},{"label":"Alternatives","value":"Other AI coding tools include Cursor, Claude Code, and Replit."},{"label":"Website","value":"github.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'github-copilot';

UPDATE directory_tools SET
  description = 'GoHighLevel (often just called HighLevel) is an all in one platform built mainly for marketing agencies. It packs a CRM, funnels, websites, email and SMS marketing, booking calendars, and reputation tools into one place. Agencies can even white label it and resell it to their clients.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Capture leads with funnels, forms, and websites', 'Follow up automatically with email, SMS, and AI voice calls', 'Book appointments with built in calendars', 'Track every lead in a CRM with pipelines', 'Ask happy customers for Google reviews', 'Rebrand the whole platform as your own software (SaaS mode)']::text[],
  who_its_for = ARRAY['GoHighLevel is made for agencies and service businesses that want to replace a bunch of separate tools with one system', 'There''s a learning curve, but it''s powerful once it''s set up']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Initial pipeline and contact migration takes setup time', 'Advanced automation and reporting sit on higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"It''s a paid platform with a 14 day free trial. Plans range from a starter plan up to an agency plan that includes white labeling and reselling."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"CRMs · Agency CRM"},{"label":"Alternatives","value":"Other CRMs to compare are HubSpot CRM, Keap, Zoho CRM, and Pipedrive."},{"label":"Website","value":"gohighlevel.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'gohighlevel';

UPDATE directory_tools SET
  description = 'Google Analytics (GA4) is Google''s free tool for tracking what happens on your website and app. It shows how many people visit, where they come from, what pages they look at, and which visits turn into signups or sales.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Free',
  highlights = ARRAY['See your traffic sources, like Google search, social media, or ads', 'Track conversions such as form fills, signups, and purchases', 'Build reports and explore your data in detail', 'Get AI insights that point out unusual changes', 'Link it with Google Ads and Search Console', 'Set up tracking more easily with Google Tag Manager']::text[],
  who_its_for = ARRAY['Almost every website owner should have some kind of analytics, and GA4 is the most common choice', 'It''s very powerful, though the interface can feel confusing at first']::text[],
  limitations = ARRAY['Self-managed setup or community support depending on hosting', 'High monthly event volume increases storage or plan costs', 'Requires adding a tracking script or SDK to your site']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Google Analytics is free for most businesses. Very large companies can pay for Google Analytics 360 for higher limits and support."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Analytics Tools · Web analytics"},{"label":"Alternatives","value":"Privacy friendly options include Plausible. For product analytics try PostHog, and for heatmaps add Microsoft Clarity."},{"label":"Website","value":"marketingplatform.google.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'google-analytics';

UPDATE directory_tools SET
  description = 'Gemini is Google''s AI assistant. You can chat with it to write, plan, learn, and brainstorm, and it connects with your Google apps like Gmail, Docs, Drive, and Calendar. It can also make images and short videos.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Draft emails, posts, and documents', 'Ask about your own Gmail, Docs, or Drive files', 'Generate images and short videos', 'Run Deep Research for longer, sourced reports', 'Talk to it out loud with Gemini Live on your phone', 'Make custom assistants called Gems for tasks you repeat']::text[],
  who_its_for = ARRAY['Gemini is a natural pick if you live in Google Workspace', 'It''s also a solid free assistant for everyday questions and writing', 'Like any AI, it can make mistakes, so check important facts']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Outputs should be fact-checked for accuracy', 'Strict data-retention controls require Business or API tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Gemini is free to use with limits. Google AI subscriptions give you the more advanced models, higher limits, and extra storage."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Assistants · Chat assistant"},{"label":"Alternatives","value":"You can compare it with ChatGPT, Claude, and Perplexity."},{"label":"Website","value":"gemini.google.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'google-gemini';

UPDATE directory_tools SET
  description = 'The Gemini API lets developers use Google''s Gemini models inside their own apps. You can generate text, understand images and video, create images, and build AI agents, with a free tier to get started.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Free API',
  highlights = ARRAY['Generate and summarize text', 'Understand images, audio, video, and PDFs', 'Generate images with Google''s image models', 'Build chat apps and agents with function calling', 'Test prompts for free in Google AI Studio', 'Use official SDKs for Python, JavaScript, Go, and more']::text[],
  who_its_for = ARRAY['The Gemini API is great for developers who want strong AI models with a generous free tier to test and build on']::text[],
  limitations = ARRAY['Free API tier enforces rate limits and daily/monthly quotas', 'Commercial or high-volume use requires upgrading to a paid tier', 'Requires developer integration via HTTP/REST']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free tier with rate limits, which is enough for testing and small projects. Paid usage is billed per token, with higher limits."},{"label":"Deployment","value":"REST API / Developer SDK"},{"label":"Category","value":"Free APIs · Generative AI"},{"label":"Alternatives","value":"Other AI APIs include Hugging Face Inference Providers for open models."},{"label":"Website","value":"ai.google.dev"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'google-gemini-api';

UPDATE directory_tools SET
  description = 'Google Search Console is a free tool from Google that shows how your website does in Google Search. It tells you which searches bring people to your site, which pages Google has indexed, and what problems you should fix.',
  rating = 4.8,
  featured = false,
  pricing_summary = 'Free',
  highlights = ARRAY['See the search queries that bring visitors to your site', 'Check clicks, impressions, and your average position', 'Submit a sitemap and ask Google to index new pages', 'Find indexing problems and see why pages aren''t showing', 'Check Core Web Vitals and mobile usability', 'Get alerts when Google finds problems on your site']::text[],
  who_its_for = ARRAY['Every website owner should set up Search Console', 'It''s the most direct data you can get about how Google sees your site']::text[],
  limitations = ARRAY['Self-managed setup or community support depending on hosting', 'Search volume estimates vary across providers', 'Advanced reporting and team seats require higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Search Console is completely free."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"SEO Tools · Search performance"},{"label":"Alternatives","value":"For deeper SEO data, pair it with Ahrefs, Semrush, or Ubersuggest."},{"label":"Website","value":"search.google.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'google-search-console';

UPDATE directory_tools SET
  description = 'Grammarly checks your writing as you type and helps you fix mistakes before anyone sees them. It works in your browser, email, Google Docs, Word, and on your phone, so it follows you everywhere you write.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Catch spelling, grammar, and punctuation errors', 'Get tone suggestions so your message comes across right', 'Rewrite sentences to be clearer or shorter', 'Use AI to draft or reply to messages', 'Check for plagiarism on paid plans']::text[],
  who_its_for = ARRAY['Grammarly is useful for anyone who writes a lot, like marketers, students, and people writing in English as a second language', 'Teams can use it to keep everyone''s writing in the same style']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Long-form copy benefits from human editing for brand voice', 'Per-seat pricing adds up for larger content teams']::text[],
  quick_details = '[{"label":"Pricing Model","value":"The free version covers basic spelling and grammar. Paid plans add advanced suggestions, more AI prompts, and plagiarism checks. There are also plans for teams and companies."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Writing Tools · Editing"},{"label":"Alternatives","value":"QuillBot is a cheaper option for paraphrasing, and AI assistants like ChatGPT and Claude can also edit your writing."},{"label":"Website","value":"grammarly.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'grammarly';

UPDATE directory_tools SET
  description = 'Gumroad is a simple way to sell digital products online. You upload your ebook, course, template, or membership, set a price, and share the link. Gumroad handles the checkout and delivery for you.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Sell ebooks, courses, templates, music, and more', 'Offer memberships and subscriptions', 'Let buyers pay what they want', 'Set up a simple storefront with your products', 'Send updates and emails to your customers', 'Run an affiliate program']::text[],
  who_its_for = ARRAY['Gumroad is great for creators testing their first digital product', 'You can launch in minutes and there''s no monthly fee']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Per-transaction processing fees apply to every sale', 'Payout schedules and tax handling vary by country']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Gumroad doesn''t charge a monthly fee. Instead it takes a percentage of each sale, so you only pay when you make money. Check their pricing page for the current fee."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Payments and Selling · Digital products"},{"label":"Alternatives","value":"Lemon Squeezy is good for software, Stripe gives you full control, and Razorpay is best for selling in India."},{"label":"Website","value":"gumroad.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'gumroad';

UPDATE directory_tools SET
  description = 'HeyGen makes videos with AI avatars. You type a script, pick an avatar (or make one of yourself), and HeyGen creates a video of that person speaking it. It can also translate your existing videos into other languages with matching lip sync.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Turn a script into a talking avatar video', 'Create a digital twin of yourself from a short recording', 'Translate videos into many languages with lip sync', 'Make videos from text, images, or audio', 'Work on videos with your team', 'Use the API to make videos automatically']::text[],
  who_its_for = ARRAY['HeyGen is popular with marketers, course creators, and sales teams who need lots of videos without filming each one', 'It''s also great for reaching people in other languages']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Video rendering consumes monthly minutes or credits quickly', 'Custom avatars and 4K exports require paid tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"You can try it on a free plan with a few short videos. Paid plans give you more video minutes, better quality, and more features."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Video Tools · AI avatars"},{"label":"Alternatives","value":"Synthesia is the main competitor for avatar videos. Descript and OpusClip are better for editing real footage."},{"label":"Website","value":"heygen.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'heygen';

UPDATE directory_tools SET
  description = 'Hootsuite is one of the oldest and best known social media management tools. You can schedule posts, reply to messages, track what people say about your brand, and report on results, all from one dashboard.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Schedule posts to all major social networks', 'Manage comments and messages from one inbox', 'Track brand mentions and trends with social listening', 'Create reports to show results to your boss or clients', 'Use AI to write captions and come up with ideas', 'Set up approval steps for teams']::text[],
  who_its_for = ARRAY['Hootsuite is built for busy marketing teams and agencies juggling many accounts', 'Solo creators may find it more than they need']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Platform API limits affect some analytics and auto-posting', 'Multiple brand workspaces cost extra on higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Hootsuite is a paid tool with a free trial. Plans go up based on how many users and social accounts you need."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Social Media Tools · Social management"},{"label":"Alternatives","value":"Lighter options include Buffer, Metricool, and Later."},{"label":"Website","value":"hootsuite.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'hootsuite';

UPDATE directory_tools SET
  description = 'HubSpot CRM is a free CRM that helps you keep track of your contacts, companies, and deals. It''s the base of the whole HubSpot platform, so you can add marketing, sales, and support tools on top as you grow.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Store all your contacts and see every email, call, and meeting with them', 'Track deals in a visual pipeline', 'Log emails automatically from Gmail or Outlook', 'Build simple forms and landing pages', 'See reports and dashboards', 'Connect with 2,000+ apps']::text[],
  who_its_for = ARRAY['HubSpot CRM is great for startups and small businesses that want a CRM without paying upfront', 'It grows with you, but the paid add ons can get pricey later']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Initial pipeline and contact migration takes setup time', 'Advanced automation and reporting sit on higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"The core CRM is free for unlimited users. Paid Starter, Professional, and Enterprise plans add more automation, reporting, and features."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"CRMs · All-in-one CRM"},{"label":"Alternatives","value":"Compare it with Zoho CRM, Pipedrive, Keap, and GoHighLevel."},{"label":"Website","value":"hubspot.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'hubspot-crm';

UPDATE directory_tools SET
  description = 'Hugging Face Inference Providers gives you one API to run thousands of open AI models across many hosting providers. You can switch between providers without changing your code, and you''re not locked into one company.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Free API',
  highlights = ARRAY['Run text, image, video, and speech models with simple API calls', 'Choose from many providers like Together AI, Groq, and Replicate', 'Use one Hugging Face token for all of them', 'Use the OpenAI compatible API for chat models', 'Call models from Python or JavaScript']::text[],
  who_its_for = ARRAY['It''s great for developers who want to try lots of open models quickly, or compare providers on speed and cost']::text[],
  limitations = ARRAY['Free API tier enforces rate limits and daily/monthly quotas', 'Commercial or high-volume use requires upgrading to a paid tier', 'Requires developer integration via HTTP/REST']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Free accounts get a small amount of monthly credit. PRO users get more, and after that you pay the provider''s rate with no extra markup from Hugging Face."},{"label":"Deployment","value":"REST API / Developer SDK"},{"label":"Category","value":"Free APIs · AI model inference"},{"label":"Alternatives","value":"You can also use the Gemini API, or run open models yourself with Ollama."},{"label":"Website","value":"huggingface.co"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'hugging-face-inference-providers';

UPDATE directory_tools SET
  description = 'INFLU helps fashion brands, agencies, and creators research content on Instagram, TikTok, and YouTube. It compares posts with an account’s usual results and similar-sized accounts to help you spot content gaining attention.',
  rating = 4.2,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Explore organic posts and paid ads by platform and fashion category.', 'Track creators and competing brands and compare their content.', 'Follow rising styles, colours, fabrics, and aesthetics.', 'Save accounts and posts for research and campaign planning.', 'Research partnerships between brands and creators.']::text[],
  who_its_for = ARRAY['Teams looking for affiliate and influencer tools', 'Marketers and builders comparing INFLU options']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Check official documentation for current quotas', 'Team collaboration features require higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"The free Archive offers delayed research. Paid plans provide more current data and higher tracking limits. Check the official pricing page for current limits."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Affiliate and Influencer Tools"},{"label":"Website","value":"influ.site"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'influ';

UPDATE directory_tools SET
  description = 'Ideogram is an AI image generator that''s really good at putting readable text inside images. That makes it a favorite for posters, thumbnails, logos, and social graphics where words need to look right.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Generate images from a text prompt', 'Get clean, readable text inside your images', 'Edit parts of an image with Magic Fill', 'Remove backgrounds or objects', 'Resize an ad for different platforms', 'Use the API to generate images in your own app']::text[],
  who_its_for = ARRAY['Ideogram is great for marketers and creators who make graphics with text on them', 'It''s also used a lot for print on demand designs']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Text rendering and fine details may need multiple generations', 'Commercial rights and privacy mode depend on plan tier']::text[],
  quick_details = '[{"label":"Pricing Model","value":"You can browse Ideogram for free. To generate images, buy credits from $10 with no subscription required, or choose a paid plan. Free weekly credits are available to eligible existing accounts and current creator badge holders."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Image Tools · Image generator"},{"label":"Alternatives","value":"Other image tools to try are Midjourney, Leonardo.Ai, and Adobe Firefly."},{"label":"Website","value":"ideogram.ai"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'ideogram';

UPDATE directory_tools SET
  description = 'Jasper is an AI content platform built for marketing teams. It writes blog posts, ads, emails, and social content, but its real strength is keeping everything on brand. You teach it your brand voice and style rules once, and it sticks to them.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Write marketing content of every kind with AI', 'Save your brand voice, style guide, and product info', 'Use AI agents to handle marketing tasks end to end', 'Build content pipelines that repeat across campaigns', 'Optimize content for search and AI answers']::text[],
  who_its_for = ARRAY['Jasper is made for marketing teams at growing and larger companies that produce a lot of content', 'Solo writers may find simpler tools cheaper']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Long-form copy benefits from human editing for brand voice', 'Per-seat pricing adds up for larger content teams']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Jasper is a paid tool with a free trial. Plans are priced per seat, with custom pricing for larger teams."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Writing Tools · Marketing copy"},{"label":"Alternatives","value":"Copy.ai is a close competitor, and general assistants like ChatGPT and Claude work well for writing too."},{"label":"Website","value":"jasper.ai"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'jasper';

UPDATE directory_tools SET
  description = 'Jotform is an online form builder with a huge library of templates. You can build forms by dragging and dropping fields, and collect payments, signatures, and file uploads without any code.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Build forms with drag and drop', 'Choose from 20,000+ ready made templates', 'Collect payments with Stripe, PayPal, Square, and more', 'Use conditional logic to show the right questions', 'Get e-signatures and file uploads', 'Send data to 150+ apps like Google Sheets and CRMs']::text[],
  who_its_for = ARRAY['Jotform works for small businesses, schools, healthcare teams, and anyone who collects information online', 'The templates save a lot of time']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Custom domains and removing branding require paid plans', 'Response limits apply on entry tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan with limited forms and submissions. Paid plans raise those limits and add more storage and features."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Forms and Surveys · Form builder"},{"label":"Alternatives","value":"Tally has a generous free plan, and Typeform makes forms that feel like a conversation."},{"label":"Website","value":"jotform.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'jotform';

UPDATE directory_tools SET
  description = 'Keap (formerly Infusionsoft) is a CRM and marketing automation tool for small businesses. It brings together your contacts, email marketing, sales pipeline, invoices, and appointments so follow ups happen on their own.',
  rating = 4.3,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Keep all your contacts and leads in one CRM', 'Send automated follow up emails and texts', 'Track deals in a sales pipeline', 'Send quotes and invoices and take payments', 'Let clients book appointments', 'Build landing pages and forms']::text[],
  who_its_for = ARRAY['Keap is aimed at service businesses like coaches, consultants, and local businesses that want to automate their follow up', 'It''s been around for over 20 years and is now part of Thryv']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Initial pipeline and contact migration takes setup time', 'Advanced automation and reporting sit on higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Keap is a paid tool with a free trial. Pricing depends on the number of contacts and users."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"CRMs · Small business CRM"},{"label":"Alternatives","value":"Other small business CRMs include HubSpot CRM, Zoho CRM, Pipedrive, and GoHighLevel."},{"label":"Website","value":"keap.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'keap';

UPDATE directory_tools SET
  description = 'Kit (it used to be called ConvertKit) is an email marketing platform made for creators. It helps you grow your list, send newsletters, and sell digital products and paid newsletters, all from one place.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Send newsletters and broadcasts', 'Build landing pages and signup forms', 'Set up automated email sequences', 'Sell digital products and paid subscriptions', 'Get recommended by other creators through the Creator Network', 'Tag and segment your subscribers']::text[],
  who_its_for = ARRAY['Kit is a favorite with bloggers, YouTubers, authors, and course creators', 'It''s made for people who earn from their audience']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Per-seat or usage upgrades add cost as teams scale', 'Switching away later requires exporting workflows or data']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Kit has a free plan for smaller lists. Paid plans scale with your subscriber count and add automations and more features. There''s a 14 day free trial on paid plans."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Paid Tools · Email marketing"},{"label":"Alternatives","value":"Other email tools for creators are beehiiv, MailerLite, and Brevo."},{"label":"Website","value":"kit.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'kit';

UPDATE directory_tools SET
  description = 'LangGraph is an open source framework from LangChain for building AI agents that can handle long, complex tasks. You define your agent as a graph of steps, which gives you a lot of control over what happens and when.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Open-source · Self-hosted',
  highlights = ARRAY['Build agents with clear, controllable steps', 'Keep memory and state across long running tasks', 'Add human approval steps where you need them', 'Build multi agent systems', 'Deploy and watch your agents with LangSmith']::text[],
  who_its_for = ARRAY['LangGraph is for developers who need reliable agents in production, not just quick demos', 'You''ll need to be comfortable with Python or JavaScript']::text[],
  limitations = ARRAY['Self-managed setup or community support depending on hosting', 'Autonomous agents still need guardrails and human review', 'Token and API costs can grow on long multi-step runs']::text[],
  quick_details = '[{"label":"Pricing Model","value":"LangGraph itself is free and open source. LangSmith, the platform for testing, monitoring, and deploying agents, has a free tier and paid plans."},{"label":"Deployment","value":"Open-source / Self-hosted or Cloud"},{"label":"Category","value":"AI Agents · Agent framework"},{"label":"Alternatives","value":"Other agent frameworks include CrewAI and AutoGPT. Dify and Flowise offer visual builders."},{"label":"Website","value":"langchain.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'langgraph';

UPDATE directory_tools SET
  description = 'Later started as a visual Instagram planner and has grown into a social media and influencer marketing platform. You can plan and schedule posts on a visual calendar, and brands can also find and manage influencers.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Plan posts on a drag and drop visual calendar', 'Schedule to Instagram, TikTok, Facebook, LinkedIn, Pinterest, and more', 'Create a link in bio page', 'See analytics and the best times to post', 'Run influencer campaigns (on Later''s influencer side)']::text[],
  who_its_for = ARRAY['Later is a great fit for brands and creators who care about how their feed looks', 'Bigger brands use its influencer tools to run creator campaigns']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Platform API limits affect some analytics and auto-posting', 'Multiple brand workspaces cost extra on higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Later''s social media plans are paid, with a free trial. Influencer marketing is priced separately for brands."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Social Media Tools · Scheduling"},{"label":"Alternatives","value":"Compare it with Buffer, Metricool, and Hootsuite."},{"label":"Website","value":"later.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'later';

UPDATE directory_tools SET
  description = 'Lemon Squeezy is a platform for selling software and digital products. Its big selling point is that it acts as the merchant of record, which means it handles global sales tax and VAT for you. Lemon Squeezy is now part of Stripe.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Sell software, digital downloads, and subscriptions', 'Let it handle sales tax and VAT around the world', 'Set up checkout pages and a storefront fast', 'Manage subscriptions and usage based billing', 'Issue software license keys', 'Run an affiliate program and discount codes']::text[],
  who_its_for = ARRAY['It''s built for indie makers and SaaS founders who sell globally and don''t want to deal with tax paperwork in every country']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Per-transaction processing fees apply to every sale', 'Payout schedules and tax handling vary by country']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s no monthly fee. Lemon Squeezy takes a percentage plus a small fixed fee on each sale."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Payments and Selling · Digital products"},{"label":"Alternatives","value":"Stripe gives you more control, Gumroad is simpler for creators, and Razorpay is best for Indian businesses."},{"label":"Website","value":"lemonsqueezy.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'lemon-squeezy';

UPDATE directory_tools SET
  description = 'Leonardo.Ai is an AI platform for making images and short videos. It gives you lots of control, with different models, styles, and an editing canvas, so you can get consistent results across a whole campaign.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Generate images from a prompt in many styles', 'Turn images into short videos', 'Edit and extend images on a canvas', 'Upscale images for sharper results', 'Train your own style for consistent characters or products']::text[],
  who_its_for = ARRAY['Leonardo is popular with designers, game artists, and marketers who want more creative control than simpler tools give']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Text rendering and fine details may need multiple generations', 'Commercial rights and privacy mode depend on plan tier']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan with daily tokens. Paid plans give you more tokens, faster generation, and private images."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Image Tools · Image generator"},{"label":"Alternatives","value":"Other image generators include Midjourney, Ideogram, and Adobe Firefly."},{"label":"Website","value":"leonardo.ai"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'leonardo-ai';

UPDATE directory_tools SET
  description = 'Lindy is an AI assistant you can set up to handle real work for you. It connects to tools like Gmail, Slack, and Notion and can do things like sort your inbox, take meeting notes, follow up with leads, and send reports.',
  rating = 4.3,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Triage and draft replies to your email', 'Join meetings and send notes and action items', 'Follow up with leads and update your CRM', 'Track competitors and send you summaries', 'Build your own AI agents without code', 'Connect to thousands of apps']::text[],
  who_its_for = ARRAY['Lindy works well for busy founders, sales teams, and operations folks who want to hand off repeat tasks']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Autonomous agents still need guardrails and human review', 'Token and API costs can grow on long multi-step runs']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Lindy uses credits. There''s a free trial, and paid plans include more credits each month."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Agents · Business automation"},{"label":"Alternatives","value":"Similar tools include Relevance AI and AutoGPT. For classic automations, look at Zapier or Make."},{"label":"Website","value":"lindy.ai"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'lindy';

UPDATE directory_tools SET
  description = 'listmonk is a free, open source newsletter and mailing list manager that you host yourself. It''s a single small app with a PostgreSQL database, and it''s really fast even with big lists.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Open-source · Self-hosted',
  highlights = ARRAY['Manage large mailing lists and subscribers', 'Send newsletters and campaigns', 'Send transactional emails through its API', 'Write templates and track campaign stats', 'Use any email sending service, like Amazon SES']::text[],
  who_its_for = ARRAY['listmonk is great for developers and tech savvy teams who want full control over their email setup and don''t want to pay per subscriber']::text[],
  limitations = ARRAY['Requires basic technical comfort for self-hosting and updates', 'Production deployments need your own hosting and backups', 'Enterprise SSO or managed cloud costs extra']::text[],
  quick_details = '[{"label":"Pricing Model","value":"listmonk is free and open source (AGPL license). You only pay for your own server and the email service you send through."},{"label":"Deployment","value":"Open-source / Self-hosted or Cloud"},{"label":"Category","value":"Open Source Tools · Email"},{"label":"Alternatives","value":"Mautic is a fuller open source marketing tool. Hosted options include Brevo and MailerLite."},{"label":"Website","value":"github.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'listmonk';

UPDATE directory_tools SET
  description = 'Lovable lets you build web apps by describing them in plain words. You tell it what you want, and it builds a working app you can keep changing in chat. It can also handle hosting, databases, and payments so the app is ready to use.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Turn an idea into a working web app', 'Make changes by chatting, no code needed', 'Add login, a database, and payments', 'Connect to GitHub if you want to edit the code', 'Publish your app with one click']::text[],
  who_its_for = ARRAY['Lovable is great for founders, marketers, and product folks who want to build internal tools or test ideas quickly']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'AI-generated code still requires testing and security review', 'Heavy usage can hit fast-request or token quotas']::text[],
  quick_details = '[{"label":"Pricing Model","value":"You can start for free with a limited number of messages. Paid plans give you more credits and features like custom domains."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Coding Tools · App builder"},{"label":"Alternatives","value":"Bolt.new and Replit are the closest alternatives."},{"label":"Website","value":"lovable.dev"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'lovable';

UPDATE directory_tools SET
  description = 'Mailchimp is one of the most well known email marketing platforms. It helps you send email and SMS campaigns, automate customer journeys, and see what''s working, with lots of templates to get you started.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Design emails with drag and drop templates', 'Set up automated journeys, like welcome emails and abandoned cart reminders', 'Send SMS marketing in some countries', 'Segment your audience by behavior and interests', 'Track opens, clicks, and sales', 'Connect with 300+ apps, including Shopify and WooCommerce']::text[],
  who_its_for = ARRAY['Mailchimp is a solid pick for small businesses and online stores that want an all in one email tool with lots of help available']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'List growth increases monthly tier pricing', 'Deliverability depends on proper SPF, DKIM, and DMARC setup']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a limited free plan. Paid plans are based on your number of contacts, and there''s a free trial for paid plans."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Email Marketing · Email platform"},{"label":"Alternatives","value":"Compare it with Brevo, MailerLite, and Kit."},{"label":"Website","value":"mailchimp.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'mailchimp';

UPDATE directory_tools SET
  description = 'MailerLite is an email marketing tool known for being simple and affordable. You can send newsletters, set up automations, and build landing pages and websites to grow your list.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Design emails with a drag and drop editor', 'Automate emails based on what subscribers do', 'Build landing pages, signup forms, and simple websites', 'Sell digital products and paid newsletters', 'Use AI to help write emails', 'Get 24/7 support']::text[],
  who_its_for = ARRAY['MailerLite is great for small businesses, bloggers, and creators who want strong features without a big bill']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'List growth increases monthly tier pricing', 'Deliverability depends on proper SPF, DKIM, and DMARC setup']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan for small lists. Paid plans are based on your number of subscribers and add more features."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Email Marketing · Email platform"},{"label":"Alternatives","value":"Other options include Brevo, Mailchimp, Kit, and beehiiv."},{"label":"Website","value":"mailerlite.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'mailerlite';

UPDATE directory_tools SET
  description = 'Make (it used to be called Integromat) is a visual automation platform. You connect apps on a canvas, and the data flows from one step to the next. It''s more flexible than most simple automation tools, with branches, filters, and loops built in.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Build automations by connecting apps on a visual map', 'Connect 3,000+ apps like Google Sheets, Shopify, and Slack', 'Add filters, routers, and error handling for complex flows', 'Build and run AI agents inside your workflows', 'Run flows on a schedule or when something happens', 'Start from ready made templates']::text[],
  who_its_for = ARRAY['Make is great for marketers, ops teams, and agencies who need more power than Zapier but still want a no code tool', 'It usually costs less for the same amount of work, too']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Complex multi-step workflows require careful error handling', 'Connector depth varies for niche third-party apps']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan with a monthly limit on operations. Paid plans give you more operations and features, and you pay based on how much you run."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Automation Tools · No-code automation"},{"label":"Alternatives","value":"Zapier is easier for simple flows, while n8n and Activepieces can be self-hosted."},{"label":"Website","value":"make.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'make';

UPDATE directory_tools SET
  description = 'Mautic is an open source marketing automation platform. It does a lot of what paid tools like HubSpot or Marketo do, like email campaigns, lead scoring, and landing pages, but you host it yourself and own all your data.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Open-source · Self-hosted',
  highlights = ARRAY['Send email campaigns and automated sequences', 'Track what contacts do on your website', 'Score leads based on their actions', 'Build landing pages and forms', 'Segment contacts by behavior and details', 'Extend it with plugins and themes']::text[],
  who_its_for = ARRAY['Mautic suits businesses and agencies that want serious marketing automation without per contact pricing', 'You''ll need someone technical to install and maintain it']::text[],
  limitations = ARRAY['Requires basic technical comfort for self-hosting and updates', 'Production deployments need your own hosting and backups', 'Enterprise SSO or managed cloud costs extra']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Mautic is free and open source. You pay for your own hosting, or you can use a paid hosting partner if you don''t want to manage it yourself."},{"label":"Deployment","value":"Open-source / Self-hosted or Cloud"},{"label":"Category","value":"Open Source Tools · Marketing automation"},{"label":"Alternatives","value":"listmonk is simpler if you only need newsletters. Hosted options include Brevo and HubSpot."},{"label":"Website","value":"github.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'mautic';

UPDATE directory_tools SET
  description = 'Metricool is an all in one tool for planning social media posts and tracking results. It covers your social accounts, your website, and your ads in one dashboard, which makes reporting a lot easier.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Schedule posts to Instagram, TikTok, Facebook, LinkedIn, X, YouTube, and more', 'See analytics for social, web, and ads in one place', 'Manage Meta, Google, and TikTok ads', 'Create automatic reports for clients', 'Use the AI assistant to write posts', 'Give clients access to approve content']::text[],
  who_its_for = ARRAY['Metricool is popular with freelancers and agencies managing several brands', 'The reporting features save a lot of time']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Platform API limits affect some analytics and auto-posting', 'Multiple brand workspaces cost extra on higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan for one brand with basic features. Paid plans add more brands, more analytics history, and advanced features."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Social Media Tools · Analytics"},{"label":"Alternatives","value":"Other schedulers include Buffer, Later, and Hootsuite."},{"label":"Website","value":"metricool.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'metricool';

UPDATE directory_tools SET
  description = 'Microsoft Clarity is a free tool that shows you how people actually use your website. It records visitor sessions and makes heatmaps, so you can see where people click, how far they scroll, and where they get stuck.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Free',
  highlights = ARRAY['Watch session recordings of real visitors', 'See click and scroll heatmaps for any page', 'Spot "rage clicks" and "dead clicks" that show frustration', 'Get AI summaries of what''s going on', 'Ask questions about your data in a chat', 'Connect it with Google Analytics']::text[],
  who_its_for = ARRAY['Clarity is useful for any website owner who wants to improve their pages', 'It''s quick to set up and doesn''t cost anything']::text[],
  limitations = ARRAY['Self-managed setup or community support depending on hosting', 'High monthly event volume increases storage or plan costs', 'Requires adding a tracking script or SDK to your site']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Clarity is completely free with no traffic limits."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Analytics Tools · Heatmaps"},{"label":"Alternatives","value":"Pair it with Google Analytics or Plausible for traffic numbers. PostHog also has session replay."},{"label":"Website","value":"clarity.microsoft.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'microsoft-clarity';

UPDATE directory_tools SET
  description = 'Midjourney is an AI image generator known for beautiful, artistic results. You type a prompt and it creates detailed images in many styles, from photos to paintings to illustrations. It''s run by a small independent research lab.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Generate images from text prompts', 'Use an image as a reference for style or characters', 'Make variations and upscale your favorites', 'Edit parts of an image and extend it', 'Turn images into short videos', 'Use it on the web app or in Discord']::text[],
  who_its_for = ARRAY['Midjourney is loved by designers, artists, and marketers who want striking visuals for ads, mood boards, and social posts']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Text rendering and fine details may need multiple generations', 'Commercial rights and privacy mode depend on plan tier']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Midjourney is paid only. There are several monthly plans that differ in how much fast generation time you get."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Image Tools · Image generator"},{"label":"Alternatives","value":"Other image tools include Ideogram, Leonardo.Ai, and Adobe Firefly."},{"label":"Website","value":"midjourney.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'midjourney';

UPDATE directory_tools SET
  description = 'NewsAPI is a simple API for searching news articles from around the world. You send a request with keywords or a source, and you get back headlines and articles as JSON.',
  rating = 4.3,
  featured = false,
  pricing_summary = 'Free API',
  highlights = ARRAY['Search articles from 150,000+ news sources and blogs', 'Get top headlines by country or category', 'Filter by keyword, date, source, and language', 'Get clean JSON that''s easy to use in your app']::text[],
  who_its_for = ARRAY['NewsAPI is handy for developers building news feeds, monitoring tools, or side projects', 'It''s easy to start with']::text[],
  limitations = ARRAY['Free API tier enforces rate limits and daily/monthly quotas', 'Commercial or high-volume use requires upgrading to a paid tier', 'Requires developer integration via HTTP/REST']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free developer plan for testing and personal projects. Using it in production needs a paid plan."},{"label":"Deployment","value":"REST API / Developer SDK"},{"label":"Category","value":"Free APIs · News data"},{"label":"Alternatives","value":"Other free APIs in our directory include OpenWeather and Unsplash."},{"label":"Website","value":"newsapi.org"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'newsapi';

UPDATE directory_tools SET
  description = 'Notion is an all in one workspace for notes, docs, wikis, projects, and databases. Teams use it as their shared brain, and solo users use it to organize everything from content calendars to client work.',
  rating = 4.9,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Write notes and docs with simple building blocks', 'Build databases for tasks, content calendars, or CRMs', 'Create a team wiki', 'Plan projects with boards, lists, and timelines', 'Use Notion AI to write, search, and answer questions from your pages', 'Start from thousands of templates']::text[],
  who_its_for = ARRAY['Notion works for students, creators, startups, and big companies alike', 'It''s flexible, so you can shape it around how you work']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Per-seat or usage upgrades add cost as teams scale', 'Switching away later requires exporting workflows or data']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan for individuals. Paid plans add more features for teams, and Notion AI is included on higher plans."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Paid Tools · Workspace"},{"label":"Alternatives","value":"Many teams pair Notion with tools like Zapier to automate their work."},{"label":"Website","value":"notion.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'notion';

UPDATE directory_tools SET
  description = 'Ollama lets you run AI models on your own computer. With one command you can download and chat with open models like Llama, Gemma, Qwen, and DeepSeek, with no cloud account and no data leaving your machine.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Open-source · Self-hosted',
  highlights = ARRAY['Download and run open AI models locally', 'Chat with models in your terminal or the desktop app', 'Use a local API to build apps on top of the models', 'Connect it to tools like Open WebUI for a ChatGPT style interface', 'Run it on Mac, Windows, or Linux']::text[],
  who_its_for = ARRAY['Ollama is great for developers and privacy minded users who want to try AI models without sending data anywhere', 'You''ll want a decent computer for the bigger models']::text[],
  limitations = ARRAY['Requires basic technical comfort for self-hosting and updates', 'Production deployments need your own hosting and backups', 'Enterprise SSO or managed cloud costs extra']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Ollama is free and open source. They also offer paid cloud options for running bigger models."},{"label":"Deployment","value":"Open-source / Self-hosted or Cloud"},{"label":"Category","value":"Open Source Tools · Local AI"},{"label":"Alternatives","value":"Open WebUI gives Ollama a chat interface. For cloud models, look at Hugging Face Inference Providers."},{"label":"Website","value":"github.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'ollama';

UPDATE directory_tools SET
  description = 'Open WebUI is a self-hosted chat app for AI models. It gives you a ChatGPT style interface that works with local models from Ollama and with cloud models through APIs like OpenAI.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Open-source · Self-hosted',
  highlights = ARRAY['Chat with local and cloud AI models in one place', 'Upload documents and chat with them (RAG)', 'Compare answers from several models side by side', 'Add users and control who can access what', 'Extend it with plugins and custom tools', 'Install it with Docker or pip']::text[],
  who_its_for = ARRAY['Open WebUI is great for teams and tinkerers who want a private AI chat tool they control', 'It''s often paired with Ollama']::text[],
  limitations = ARRAY['Requires basic technical comfort for self-hosting and updates', 'Production deployments need your own hosting and backups', 'Enterprise SSO or managed cloud costs extra']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Open WebUI is free and open source. There''s an enterprise option for bigger organizations."},{"label":"Deployment","value":"Open-source / Self-hosted or Cloud"},{"label":"Category","value":"Open Source Tools · Local AI"},{"label":"Alternatives","value":"It works best with Ollama. Dify and Flowise are other options for building AI apps."},{"label":"Website","value":"github.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'open-webui';

UPDATE directory_tools SET
  description = 'OpenWeather offers weather data through simple APIs. You can get current weather, forecasts, historical data, and air quality for any location in the world.',
  rating = 4.3,
  featured = false,
  pricing_summary = 'Free API',
  highlights = ARRAY['Get current weather for any city or coordinates', 'Pull hourly and daily forecasts', 'Access historical weather data', 'Check air pollution data', 'Use the One Call API to get everything in one request', 'Get data in JSON or XML']::text[],
  who_its_for = ARRAY['OpenWeather is popular with developers building apps, dashboards, and side projects that need weather data']::text[],
  limitations = ARRAY['Free API tier enforces rate limits and daily/monthly quotas', 'Commercial or high-volume use requires upgrading to a paid tier', 'Requires developer integration via HTTP/REST']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan with a call limit that''s plenty for testing and small apps. Paid plans give you more calls and more data."},{"label":"Deployment","value":"REST API / Developer SDK"},{"label":"Category","value":"Free APIs · Weather data"},{"label":"Alternatives","value":"Other free APIs include NewsAPI and the Unsplash API."},{"label":"Website","value":"openweathermap.org"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'openweather-api';

UPDATE directory_tools SET
  description = 'OpusClip turns long videos into short clips for Reels, Shorts, and TikTok. You drop in a podcast or YouTube video, and its AI finds the best moments, cuts them, adds captions, and reframes them for vertical screens.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Turn one long video into many short clips', 'Get a "virality score" for each clip', 'Add animated captions automatically', 'Reframe video to keep the speaker in view', 'Add your brand fonts, colors, and logo', 'Schedule clips to your social accounts']::text[],
  who_its_for = ARRAY['OpusClip is a big time saver for podcasters, YouTubers, and marketers who repurpose long content into shorts']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Video rendering consumes monthly minutes or credits quickly', 'Custom avatars and 4K exports require paid tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan with limited processing minutes. Paid plans give you more minutes and remove the watermark."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Video Tools · Short clips"},{"label":"Alternatives","value":"Descript is great for full editing, and HeyGen or Synthesia can make videos from scratch."},{"label":"Website","value":"opus.pro"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'opusclip';

UPDATE directory_tools SET
  description = 'Outreach Index uses AI to research the B2B outreach software niche: AI models read and classify thousands of public user reviews, posts and search data, and turn them into studies such as the LinkedIn Restrictions Index and review-based comparisons of outreach tools. Every figure still links to its source and the date it was checked.',
  rating = 4.2,
  featured = false,
  pricing_summary = 'Free',
  highlights = ARRAY['Browse review-based comparisons of B2B outreach tools', 'Inspect the LinkedIn Restrictions Index and safety benchmarks', 'Verify every statistic with source links and check dates', 'Compare pricing and feature tradeoffs across outreach platforms']::text[],
  who_its_for = ARRAY['B2B sales and outbound teams evaluating outreach tools', 'Founders researching LinkedIn automation limits and risks', 'Marketers comparing outbound software pricing']::text[],
  limitations = ARRAY['Research and benchmark directory rather than an outreach sender itself', 'Coverage is focused on the B2B outreach software niche', 'Tool pricing can change between periodic source checks']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Free"},{"label":"Deployment","value":"Free web research directory"},{"label":"Category","value":"AI Search and Research"},{"label":"Website","value":"outreach-index.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'outreach-index';

UPDATE directory_tools SET
  description = 'Perplexity is an AI search engine. Instead of a list of links, it gives you a direct answer with the sources it used, so you can check where the info came from.',
  rating = 4.8,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Ask questions and get answers with citations', 'Run Deep Research for longer reports', 'Search within specific sites or academic papers', 'Upload files and ask questions about them', 'Create Spaces to organize research by topic']::text[],
  who_its_for = ARRAY['Perplexity is great for marketers, students, and anyone doing quick research who wants to see the sources']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Outputs should be fact-checked for accuracy', 'Strict data-retention controls require Business or API tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Perplexity is free to use. Perplexity Pro gives you more advanced searches and access to stronger AI models."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Assistants · AI search"},{"label":"Alternatives","value":"Compare it with ChatGPT, Claude, and Google Gemini."},{"label":"Website","value":"perplexity.ai"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'perplexity';

UPDATE directory_tools SET
  description = 'Photopea is a free photo editor that runs in your web browser. It looks and works a lot like Photoshop, and it can open PSD files, so you can edit pro files without installing anything.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Free',
  highlights = ARRAY['Edit photos with layers, masks, and adjustments', 'Open and save PSD, XCF, Sketch, and RAW files', 'Work with vector shapes and text', 'Remove backgrounds and use other AI tools', 'Use it on any device with a browser']::text[],
  who_its_for = ARRAY['Photopea is perfect for marketers, students, and small businesses who need Photoshop style editing without the subscription', 'It runs on your device, so your files aren''t uploaded']::text[],
  limitations = ARRAY['Self-managed setup or community support depending on hosting', 'Browser-based workflows can lag on very large files', 'Shared team libraries and exports sit on paid plans']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Photopea is free with ads. A paid Premium plan removes ads and adds some extras."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Design Tools · Photo editing"},{"label":"Alternatives","value":"Canva is easier for quick graphics, and Figma is better for UI design."},{"label":"Website","value":"photopea.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'photopea';

UPDATE directory_tools SET
  description = 'Pipedream is an integration platform built for developers and AI agents. It handles the hard parts of connecting to APIs, like logins and tokens, so you can focus on building.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Connect to 3,000+ APIs with managed authentication', 'Give your AI agents 10,000+ ready made tools', 'Build workflows with code or prebuilt steps', 'Trigger workflows from webhooks and events', 'Add integrations to your own app with Pipedream Connect']::text[],
  who_its_for = ARRAY['Pipedream is aimed at developers and companies building AI agents or SaaS products that need lots of integrations']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Complex multi-step workflows require careful error handling', 'Connector depth varies for niche third-party apps']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free tier to get started. Paid plans add more usage and features. Pipedream is now part of Workday."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Automation Tools · Developer automation"},{"label":"Alternatives","value":"Zapier, Make, and n8n are other ways to connect apps."},{"label":"Website","value":"pipedream.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'pipedream';

UPDATE directory_tools SET
  description = 'Pipedrive is a sales CRM built around your pipeline. You see your deals as cards on a board, and you move them from stage to stage as you sell. It''s simple, visual, and focused on getting deals closed.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Track deals on a visual pipeline board', 'Get reminders for your next sales activity', 'Automate repeat tasks like follow up emails', 'Get AI sales insights and meeting summaries', 'Connect 500+ apps', 'See reports on your sales performance']::text[],
  who_its_for = ARRAY['Pipedrive is a favorite with small sales teams, agencies, and consultants who want a CRM that''s easy to use every day']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Initial pipeline and contact migration takes setup time', 'Advanced automation and reporting sit on higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Pipedrive is a paid CRM with a 14 day free trial. Plans are priced per user."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"CRMs · Sales CRM"},{"label":"Alternatives","value":"Other CRMs to compare are HubSpot CRM, Zoho CRM, and Keap."},{"label":"Website","value":"pipedrive.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'pipedrive';

UPDATE directory_tools SET
  description = 'Plausible is a simple, privacy friendly alternative to Google Analytics. It shows your key traffic numbers on one clean page, doesn''t use cookies, and is hosted in the EU.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['See visitors, pageviews, sources, and top pages at a glance', 'Track goals and conversions', 'Skip cookie banners, since it doesn''t use cookies', 'Keep your site fast with a tiny script', 'Share a public dashboard if you want', 'Self-host the open source version']::text[],
  who_its_for = ARRAY['Plausible is great for site owners who want simple stats without the complexity of GA4, and for anyone who cares about visitor privacy']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'High monthly event volume increases storage or plan costs', 'Requires adding a tracking script or SDK to your site']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Plausible''s cloud service is paid, with a free trial. The open source community edition can be self-hosted for free."},{"label":"Deployment","value":"Open-source / Self-hosted or Cloud"},{"label":"Category","value":"Analytics Tools · Web analytics"},{"label":"Alternatives","value":"Google Analytics is free but more complex. PostHog and Microsoft Clarity add product and behavior data."},{"label":"Website","value":"plausible.io"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'plausible';

UPDATE directory_tools SET
  description = 'PostHog is an all in one product analytics platform. It combines analytics, session replay, feature flags, A/B testing, and more, so you can understand how people use your product.',
  rating = 4.8,
  featured = false,
  pricing_summary = 'Free tier · Open-source',
  highlights = ARRAY['Track events and build funnels to see where users drop off', 'Watch session replays of real users', 'Roll out features with feature flags', 'Run A/B tests', 'Track errors and run surveys', 'Use AI to ask questions about your data']::text[],
  who_its_for = ARRAY['PostHog is built for startups and product teams, especially technical ones', 'It''s very generous for small teams']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'High monthly event volume increases storage or plan costs', 'Requires adding a tracking script or SDK to your site']::text[],
  quick_details = '[{"label":"Pricing Model","value":"PostHog has a big free tier every month, and you only pay for usage above that. They say most users stay on free."},{"label":"Deployment","value":"Open-source / Self-hosted or Cloud"},{"label":"Category","value":"Analytics Tools · Product analytics"},{"label":"Alternatives","value":"Compare it with Google Analytics for marketing data and Microsoft Clarity for free heatmaps."},{"label":"Website","value":"posthog.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'posthog';

UPDATE directory_tools SET
  description = 'PureMail sets up Google Workspace and Microsoft 365 mailboxes for teams using their own domains. It handles mailbox provisioning, domain records, and connections to supported email tools.',
  rating = 4.2,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Choose Google Workspace or Microsoft 365 mailboxes.', 'Have MX, SPF, DKIM, and DMARC records configured during setup.', 'Connect mailboxes to supported platforms such as Instantly, Smartlead, and lemlist.', 'Use a mailbox calculator to plan the number of inboxes your team needs.']::text[],
  who_its_for = ARRAY['Teams looking for email marketing', 'Marketers and builders comparing PureMail options']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'List growth increases monthly tier pricing', 'Deliverability depends on proper SPF, DKIM, and DMARC setup']::text[],
  quick_details = '[{"label":"Pricing Model","value":"PureMail charges per inbox. Check its official pricing page for current rates, domain requirements, and setup options."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Email Marketing"},{"label":"Website","value":"puremail.ai"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'puremail';

UPDATE directory_tools SET
  description = 'QuillBot is a writing tool best known for its paraphraser. It can rewrite your sentences in different styles, summarize long text, and check your grammar.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Paraphrase text in different tones and styles', 'Fix grammar and spelling', 'Summarize long articles', 'Check for plagiarism', 'Translate text', 'Use it in Chrome, Word, and on your phone']::text[],
  who_its_for = ARRAY['QuillBot is popular with students, writers, and non native English speakers who want to polish their writing']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Long-form copy benefits from human editing for brand voice', 'Per-seat pricing adds up for larger content teams']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free version with limits. QuillBot Premium removes limits and unlocks more modes."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Writing Tools · Editing"},{"label":"Alternatives","value":"Grammarly is the main alternative, and AI assistants like ChatGPT and Claude can rewrite text too."},{"label":"Website","value":"quillbot.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'quillbot';

UPDATE directory_tools SET
  description = 'Razorpay is one of India''s leading payment platforms. It lets Indian businesses accept payments online through UPI, cards, netbanking, and wallets, and it offers lots of other tools like payment links and subscriptions.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Accept UPI, cards, netbanking, and wallets', 'Create payment links and payment pages without code', 'Set up subscriptions and recurring payments', 'Accept international payments', 'Send bulk payouts to vendors and staff', 'Use RazorpayX for business banking']::text[],
  who_its_for = ARRAY['Razorpay is a top choice for Indian businesses, from small online sellers to large companies']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Per-transaction processing fees apply to every sale', 'Payout schedules and tax handling vary by country']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s no setup fee. Razorpay charges a percentage on each successful transaction, with different rates for different payment methods."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Payments and Selling · Payments"},{"label":"Alternatives","value":"Stripe is the main global option. Lemon Squeezy and Gumroad handle sales tax for digital products."},{"label":"Website","value":"razorpay.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'razorpay';

UPDATE directory_tools SET
  description = 'Relevance AI is a platform for building AI agents and AI teams that handle business tasks. You can set up agents for sales, support, and operations without writing code.',
  rating = 4.3,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Build AI agents with a no code builder', 'Automate sales outreach and lead research', 'Handle customer support tasks', 'Connect to 1,000+ apps', 'Set guardrails and keep humans in the loop']::text[],
  who_its_for = ARRAY['Relevance AI is aimed at businesses that want to deploy AI agents across teams, from startups to large companies']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Autonomous agents still need guardrails and human review', 'Token and API costs can grow on long multi-step runs']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan to get started. Paid plans add more actions, and there''s enterprise pricing for larger teams."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Agents · No-code agents"},{"label":"Alternatives","value":"Similar tools include Lindy, AutoGPT, and CrewAI."},{"label":"Website","value":"relevanceai.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'relevance-ai';

UPDATE directory_tools SET
  description = 'Replit is a platform for building and hosting apps in your browser. Its AI agent can build an app from a description, and Replit takes care of the code, the database, and putting it online.',
  rating = 4.6,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Describe an app and let Replit Agent build it', 'Edit code in a browser based editor', 'Add a database, login, and payments', 'Deploy your app with one click', 'Work with others on the same project']::text[],
  who_its_for = ARRAY['Replit suits beginners, founders, and anyone who wants to go from idea to live app quickly', 'Developers also use it for quick projects']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'AI-generated code still requires testing and security review', 'Heavy usage can hit fast-request or token quotas']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan to start. Paid plans give you more AI usage and better hosting."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Coding Tools · App builder"},{"label":"Alternatives","value":"Lovable and Bolt.new are close alternatives. Cursor suits developers who want more control."},{"label":"Website","value":"replit.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'replit';

UPDATE directory_tools SET
  description = 'Repostit takes a short video you already posted and shares it to your other social accounts for you. Connect TikTok, Instagram, YouTube and Facebook once, set a rule, and every new video you post on one platform gets picked up and published on the others, without watermarks. It''s built for people who make the video once and don''t want to upload it four times.',
  rating = 4.3,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Set up workflows that repost new videos from one platform to Instagram Reels, YouTube Shorts, Facebook Reels and TikTok', 'Repost your older videos too, so past content reaches new audiences', 'Resize videos to fit each platform and remove watermarks automatically', 'Plan posts on a content calendar', 'Back up your videos to your own Google Drive or Dropbox', 'Repurpose image carousels, and run it from ChatGPT or Claude with their plugin and connector']::text[],
  who_its_for = ARRAY['Repostit fits solo creators who grew on one platform and want to show up on the others, small businesses posting product videos, and agencies running many client accounts', 'It only publishes finished videos, it doesn''t make or edit them for you']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Platform API limits affect some analytics and auto-posting', 'Multiple brand workspaces cost extra on higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a 14-day free trial with no credit card. Paid plans start at $5 a month for 10 video posts, and the Starter, Influencer and Agency plans give unlimited automated posts for more accounts per platform, with cheaper yearly billing."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Social Media Tools"},{"label":"Alternatives","value":"Repurpose.io does a similar job of moving videos between platforms. If you mostly need a scheduler rather than automatic reposting, look at Buffer or Later."},{"label":"Website","value":"repostit.io"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'repostit';

UPDATE directory_tools SET
  description = 'Retell AI is a platform for building AI voice agents that answer and make phone calls. It focuses on natural sounding, low delay conversations that can book appointments and help customers.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Build voice agents for inbound and outbound calls', 'Book appointments and answer customer questions', 'Connect to your phone system and CRM', 'Transfer calls to a human when needed', 'Review calls with post call analysis', 'Run high volume call campaigns']::text[],
  who_its_for = ARRAY['Retell suits businesses and agencies building phone automation for support, sales, and scheduling']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Requires telephony/SIP configuration for live phone numbers', 'Latency and voice quality depend on network and LLM speed']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Retell charges per minute of calls, with free credits to start. Larger teams can get custom plans."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Voice Agents · Voice agent platform"},{"label":"Alternatives","value":"Compare it with Vapi, Synthflow, Bland, and ElevenLabs Agents."},{"label":"Website","value":"retellai.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'retell-ai';

UPDATE directory_tools SET
  description = 'Runway is an AI video platform for creators and filmmakers. You can generate video from text or images, edit footage with AI tools, and create effects that would normally take a lot of time.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Generate video clips from text or images', 'Edit and change existing video with AI', 'Remove backgrounds and objects from video', 'Generate and edit images and audio', 'Use the API to add Runway models to your own app', 'Work on the mobile app']::text[],
  who_its_for = ARRAY['Runway is popular with filmmakers, creative agencies, and creators who want high quality AI video and effects']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Video rendering consumes monthly minutes or credits quickly', 'Custom avatars and 4K exports require paid tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan with a small number of credits. Paid plans give you more credits, higher quality, and more features."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Video Tools · Text to video"},{"label":"Alternatives","value":"Other AI video tools include HeyGen, Synthesia, and Descript."},{"label":"Website","value":"runwayml.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'runway';

UPDATE directory_tools SET
  description = 'Semrush is an all in one marketing toolkit, best known for SEO. It helps you find keywords, check your rankings, audit your site, and see what your competitors are doing in search and ads. It now also tracks your brand in AI search.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Research keywords with volume and difficulty', 'Track your Google rankings over time', 'Audit your site for technical SEO issues', 'Spy on competitors'' keywords, backlinks, and ads', 'Track how your brand shows up in AI answers', 'Plan content and local SEO']::text[],
  who_its_for = ARRAY['Semrush is a staple for SEO specialists, agencies, and marketing teams that need lots of data in one place']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Search volume estimates vary across providers', 'Advanced reporting and team seats require higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Semrush is paid, with a free trial. You can also run a few searches each day on a free account."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"SEO Tools · All-in-one SEO"},{"label":"Alternatives","value":"Ahrefs is the closest match. Ubersuggest is cheaper, and Google Search Console is free."},{"label":"Website","value":"semrush.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'semrush';

UPDATE directory_tools SET
  description = 'Stripe is a payments platform used by millions of businesses around the world. It lets you accept cards and many other payment methods online, and offers tools for subscriptions, invoices, tax, and more.',
  rating = 4.9,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Accept cards, wallets like Apple Pay and Google Pay, and local payment methods', 'Use ready made checkout pages or build your own', 'Run subscriptions and recurring billing', 'Send invoices and payment links', 'Calculate and collect sales tax with Stripe Tax', 'Get paid in 135+ currencies']::text[],
  who_its_for = ARRAY['Stripe is great for online businesses, SaaS companies, and developers who want flexible payments', 'Its APIs and docs are known as some of the best around']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Per-transaction processing fees apply to every sale', 'Payout schedules and tax handling vary by country']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There are no setup or monthly fees on standard pricing. Stripe charges per successful transaction (in the US, 2.9% + 30 cents for domestic cards), and large businesses can get custom pricing."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Payments and Selling · Payments"},{"label":"Alternatives","value":"Razorpay is a strong option in India. Lemon Squeezy and Gumroad handle tax for digital sellers."},{"label":"Website","value":"stripe.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'stripe';

UPDATE directory_tools SET
  description = 'Synthesia is an AI video platform for businesses. You type a script, choose an AI avatar and voice, and get a professional video, no camera or studio needed. It supports 140+ languages.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Turn scripts or documents into avatar videos', 'Choose from many stock avatars or create your own', 'Dub videos into other languages', 'Add your brand colors, logos, and screen recordings', 'Create interactive videos with quizzes and branching', 'Track how people watch your videos']::text[],
  who_its_for = ARRAY['Synthesia is used a lot by training, HR, and sales teams that need to make lots of explainer and onboarding videos']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Video rendering consumes monthly minutes or credits quickly', 'Custom avatars and 4K exports require paid tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Synthesia is a paid tool with a free trial. Plans are based on video minutes and features, with enterprise plans for big teams."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Video Tools · AI avatars"},{"label":"Alternatives","value":"HeyGen is the main alternative for avatar videos."},{"label":"Website","value":"synthesia.io"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'synthesia';

UPDATE directory_tools SET
  description = 'Synthflow is a voice AI platform for automating phone calls. You build voice agents that can answer calls, book appointments, and qualify leads, and connect them to your phone system and business tools.',
  rating = 4.3,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Build voice agents for inbound and outbound calls', 'Book appointments and answer common questions', 'Connect to CRMs and calendars', 'Test agents before going live', 'Track performance and improve over time', 'Use it for many languages and use cases']::text[],
  who_its_for = ARRAY['Synthflow is aimed at businesses and agencies that handle lots of phone calls and want to automate the routine ones']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Requires telephony/SIP configuration for live phone numbers', 'Latency and voice quality depend on network and LLM speed']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Synthflow is paid, based on call minutes and plan level. Enterprise pricing is available for big teams."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Voice Agents · No-code voice agents"},{"label":"Alternatives","value":"Compare it with Retell AI, Vapi, Bland, and ElevenLabs Agents."},{"label":"Website","value":"synthflow.ai"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'synthflow-ai';

UPDATE directory_tools SET
  description = 'Tale is an open-source project workspace where teams and configured AI agents share tasks, files, context and discussions. Assign work, review deliverables and revisions, and inspect agent run history.',
  rating = 4.3,
  featured = false,
  pricing_summary = 'Free tier · Open-source',
  highlights = ARRAY['Shared workspace for teams and configured AI agents', 'Assign tasks, track deliverables, and inspect full agent run history', 'Persistent sandbox workspaces for agent execution', 'Documented REST API and authenticated MCP integration']::text[],
  who_its_for = ARRAY['Project and marketing teams coordinating human and AI-agent work', 'Developers self-hosting an MIT-licensed agent workspace', 'Teams wanting audit trails for agent tasks and files']::text[],
  limitations = ARRAY['Self-hosting requires managing your own server and model API keys', 'Workspace orchestrator rather than a standalone foundation model', 'Enterprise support requires a paid plan']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Free tier · Open-source"},{"label":"Deployment","value":"Open-source (MIT) self-hosted or Enterprise"},{"label":"Category","value":"AI Assistants"},{"label":"Website","value":"tale.dev"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'tale';

UPDATE directory_tools SET
  description = 'Tally is a form builder that works like writing a doc. You just start typing, add questions with a slash command, and you have a form. The free plan is very generous, with unlimited forms and responses.',
  rating = 4.8,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Build forms by typing, no drag and drop needed', 'Get unlimited forms and submissions on the free plan', 'Use conditional logic and hidden fields', 'Collect payments and file uploads', 'Connect to Notion, Google Sheets, Slack, and more', 'Customize the design to match your brand']::text[],
  who_its_for = ARRAY['Tally is perfect for creators, startups, and small businesses who want simple, good looking forms without paying']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Custom domains and removing branding require paid plans', 'Response limits apply on entry tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Tally''s free plan covers most needs. Tally Pro adds things like custom domains, removing Tally branding, and team features."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Forms and Surveys · Form builder"},{"label":"Alternatives","value":"Typeform and Jotform are the main alternatives."},{"label":"Website","value":"tally.so"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'tally';

UPDATE directory_tools SET
  description = 'Typeform makes forms and surveys that feel like a conversation. It shows one question at a time, which makes it more pleasant to fill in and often gets more people to finish.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Build forms, surveys, and quizzes with one question at a time', 'Use logic to ask the right follow up questions', 'Capture leads and send them to your CRM', 'Use AI to build forms and analyze answers', 'Connect to Slack, Mailchimp, HubSpot, and more', 'Start from lots of templates']::text[],
  who_its_for = ARRAY['Typeform is popular with marketers, HR teams, and researchers who want forms that look polished and get good completion rates']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Custom domains and removing branding require paid plans', 'Response limits apply on entry tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan with limited responses. Paid plans give you more responses and features."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Forms and Surveys · Form builder"},{"label":"Alternatives","value":"Tally is a cheaper option, and Jotform has the most templates."},{"label":"Website","value":"typeform.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'typeform';

UPDATE directory_tools SET
  description = 'Ubersuggest is an SEO tool from Neil Patel. It gives you keyword ideas, content ideas, and a site audit, and it''s known for being much cheaper than the big SEO tools.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Find keyword ideas with search volume and difficulty', 'See which keywords your competitors rank for', 'Run a site audit to find SEO problems', 'Track your rankings', 'Get content ideas based on what''s popular', 'Check backlinks']::text[],
  who_its_for = ARRAY['Ubersuggest is a good starting point for beginners, bloggers, and small businesses who want SEO data on a budget']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Search volume estimates vary across providers', 'Advanced reporting and team seats require higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"You get a few free searches each day. Paid plans give you more searches and features, and there''s a lifetime deal option."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"SEO Tools · Keyword research"},{"label":"Alternatives","value":"For more data, look at Ahrefs or Semrush. Google Search Console is free for your own site."},{"label":"Website","value":"neilpatel.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'ubersuggest';

UPDATE directory_tools SET
  description = 'The Unsplash API gives developers access to millions of free, high quality photos. You can search photos, show random images, and resize them on the fly in your own app.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Free API',
  highlights = ARRAY['Search millions of photos by keyword', 'Get random photos or curated collections', 'Resize and crop images through URL settings', 'Use official libraries for JavaScript, Ruby, PHP, and more', 'Credit photographers automatically']::text[],
  who_its_for = ARRAY['It''s great for developers building apps, websites, and tools that need nice photos', 'It''s also used inside tools like Figma and Squarespace']::text[],
  limitations = ARRAY['Free API tier enforces rate limits and daily/monthly quotas', 'Commercial or high-volume use requires upgrading to a paid tier', 'Requires developer integration via HTTP/REST']::text[],
  quick_details = '[{"label":"Pricing Model","value":"The API is free. You start with a demo rate limit and can apply for higher limits once your app is ready for production. Enterprise options are available for very high usage."},{"label":"Deployment","value":"REST API / Developer SDK"},{"label":"Category","value":"Free APIs · Stock photography"},{"label":"Alternatives","value":"Other free APIs include NewsAPI and OpenWeather."},{"label":"Website","value":"unsplash.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'unsplash-api';

UPDATE directory_tools SET
  description = 'Vapi is a developer platform for building voice agents. It gives you all the building blocks, like speech to text, AI models, and text to speech, and lets you plug in the providers you want.',
  rating = 4.4,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Build voice agents for phone and web calls', 'Choose your own AI model, voice, and transcriber', 'Connect agents to your tools with function calls', 'Make and take phone calls at scale', 'Monitor calls in real time', 'Test agents automatically before launch']::text[],
  who_its_for = ARRAY['Vapi is aimed at developers and companies building custom voice AI products', 'It''s more technical than no code voice tools']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Requires telephony/SIP configuration for live phone numbers', 'Latency and voice quality depend on network and LLM speed']::text[],
  quick_details = '[{"label":"Pricing Model","value":"Vapi charges per minute, plus whatever the AI and voice providers you choose cost. You get free credit to start."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"AI Voice Agents · Voice agent API"},{"label":"Alternatives","value":"Retell AI, Synthflow, and Bland are easier for non developers. ElevenLabs Agents is strong on voice quality."},{"label":"Website","value":"vapi.ai"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'vapi';

UPDATE directory_tools SET
  description = 'Webflow is a website builder that gives designers full control without code. You design visually, and Webflow turns it into clean, fast code with hosting and a built in CMS.',
  rating = 4.8,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Design custom websites visually', 'Manage blog posts and other content with the CMS', 'Add animations and interactions', 'Optimize your site for search and AI answers', 'Let marketers edit pages without breaking the design', 'Use AI to build and update pages']::text[],
  who_its_for = ARRAY['Webflow is popular with designers, agencies, and marketing teams that want custom sites they can manage themselves']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Custom domains and CMS items require paid hosting plans', 'Exporting full dynamic sites away from the platform is limited']::text[],
  quick_details = '[{"label":"Pricing Model","value":"You can build for free on a webflow.io domain. Site plans add a custom domain and hosting, and workspace plans are for teams."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Website Builders · Visual builder"},{"label":"Alternatives","value":"Framer is a close alternative, Carrd is great for one page sites, and WordPress gives you full ownership."},{"label":"Website","value":"webflow.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'webflow';

UPDATE directory_tools SET
  description = 'WordPress is free, open source software that powers a big chunk of the web. You can use it to build almost any kind of site, from a simple blog to an online store, with thousands of themes and plugins.',
  rating = 4.8,
  featured = false,
  pricing_summary = 'Open-source · Self-hosted',
  highlights = ARRAY['Build a blog, business site, or online store', 'Edit pages with the block editor', 'Pick from thousands of free and paid themes', 'Add features with 60,000+ plugins', 'Sell products with WooCommerce', 'Own your site and your content fully']::text[],
  who_its_for = ARRAY['WordPress suits almost anyone, from bloggers to big companies', 'You''ll need to set up hosting, and it takes some upkeep, but you get a lot of freedom']::text[],
  limitations = ARRAY['Self-managed setup or community support depending on hosting', 'Custom domains and CMS items require paid hosting plans', 'Exporting full dynamic sites away from the platform is limited']::text[],
  quick_details = '[{"label":"Pricing Model","value":"WordPress itself is free. You pay for hosting, a domain, and any premium themes or plugins you choose."},{"label":"Deployment","value":"Open-source / Self-hosted or Cloud"},{"label":"Category","value":"Website Builders · CMS"},{"label":"Alternatives","value":"If you''d rather not manage hosting, look at Webflow, Framer, or Carrd."},{"label":"Website","value":"wordpress.org"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'wordpress';

UPDATE directory_tools SET
  description = 'Zapier is the best known no code automation tool. It connects thousands of apps so that when something happens in one, Zapier does something in another. Each automation is called a "Zap."',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Paid',
  highlights = ARRAY['Connect thousands of apps without code', 'Build multi step automations with filters and paths', 'Add AI steps to your workflows', 'Build simple tables, forms, and chatbots', 'Start from thousands of templates']::text[],
  who_its_for = ARRAY['Zapier is great for anyone who wants to stop copying data between apps, from solo founders to big teams', 'It''s easy to start with']::text[],
  limitations = ARRAY['No permanent free plan; requires a paid subscription after trial', 'Per-seat or usage upgrades add cost as teams scale', 'Switching away later requires exporting workflows or data']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan for simple automations. Paid plans are based on how many tasks you run each month and add multi step Zaps."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Paid Tools · Automation"},{"label":"Alternatives","value":"Make is often cheaper for complex flows. n8n and Activepieces can be self-hosted."},{"label":"Website","value":"zapier.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'zapier';

UPDATE directory_tools SET
  description = 'Zoho CRM is a full featured CRM from Zoho, a company with a huge suite of business apps. It helps you manage leads, contacts, and deals, and comes with automation and an AI assistant called Zia.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Manage leads, contacts, and deals', 'Automate sales tasks and follow ups', 'Get AI predictions and suggestions from Zia', 'Track emails, calls, and meetings', 'Build custom reports and dashboards', 'Connect with other Zoho apps like Desk and Campaigns']::text[],
  who_its_for = ARRAY['Zoho CRM fits small and mid sized businesses that want lots of features at a lower price', 'It''s very customizable']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Initial pipeline and contact migration takes setup time', 'Advanced automation and reporting sit on higher tiers']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan for a few users. Paid plans are priced per user and come with a free trial."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"CRMs · Sales CRM"},{"label":"Alternatives","value":"Compare it with HubSpot CRM, Pipedrive, and Keap."},{"label":"Website","value":"zoho.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'zoho-crm';

UPDATE directory_tools SET
  description = 'beehiiv is a newsletter platform made for growth. It was started by early Morning Brew team members, and it gives you the tools to write, grow, and earn from your newsletter in one place.',
  rating = 4.7,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Write and send newsletters with a clean editor', 'Build a website for your newsletter', 'Grow with a referral program and recommendations', 'Earn through the ad network, paid subscriptions, and digital products', 'Run podcasts and communities too', 'See detailed stats on opens, clicks, and growth']::text[],
  who_its_for = ARRAY['beehiiv is great for creators and media companies who treat their newsletter like a business']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'List growth increases monthly tier pricing', 'Deliverability depends on proper SPF, DKIM, and DMARC setup']::text[],
  quick_details = '[{"label":"Pricing Model","value":"There''s a free plan for smaller lists. Paid plans add monetization and growth tools as your list grows."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Email Marketing · Newsletter"},{"label":"Alternatives","value":"Kit, MailerLite, and Mailchimp are other email platforms for creators and businesses."},{"label":"Website","value":"beehiiv.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'beehiiv';

UPDATE directory_tools SET
  description = 'n8n is a workflow automation tool you can host yourself. It has a visual editor like Zapier or Make, but you can drop into JavaScript or Python whenever you need to. It''s popular for building AI agents and automations that connect lots of apps.',
  rating = 4.9,
  featured = true,
  pricing_summary = 'Open-source · Self-hosted',
  highlights = ARRAY['Build automations visually with 1,500+ integrations', 'Write custom code inside any step', 'Build AI agents that use tools and your own data', 'Self-host it with Docker to keep data on your server', 'Use the cloud version if you''d rather not run a server']::text[],
  who_its_for = ARRAY['n8n is great for tech savvy marketers, developers, and agencies who want powerful automations without paying per task', 'Self-hosting makes it very cheap at high volume']::text[],
  limitations = ARRAY['Steeper learning curve for non-technical users', 'Self-hosting requires managing server updates and backups', 'Cloud plans bill by workflow execution volume']::text[],
  quick_details = '[{"label":"Pricing Model","value":"The self-hosted community edition is free (it uses a \"fair code\" license). n8n Cloud and enterprise plans are paid."},{"label":"Deployment","value":"Self-hosted (Docker/npm) or n8n Cloud"},{"label":"Category","value":"Open Source Tools · Automation"},{"label":"Alternatives","value":"Make and Zapier are hosted alternatives. Activepieces is another open source option."},{"label":"Website","value":"github.com"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'n8n';

UPDATE directory_tools SET
  description = 'remove.bg removes the background from any image in a few seconds. You upload a photo, and it cuts out the subject automatically, giving you a transparent background to use anywhere.',
  rating = 4.5,
  featured = false,
  pricing_summary = 'Freemium',
  highlights = ARRAY['Remove backgrounds automatically', 'Add new backgrounds or colors', 'Process lots of images at once', 'Use the API to remove backgrounds in your own app', 'Use plugins for Figma and Photoshop']::text[],
  who_its_for = ARRAY['It''s great for online sellers, designers, and marketers who need clean product photos and graphics']::text[],
  limitations = ARRAY['Free tier limits volume, seats, or advanced features', 'Browser-based workflows can lag on very large files', 'Shared team libraries and exports sit on paid plans']::text[],
  quick_details = '[{"label":"Pricing Model","value":"You can remove backgrounds for free in preview quality. Credits or a subscription give you full resolution downloads."},{"label":"Deployment","value":"Cloud web platform"},{"label":"Category","value":"Design Tools · Background removal"},{"label":"Alternatives","value":"Canva Pro has a background remover built in, and Photopea has one too."},{"label":"Website","value":"remove.bg"},{"label":"Last Verified","value":"Verified Dec 2026"}]'::jsonb,
  verified_at = COALESCE(verified_at, now()),
  updated_at = now()
WHERE slug = 'remove-bg';
