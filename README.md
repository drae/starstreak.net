# starstreak.net

The home page for starstreak.net: the star, sitting there, doing the odd thing now and then.

A static [Astro](https://astro.build/) site served by Cloudflare Workers as static assets (there is no Worker script).

## Tooling

Node is pinned in `.node-version` and pnpm in `package.json` (`packageManager`), which is what Cloudflare builds
with. `mise.toml` reads the same Node version and pins pnpm to match, so with [mise](https://mise.jdx.dev/) you get the
right versions automatically. It also puts `node_modules/.bin` on the path, so the project's own CLIs (`wrangler`,
`astro`) run by name. pnpm's own settings, such as which packages may run install scripts, are in
`pnpm-workspace.yaml`. pnpm refuses packages published less than a day ago, so a fresh release may need a day before it
installs.

- `pnpm install`, then `pnpm dev` for the dev server.
- `pnpm build` type checks (`astro check`) and builds into `dist/`.
- `pnpm preview` builds and serves the result with `wrangler dev`, as Cloudflare will serve it.
- `pnpm lint`, `pnpm format` and `pnpm format:check`.

Renovate (`.github/renovate.json5`) groups minor and patch updates into one PR, and merges dev tool updates by itself
once the Checks workflow (build, lint, format check) passes on the PR. Breaking updates of the key packages (Node, pnpm,
Astro, three, TypeScript and ESLint, wrangler) come as draft PRs with what to check before merging.

## The star

`src/components/SeasonalStar.astro` puts the star in a scene for the date: one for each season, and others for Easter,
Halloween, Bonfire Night, Christmas, Midwinter, New Year, Midsummer and St David's, St Patrick's, St George's and St
Andrew's days. The star shows on its own first, then the scene fades in, stays a minute and a half, fades out and comes
back after a rest. Now and then the star does something by itself: it tilts, breathes, ripples, flips its arms, taps
them round or passes them round clockwise, and whatever is on it responds. The small menu at the bottom right shows the
other scenes out of season, a single scene's events or the star's moves one after another, or a tour of them all.

The scenes are drawn by a three.js engine (`src/seasons/engine.ts`) that loads after the page first paints and
takes over once it has drawn. Each scene has its own file in `src/seasons/scenes/` (its name, dates, events and
colours), what the scenes are made of (snow, flowers, rain, fireworks, the sleigh, the ground and so on) is in
`src/seasons/elements/`, the star's pieces and moves are in `src/seasons/star/`,
what plays when is in `src/seasons/sequence.ts`, and small maths shared with the /john card is in
`src/lib/util.ts`. The paint
splatter move's data (`public/splat.png`, `public/splat.json`) is made by `node scripts/make-splat.mjs`, and the favicons
by `node scripts/make-favicons.mjs`. Phones and small machines start at a lighter
quality, and the engine drops a level itself if frames are slow. `?q=high`, `?q=mid` or `?q=low` fixes the level, and
the console says which one runs and why.

`src/components/IdleStar.astro` is the plain SVG star underneath: six pieces of the splash image (`public/splash.jpg`),
each clipped to one part of the logo. It shows from first paint: frosted like the 3D star while the engine loads (so the
hand-over doesn't show), and plain for visitors who ask for reduced motion or have no WebGL. Every 20 to 60 seconds it
plays one of five animations: a shooting star, the paint swirling inside the outline, the points bursting apart, a
paint drip, or sparkles. Nothing plays while the tab is hidden or for visitors who ask for reduced
motion. Add `#idle-demo` to the URL to see them every few seconds.

The images in `public/` other than the splash are linked to from elsewhere, so keep their names.

## Deployment

`wrangler.jsonc` holds the Worker's settings. `public/_headers` tells Cloudflare to let browsers cache the hashed files under `/_astro` for a
year. Cloudflare builds and deploys on every push to `main` (Workers Builds,
connected to this repository): build command `pnpm build`, deploy command `pnpm exec wrangler deploy`. `pnpm run deploy`
(not `pnpm deploy`, which is a pnpm command of its own) does the same by hand.
