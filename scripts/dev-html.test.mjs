import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

// The dev server prefixes each app's base to root URLs in index.html, so a URL
// that already carries the base is requested from /<app>/<app>/.
for (const app of ['hub', 'folio', 'acta', 'virtus', 'dictum', 'aurum']) {
  test(`${app}: the dev server serves the startup scripts from the base path once`, async () => {
    const root = fileURLToPath(new URL(`../apps/${app}`, import.meta.url))
    const server = await createServer({
      root,
      configFile: `${root}/vite.config.ts`,
      logLevel: 'silent',
      server: { middlewareMode: true, ws: false },
    })
    try {
      const html = await server.transformIndexHtml('/index.html', readFileSync(`${root}/index.html`, 'utf8'))
      const { base } = server.config
      for (const script of ['accent-init.js', 'locale-init.js']) {
        assert.ok(html.includes(`src="${base}${script}"`), `${script} is not served from ${base}`)
      }
    } finally {
      await server.close()
    }
  })
}
