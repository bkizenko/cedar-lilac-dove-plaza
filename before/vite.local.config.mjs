import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';

export default defineConfig({
  plugins:[tailwindcss(),react()],
  resolve:{tsconfigPaths:true},
  define:{
    __HW_BUILD_COMMIT__:JSON.stringify(execFileSync('git',['rev-parse','--short','HEAD'],{encoding:'utf8'}).trim()),
    __HW_BUILD_TIME__:JSON.stringify(new Date().toISOString()),
    __HW_LOCAL_RELEASE__:JSON.stringify(process.env.HW_LOCAL_RELEASE||'')
  },
  build:{
    outDir:process.env.HW_LOCAL_STATIC || '.play/client-build',
    emptyOutDir:true,
    rollupOptions:{input:resolve('local-play.html')},
  }
});
