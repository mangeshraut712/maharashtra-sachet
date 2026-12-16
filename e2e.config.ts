import type { E2EConfig } from 'e2e'
import { web } from '@e2e-dev/web'

const app = {
  url: 'http://127.0.0.1:0',
  readyUrl: 'http://127.0.0.1:{port}/api/meta',
  environment: 'test' as const,
  command: {
    executable: 'node', args: ['test/browser-server.mjs'],
    env: { PORT: '{port}' }, log: '.e2e/logs/demo.log',
  },
}
export default {
  tests: 'tests/tester-army/**/*.e2e.ts',
  targets: [
    { name: 'desktop', engine: web({ viewport: { width: 1440, height: 900 } }), app },
    { name: 'mobile', engine: web({ viewport: { width: 375, height: 812 } }), app },
  ],
  workers: 1, retries: 0, timeout: 60000, assertionTimeout: 10000,
  trace: 'retain-on-failure',
} satisfies E2EConfig
