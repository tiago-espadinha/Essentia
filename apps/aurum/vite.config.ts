import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { suitePwa } from '../../scripts/pwa.ts'

export default defineConfig({
  base: '/merces/',
  plugins: [react(), suitePwa('Merces', 'Merces · Your Money · Essentia')],
  server: { port: 5105, strictPort: true },
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/ }] } },
    },
  },
  test: {
    environment: 'jsdom',
    // Node 25+ ships its own localStorage global, which hides jsdom's.
    execArgv: ['--no-experimental-webstorage'],
    // jsdom renders and axe runs slow down sharply on a loaded machine; 5 s was too tight.
    testTimeout: 15_000,
    // Far from UTC, so a date keyed with toISOString lands on the wrong day; and
    // no Supabase project, whatever the local env file holds, so tests stay offline.
    env: { TZ: 'Pacific/Auckland', VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
  },
})
