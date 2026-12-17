import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
    site: 'https://www.starstreak.net/',
    trailingSlash: 'never',
    build: { format: 'file' },
});
