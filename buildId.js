// The commit this copy of the site was built from, shown in the status bar so
// that anyone can tell which version they are looking at.
import { execSync } from 'node:child_process'

export function getBuildId() {
  const commit = process.env.VERCEL_GIT_COMMIT_SHA
  if (commit) return commit.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return '' // The status bar leaves it out
  }
}
