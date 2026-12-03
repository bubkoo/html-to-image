import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const original = 'b4d8e74568791e76045f9f0542d3abd0bd2444c9'
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const head = git('rev-parse', 'HEAD')
const parents = [
  ...git('cat-file', '-p', 'HEAD').matchAll(/^parent ([0-9a-f]{40})$/gm),
].map((match) => match[1])
if (process.env.GITHUB_SHA) assert.equal(head, process.env.GITHUB_SHA)
if (process.env.GITHUB_EVENT_NAME === 'pull_request') {
  assert.equal(
    process.env.WITNESS_BASE_SHA,
    original,
    'PR base differs from original failed head',
  )
  assert.deepEqual(parents, [
    process.env.WITNESS_BASE_SHA,
    process.env.WITNESS_HEAD_SHA,
  ])
}
const sourceTree = git('rev-parse', `${head}:src`)
assert.equal(
  sourceTree,
  git('rev-parse', `${original}:src`),
  'Production tree differs from original failed head',
)
execFileSync('git', ['diff', '--exit-code', original, '--', 'src'])
const files = execFileSync('git', ['ls-files', '-z', 'src'], {
  encoding: 'utf8',
})
  .split('\0')
  .filter(Boolean)
const sourceFiles = await Promise.all(
  files.map(async (path) => {
    const bytes = await readFile(path)
    assert.equal(
      git('hash-object', '--', path),
      git('rev-parse', `${original}:${path}`),
      `Working source changed: ${path}`,
    )
    return {
      path,
      bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    }
  }),
)
const folder = resolve('.vitest/attachments/css-animation-gc-witness')
await mkdir(folder, { recursive: true })
await writeFile(
  resolve(folder, 'input-identity.json'),
  JSON.stringify(
    {
      testedHead: head,
      testedParents: parents,
      event: process.env.GITHUB_EVENT_NAME || 'local-static-identity-check',
      pullRequestBase: process.env.WITNESS_BASE_SHA || null,
      pullRequestHead: process.env.WITNESS_HEAD_SHA || null,
      originalFailedHead: original,
      productionSourceTree: sourceTree,
      productionEqualsOriginal: true,
      sourceFiles,
    },
    null,
    2,
  ) + '\n',
)
