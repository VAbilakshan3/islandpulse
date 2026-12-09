import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({mode}) => {
  const env = {...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env};
  const key=env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if(key && !key.startsWith('sb_publishable_')) {
    let role;
    try { role=JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString('utf8')).role; } catch { /* Reject malformed keys below. */ }
    if(role!=='anon')throw new Error('Use only the Supabase publishable key or legacy anon key');
  }
  const base = '/' + (env.VITE_BASE_PATH || '').split('/').filter(Boolean).join('/');
  return {
    base: base === '/' ? '/' : base + '/',
    build:{rollupOptions:{output:{manualChunks(id){
      if(id.includes('/node_modules/@supabase/'))return 'supabase';
      if(id.includes('/node_modules/react-dom/')||id.includes('/node_modules/react/')||id.includes('/node_modules/scheduler/'))return 'react';
    }}}},
    plugins: [react(), tailwind(), VitePWA({
      registerType:'autoUpdate',
      includeAssets:['logo.svg','icon-192.png','icon-512.png'],
      manifest:{name:'IslandPulse Maldives',short_name:'IslandPulse',theme_color:'#071f31',background_color:'#071f31',display:'standalone',icons:[
        {src:'icon-192.png',sizes:'192x192',type:'image/png'},
        {src:'icon-512.png',sizes:'512x512',type:'image/png',purpose:'any maskable'}
      ]},
      workbox:{navigateFallback:'index.html',navigateFallbackDenylist:[/\/admin(?:\/|$)/],globPatterns:['**/*.{js,css,html,png,jpg,svg,woff2,webp}'],maximumFileSizeToCacheInBytes:3000000}
    })],
  };
});
