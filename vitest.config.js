import { defineConfig } from 'vitest/config'

// The site is used in Singapore, and several past faults only showed between
// midnight and 08:00 there, so tests always run in that time zone.
process.env.TZ = 'Asia/Singapore'

export default defineConfig({ test: { include: ['tests/**/*.test.js'] } })
