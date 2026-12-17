// ESLint flat config. Formatting is Prettier's job (pnpm format); eslint-config-prettier switches off rules that
// would fight it.
import { defineConfig } from 'eslint/config';
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default defineConfig(
    {
        ignores: ['dist/', '.astro/', 'node_modules/', 'public/', '.wrangler/'],
    },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    ...astro.configs.recommended,
    {
        languageOptions: {
            globals: { ...globals.browser, ...globals.node },
        },
    },
    prettier,
);
