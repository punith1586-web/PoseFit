import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor config for offline SPA build.
 * `bun run build` emits static assets to `dist/` — Capacitor copies them
 * into the APK, so the app runs entirely from bundled files.
 * Supabase (auth/data) is still reached over HTTPS at runtime.
 */
const config: CapacitorConfig = {
  appId: 'app.lovable.posefit',
  appName: 'PoseFit',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
