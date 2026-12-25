import {defineConfig} from 'vite';
import {resolve} from 'node:path';
import {execSync} from 'node:child_process';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
/** `npx vite build -c vite.static.config.ts`: the game as plain files in dist-static, playable from any folder of any host. */
const commit=(()=>{try{return execSync('git rev-parse --short HEAD').toString().trim();}catch{return 'dev';}})();
export default defineConfig({
 root:resolve(__dirname,'static'),base:'./',publicDir:resolve(__dirname,'public'),
 resolve:{alias:{'@':resolve(__dirname,'src')}},
 define:{__HW_BUILD_COMMIT__:JSON.stringify(commit),__HW_BUILD_TIME__:JSON.stringify(new Date().toISOString())},
 worker:{format:'es',rollupOptions:{output:{entryFileNames:'assets/[name].js',chunkFileNames:'assets/[name].js'}}},
 plugins:[{name:'files-beside-the-page',enforce:'pre',transform(code,id){if(!/[\\/]src[\\/].*\.tsx?$/.test(id))return;const out=code.replace(/(['"`])\/(audio|hearth|peoples|sandbox|fonts)\//g,'$1./$2/');return out===code?undefined:{code:out,map:null};}},react(),tailwindcss()],
 build:{outDir:resolve(__dirname,'dist-static'),emptyOutDir:true,sourcemap:false,chunkSizeWarningLimit:9000,rollupOptions:{input:[resolve(__dirname,'static/index.html'),resolve(__dirname,'static/full.html')],output:{entryFileNames:'assets/[name].js',chunkFileNames:'assets/[name].js',assetFileNames:'assets/[name][extname]'}}},
});
