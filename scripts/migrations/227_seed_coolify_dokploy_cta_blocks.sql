-- One-time data seed: migrates the 4 hand-copy-pasted CTA cards already
-- live in the "coolify-vs-dokploy" blog post into the new blog_cta_blocks
-- table (see 226_blog_cta_blocks.sql), so they become editable as
-- structured fields instead of raw HTML. The post's own html is updated
-- separately to reference these ids via `<div data-cta-block="ID"></div>`.
INSERT INTO blog_cta_blocks (id, name, heading_plain, heading_accent, subheading, disclosure, buttons) VALUES
(
  '7d40f168-d378-4fb2-bf23-84e0c283a2bb',
  'Coolify vs Dokploy - CTA 1 (intro, after video)',
  'Want to run this test on', 'your own VPS?', 'Here''s where I got mine.',
  'Referral links. I may earn a commission if you sign up, at no extra cost to you.',
  '[
    {"label":"Try Hostinger VPS","href":"https://www.hostinger.com/in/cart?product=vps%3Avps_kvm_2&period=24&referral_type=cart_link&REFERRALCODE=1SHUBHO63&referral_id=01a24769-d315-70ee-9e59-a7697bca5aef","iconUrl":"https://images.indishmarketer.com/2026/12/296a9414-e6d5-4951-a453-fbe659e24702.webp","style":"gradient","colorFrom":"#7c3aed","colorTo":"#4c1d95","borderColor":"#2563eb","textColor":"#1b1a17"},
    {"label":"Try Vultr VPS","href":"https://www.vultr.com/?ref=9937337","iconUrl":"https://images.indishmarketer.com/2026/12/2bdbdea7-ed50-4423-bd9d-af91d906f0f4.webp","style":"outline","colorFrom":"#7c3aed","colorTo":"#4c1d95","borderColor":"#2563eb","textColor":"#1b1a17"}
  ]'::jsonb
),
(
  '67245f4c-b2f1-4044-a840-5d1e1ee757f9',
  'Coolify vs Dokploy - CTA 2 (after Installing section)',
  'Want to try this on', 'your own VPS?', 'Both platforms have a one-click template waiting for you.',
  'Referral links. I may earn a commission if you sign up, at no extra cost to you.',
  '[
    {"label":"Try Hostinger VPS","href":"https://www.hostinger.com/in/cart?product=vps%3Avps_kvm_2&period=24&referral_type=cart_link&REFERRALCODE=1SHUBHO63&referral_id=01a24769-d315-70ee-9e59-a7697bca5aef","iconUrl":"https://images.indishmarketer.com/2026/12/296a9414-e6d5-4951-a453-fbe659e24702.webp","style":"gradient","colorFrom":"#7c3aed","colorTo":"#4c1d95","borderColor":"#2563eb","textColor":"#1b1a17"},
    {"label":"Try Vultr VPS","href":"https://www.vultr.com/?ref=9937337","iconUrl":"https://images.indishmarketer.com/2026/12/2bdbdea7-ed50-4423-bd9d-af91d906f0f4.webp","style":"outline","colorFrom":"#7c3aed","colorTo":"#4c1d95","borderColor":"#2563eb","textColor":"#1b1a17"}
  ]'::jsonb
),
(
  '185603f0-ea52-437e-b3d6-deb8d93240bc',
  'Coolify vs Dokploy - CTA 3 (after "which one did I pick")',
  'Ready to set up', 'your own VPS?', 'Here''s where I''d start if I were you.',
  'Referral links. I may earn a commission if you sign up, at no extra cost to you.',
  '[
    {"label":"Try Hostinger VPS","href":"https://www.hostinger.com/in/cart?product=vps%3Avps_kvm_2&period=24&referral_type=cart_link&REFERRALCODE=1SHUBHO63&referral_id=01a24769-d315-70ee-9e59-a7697bca5aef","iconUrl":"https://images.indishmarketer.com/2026/12/296a9414-e6d5-4951-a453-fbe659e24702.webp","style":"gradient","colorFrom":"#7c3aed","colorTo":"#4c1d95","borderColor":"#2563eb","textColor":"#1b1a17"},
    {"label":"Try Vultr VPS","href":"https://www.vultr.com/?ref=9937337","iconUrl":"https://images.indishmarketer.com/2026/12/2bdbdea7-ed50-4423-bd9d-af91d906f0f4.webp","style":"outline","colorFrom":"#7c3aed","colorTo":"#4c1d95","borderColor":"#2563eb","textColor":"#1b1a17"}
  ]'::jsonb
),
(
  '3b9d4ddd-09ba-4578-97b0-86623422cbce',
  'Coolify vs Dokploy - CTA 4 (end of post)',
  'Want to get', 'your own VPS', 'and try this yourself? Here''s where I''d go first.',
  'Referral links. I may earn a commission if you sign up, at no extra cost to you.',
  '[
    {"label":"Try Hostinger VPS","href":"https://www.hostinger.com/in/cart?product=vps%3Avps_kvm_2&period=24&referral_type=cart_link&REFERRALCODE=1SHUBHO63&referral_id=01a24769-d315-70ee-9e59-a7697bca5aef","iconUrl":"https://images.indishmarketer.com/2026/12/296a9414-e6d5-4951-a453-fbe659e24702.webp","style":"gradient","colorFrom":"#7c3aed","colorTo":"#4c1d95","borderColor":"#2563eb","textColor":"#1b1a17"},
    {"label":"Try Vultr VPS","href":"https://www.vultr.com/?ref=9937337","iconUrl":"https://images.indishmarketer.com/2026/12/2bdbdea7-ed50-4423-bd9d-af91d906f0f4.webp","style":"outline","colorFrom":"#7c3aed","colorTo":"#4c1d95","borderColor":"#2563eb","textColor":"#1b1a17"}
  ]'::jsonb
);
