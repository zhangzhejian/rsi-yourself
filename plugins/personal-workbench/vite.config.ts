import {defineConfig} from 'vite';
export default defineConfig({resolve:{alias:{'react-native':'react-native-web','@getpaseo/plugin/client/ui':new URL('./preview/ui-sdk.tsx',import.meta.url).pathname,'@getpaseo/plugin/client':new URL('./preview/fleet-sdk.ts',import.meta.url).pathname}},esbuild:{jsx:'automatic'},build:{outDir:'dist'}});
