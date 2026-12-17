# starstreak.net

The home page for starstreak.net: the star, sitting there, doing the odd thing now and then.

A static [Astro](https://astro.build/) site served by Cloudflare Workers as static assets (there is no Worker script).

## Tooling

Node, pnpm and wrangler are pinned in `mise.toml`, so with [mise](https://mise.jdx.dev/) you get the right versions
automatically. Cloudflare's build image doesn't read `mise.toml`, so the Node version is also in `.node-version`: keep
the two in step.

- `pnpm install`, then `pnpm dev` for the dev server.
- `pnpm build` type checks (`astro check`) and builds into `dist/`.
- `pnpm preview` builds and serves the result with `wrangler dev`, as Cloudflare will serve it.
- `pnpm lint`, `pnpm format` and `pnpm format:check`.

## The star

`src/components/IdleStar.astro` draws the star as six pieces of the splash image (`public/splash.jpg`), each clipped to
one part of the logo, so it can animate them. Every 20 to 60 seconds it plays one of five animations: a shooting star,
the paint swirling inside the outline, the points bursting apart, a paint drip, or sparkles. Nothing plays while the
tab is hidden or for visitors who ask for reduced motion. Add `#idle-demo` to the URL to see them every few seconds.

The images in `public/` other than the splash are linked to from elsewhere, so keep their names.

## Deployment

`wrangler.jsonc` holds the Worker's settings. Cloudflare builds and deploys on every push to `master` (Workers Builds,
connected to this repository): build command `pnpm build`, deploy command `pnpm exec wrangler deploy`. `pnpm run deploy`
(not `pnpm deploy`, which is a pnpm command of its own) does the same by hand.
