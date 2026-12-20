import assert from 'node:assert/strict'
import { appendFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import semanticRelease from 'semantic-release'
import sharedConfig from '@bubkoo/semantic-release-config'

const { GITHUB_OUTPUT, RUNNER_TEMP, RELEASE_SHA } = process.env
const planners = new Set([
  '@semantic-release/commit-analyzer',
  '@semantic-release/release-notes-generator',
])
const release = await semanticRelease({
  branches: ['master'],
  dryRun: true,
  plugins: sharedConfig.plugins.filter((plugin) =>
    planners.has(Array.isArray(plugin) ? plugin[0] : plugin),
  ),
})
if (release) {
  const { nextRelease, lastRelease } = release
  if (RELEASE_SHA) assert.equal(nextRelease.gitHead, RELEASE_SHA)
  if (GITHUB_OUTPUT) {
    const notes = join(RUNNER_TEMP, 'html-to-image-release-notes.md')
    await writeFile(notes, nextRelease.notes)
    await appendFile(
      GITHUB_OUTPUT,
      `version=${nextRelease.version}\nprevious=${lastRelease.version}\nnotes=${notes}\n`,
    )
  }
}
