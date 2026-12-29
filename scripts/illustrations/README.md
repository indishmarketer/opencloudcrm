# Site illustrations: style guide and how to make new ones

Every illustration on the site (homepage cards, blog featured images, course
covers, the free-guide popup) is **drawn in code**. Each one is an SVG built
from a small shared kit, then rendered to WebP with `sharp`. Use this file
to make new images that match, whether you are a person, Claude, or another
AI.

![Examples of the style](./examples.webp)

## The look

Flat, friendly, "product UI as illustration". It is close in spirit to
Gumroad's marketing art: drawings of interfaces, not screenshots.

- **Thick navy outlines** (`#0e1b2e`, 4 to 5px) on every shape.
- **Hard offset shadows**: a solid navy copy of the shape, shifted about
  10px down and right. No blur, no gradients on objects.
- **Rounded everything**: cards ~18px radius, pills fully round.
- **Bright, flat palette** (from `kit.mjs`):

  | Name | Hex | Use |
  |---|---|---|
  | ink | `#0e1b2e` | outlines, text, dark UI (terminals) |
  | blue | `#2667cf` | buttons, highlights (the site accent) |
  | sky | `#8ec5ff` | screens, avatars, soft fills |
  | sun | `#ffd84d` | stickers, coins, sparkles |
  | pink | `#ff9ecf` | stickers, avatars |
  | mint | `#7fe0b8` | success, checks, chat bubbles |
  | red | `#ff6b5e` | "crossed out", warnings, window dots |
  | grey / pale | `#b8c6d9` / `#e4ebf4` | placeholder text bars |

- **Tile backgrounds** are one of four pale tints: sky `#dcecfd`, sun
  `#fff1bf`, pink `#ffe1ef` or mint `#d6f5e8`. Each gets a few soft white
  clouds (`bgCloud`), since the site's theme is a morning sky.
- **Text** is Inter (falls back to Segoe UI/Arial), heavy (800). Keep it short:
  a sticker says 1 to 3 words, a headline says 2 to 3 short lines.
- **Text inside the drawn UI is fake**: grey and navy bars stand in for words.
  Real words appear only on stickers, labels and headlines.
- **Life**: tilted pill stickers ("40 features", "$99/seat", "free forever"),
  four-point sparkles, coins, check badges.

### Every picture must say the thing

The picture shows the *specific point* of its card or post. It is never
generic "tech". Good examples from the site:

- "A CRM priced like a sales team uses it" shows a contact card next to a
  "10 seats" plan with "you use 1".
- "Billed on list size" shows one envelope ("1 email sent") next to a bar
  chart climbing to "Bill: $$$".
- "Coolify vs Dokploy" shows two cards with a VS badge.
- "Claude Code lessons" shows a terminal running `> plan, build, verify`
  with green check lines.

### The owner rejected these, so never use them

- Generic AI tech collages: glowing servers, floating dashboards, random
  charts, laptops, "amber glow" renders.
- Brown, beige or "chocolatey" colours anywhere. The brand is sky blue.
- Purple-branded art, italic headline text, grid backgrounds.
- Fake product *screenshots*. Real screenshots only appear inside blog posts,
  next to the sentence they illustrate.
- Third-party logos drawn into covers. Use a letter in a circle instead (see `M.vs`).

## The scripts

| Script | Makes | Output |
|---|---|---|
| `kit.mjs` | shared palette and primitives (`box`, `circle`, `text`, `tag`, `browser`, `bar`, `sparkle`, `coin`, `avatar`, `star`, `check`, `bgCloud`, `svg`) | - |
| `build-home.mjs` | the 9 homepage card images (1200x650) | `public/illustrations/home/` |
| `build-blog.mjs` | one featured image per blog post (1200x650) | a scratch folder (copy results to `public/illustrations/blog/`) |
| `build-courses.mjs` | course covers (1200x650) | `public/illustrations/courses/` |
| `build-guide.mjs` | free-guide popup panel (800x1400) and phone banner (1200x420) | `public/illustrations/guide/` |

Run any of them with `node scripts/illustrations/<script>.mjs` from the repo
root. Each render is 12 to 35 KB.

## Making a featured image for a new blog post

1. **Add an entry** to the `POSTS` map in `build-blog.mjs`:

   ```js
   "my-new-post-slug": [["Short headline", "on two lines"], M.terminal("do the thing", ["step done", "it works"])],
   ```

   - Keep the headline to 2 or 3 short lines (about 15 characters each).
   - Pick the subject picture that matches the post. The available pictures
     are `M.vs(a, b)`, `M.video(sticker)`, `M.terminal(cmd, lines)`,
     `M.phone()`, `M.repos()`, `M.leads()`, `M.server()`, `M.chat()`,
     `M.voice()`, `M.profiles()`, `M.money(symbol)`, `M.review(verdict)`,
     `M.utm()`, `M.googleReviews()`, `M.agents()`, `M.pipeline()`,
     `M.people()`, `M.doc(sticker)`, `M.list(n)`, `M.builder()` and
     `M.clip()`. If none fits, add a new one to `M` in the same style.
   - The category sticker and tile colour come from the post's category
     (the `CATEGORY` map).
2. **Render it**: the script reads pipe-separated `slug|category` rows (one
   per post, from the `blog_posts` table) from the file named by the
   `POSTS_FILE` env var. To render one post only, pass its slug:
   `node scripts/illustrations/build-blog.mjs my-new-post-slug`.
3. **Look at it** before shipping. Open the WebP, check the text fits and the
   picture makes sense.
4. **Ship it**: copy the file to `public/illustrations/blog/<slug>.webp`, then
   commit, push and deploy.
5. **Point the post at it**: set `feature_image` and `og_image` to
   `https://www.indishmarketer.com/illustrations/blog/<slug>.webp`, using
   `update_blog_post`, which keeps any field you leave out. Only do this once
   the file returns HTTP 200 on the live site.

## If you cannot run the scripts

Draw the SVG by hand with the same rules, or give an image model this brief
and then check the result against `examples.webp`:

> Flat vector illustration, 1200x650, pale sky-blue background with a few soft
> white clouds. A simple, friendly drawing of [the post's subject as a UI
> element, for example "a chat window with green reply bubbles"], with thick
> dark navy outlines (#0e1b2e), hard offset navy shadows (no blur), rounded
> corners, and flat fills in sky blue #8ec5ff, sunny yellow #ffd84d, pink
> #ff9ecf and mint #7fe0b8. One or two tilted pill-shaped stickers with
> 1 to 3 words. Placeholder text shown as grey bars. Gumroad-like playful
> product-marketing style. No gradients, no glow, no photos, no real logos,
> no brown or purple.

Drawing it in code is preferred: it matches exactly, costs nothing, and
renders in milliseconds.
