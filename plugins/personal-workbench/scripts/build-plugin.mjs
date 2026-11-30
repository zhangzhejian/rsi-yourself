import {build} from 'esbuild';
await Promise.all(['client','server'].map(side=>build({entryPoints:[`index.${side}.${side==='client'?'tsx':'ts'}`],outfile:`dist/plugin-${side}.js`,bundle:true,format:'esm',platform:side==='client'?'browser':'node',packages:'external',jsx:'automatic',target:'es2022'})));
console.log('Plugin client and server bundles compiled; dependencies provided by Paseo.');
