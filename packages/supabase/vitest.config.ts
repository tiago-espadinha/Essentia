import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'jsdom',
    // Node 25+ ships its own localStorage global, which hides jsdom's.
    execArgv: ['--no-experimental-webstorage'],
    // jsdom renders and axe runs slow down sharply on a loaded machine; 5 s was too tight.
    testTimeout: 15_000,
  },
})
