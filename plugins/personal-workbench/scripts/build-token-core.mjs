import {build} from 'esbuild';
await build({entryPoints:['vendor/token-core/entry.ts'],outfile:'server/vendor/token-core.js',bundle:true,platform:'node',format:'esm',packages:'external',target:'es2022',banner:{js:'// Derived from Agent Observatory, Copyright (c) 2026 contributors. MIT license: ./LICENSE'}});
