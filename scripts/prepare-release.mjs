import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  appendFile,
  cp,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const registry = 'https://registry.npmjs.org'
const [version, previous, outputDirectory] = process.argv.slice(2)
assert.match(version, /^\d+\.\d+\.\d+$/)
assert.match(previous, /^\d+\.\d+\.\d+$/)
assert.ok(outputDirectory, 'A release archive directory is required')

function view(...args) {
  return JSON.parse(
    execFileSync(
      'npm',
      ['view', ...args, '--registry=' + registry, '--prefer-online', '--json'],
      { encoding: 'utf8' },
    ),
  )
}

const manifest = JSON.parse(await readFile('package.json', 'utf8'))
const gitHead = execFileSync('git', ['rev-parse', 'HEAD'], {
  encoding: 'utf8',
}).trim()
if (process.env.RELEASE_SHA) assert.equal(gitHead, process.env.RELEASE_SHA)
const { versions, 'dist-tags': tags } = view(
  manifest.name,
  'versions',
  'dist-tags',
)
const alreadyPublished = versions.includes(version)
assert.equal(
  tags.latest,
  alreadyPublished ? version : previous,
  'npm latest must match the planned predecessor or the package being recovered',
)

const destination = resolve(outputDirectory)
const staging = await mkdtemp(join(tmpdir(), 'html-to-image-release-'))
try {
  await mkdir(destination, { recursive: true })
  await Promise.all(
    [...manifest.files, 'README.md', 'LICENSE'].map((path) =>
      cp(path, join(staging, path), { recursive: true }),
    ),
  )
  await writeFile(
    join(staging, 'package.json'),
    JSON.stringify({ ...manifest, version, gitHead }, null, 2) + '\n',
  )
  const [{ filename, integrity }] = JSON.parse(
    execFileSync(
      'npm',
      [
        'pack',
        staging,
        '--pack-destination',
        destination,
        '--ignore-scripts',
        '--json',
      ],
      { encoding: 'utf8' },
    ),
  )
  if (alreadyPublished) {
    assert.equal(
      view(`${manifest.name}@${version}`, 'dist.integrity'),
      integrity,
      'This version already exists with different contents',
    )
  }

  const archive = join(destination, filename)
  execFileSync(
    process.execPath,
    ['scripts/check-package.mjs', archive, version, gitHead],
    {
      stdio: 'inherit',
    },
  )
  console.log(`Verified ${manifest.name}@${version} at ${archive}`)
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(
      process.env.GITHUB_OUTPUT,
      `archive=${archive}\nintegrity=${integrity}\nalready_published=${alreadyPublished}\n`,
    )
  }
} finally {
  await rm(staging, { recursive: true, force: true })
}
