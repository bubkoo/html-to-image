import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'

// Run the real workflow body with individual API pages and read-before-write checks.
const workflow = await readFile(
  new URL('../.github/workflows/pr-label-patch-size.yml', import.meta.url),
  'utf8',
)
const marker = '          script: |\n'
assert.equal(workflow.split(marker).length, 2)
const source = workflow.split(marker)[1].replace(/^ {12}/gm, '')
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor
const run = new AsyncFunction('github', 'context', 'core', source)
const context = {
  repo: { owner: 'base-owner', repo: 'project' },
  payload: {
    action: 'opened',
    pull_request: { number: 17, head: { sha: 'head' } },
  },
}
const previousIgnored = process.env.IGNORED
process.env.IGNORED = '!.gitignore\npnpm-lock.yaml'
let checks = 0
function file(filename, changes = 1, extra = {}) {
  return { filename, additions: changes, deletions: 0, changes, ...extra }
}
async function check(files, labels = [], options = {}) {
  const writes = [],
    pages = []
  const pull = {
    changed_files: files.length,
    additions: files.reduce((sum, item) => sum + item.additions, 0),
    deletions: files.reduce((sum, item) => sum + item.deletions, 0),
    head: { sha: 'head' },
    base: { sha: 'base' },
    labels: labels.map((name) => ({ name })),
    ...options.before,
  }
  let reads = 0
  const github = {
    rest: {
      pulls: {
        get: async (params) => {
          assert.deepEqual(params, { ...context.repo, pull_number: 17 })
          reads += 1
          return { data: reads === 1 ? pull : { ...pull, ...options.after } }
        },
        listFiles: async (params) => {
          assert.deepEqual(params, {
            ...context.repo,
            pull_number: 17,
            per_page: 100,
            page: pages.length + 1,
          })
          pages.push(params.page)
          if (options.listError) throw options.listError
          const start = (params.page - 1) * 100
          const data = files.slice(start, start + 100)
          return { data: options.page ? options.page(params.page, data) : data }
        },
      },
      issues: {
        addLabels: async (params) => {
          writes.push(['add', params])
          if (options.addError) throw options.addError
        },
        removeLabel: async (params) => writes.push(['remove', params]),
      },
    },
  }
  try {
    await run(
      github,
      {
        ...context,
        payload: { ...context.payload, action: options.action || 'opened' },
      },
      { info() {} },
    )
    return { writes, pages, reads }
  } catch (error) {
    if (!options.addError)
      assert.equal(writes.length, 0, 'Invalid data must not write labels')
    throw error
  }
}
async function rejects(files, options, pattern) {
  await assert.rejects(check(files, [], options), pattern)
  checks += 1
}
try {
  const large = await check(
    [
      ...Array.from({ length: 131 }, (_, i) => file(`src/${i}.ts`)),
      file('later-page.txt', 20001),
      file('pnpm-lock.yaml', 40000),
      file('.gitignore', 9),
    ],
    ['bug', 'size/L'],
  )
  assert.deepEqual(large.pages, [1, 2, 3])
  assert.deepEqual(large.writes, [
    ['add', { ...context.repo, issue_number: 17, labels: ['size/XXL'] }],
    ['remove', { ...context.repo, issue_number: 17, name: 'size/L' }],
  ])
  assert.equal(large.reads, 2)
  checks += 1
  await Promise.all(
    [
      [0, 'XS'],
      [9, 'XS'],
      [10, 'S'],
      [29, 'S'],
      [30, 'M'],
      [99, 'M'],
      [100, 'L'],
      [499, 'L'],
      [500, 'XL'],
      [999, 'XL'],
      [1000, 'XXL'],
    ].map(async ([lines, size]) => {
      const result = await check([file('src/index.ts', lines)])
      assert.deepEqual(result.writes[0][1].labels, [`size/${size}`])
      checks += 1
    }),
  )
  const unchanged = await check(
    [file('pnpm-lock.yaml', 50000), file('.gitignore', 10)],
    ['bug', 'size/S'],
  )
  assert.deepEqual(unchanged.writes, [])
  const renamed = await check([
    file('pnpm-lock.yaml', 1000, {
      previous_filename: 'src/old.ts',
      status: 'renamed',
    }),
  ])
  assert.deepEqual(renamed.writes[0][1].labels, ['size/XXL'])
  checks += 2
  const reopened = await check([file('src/a.ts')], [], { action: 'reopened' })
  assert.equal(reopened.reads, 2)
  const ignored = await check([], [], { action: 'closed' })
  assert.deepEqual(ignored, { writes: [], pages: [], reads: 0 })
  checks += 2
  await rejects([], { before: { changed_files: 3001 } }, /complete API range/)
  await rejects([file('a')], { before: { additions: -1 } }, /PR change totals/)
  await rejects(
    [file('a')],
    { before: { head: { sha: 'new' } } },
    /head changed/,
  )
  await rejects([file('a')], { before: { changed_files: 2 } }, /Incomplete/)
  await rejects([file('a'), file('a')], {}, /repeated/)
  await rejects([file('a', 1, { changes: 2 })], {}, /change counts/)
  await rejects([file('a', 1, { status: 'renamed' })], {}, /previous filename/)
  await rejects([file('a')], { before: { additions: 2 } }, /totals/)
  await rejects([file('a')], { page: () => null }, /Incomplete/)
  await rejects(
    [file('a')],
    { page: (page, data) => (page === 2 ? [file('b')] : data) },
    /pagination/,
  )
  await Promise.all(
    [
      { head: { sha: 'new' } },
      { base: { sha: 'new' } },
      { changed_files: 2 },
      { additions: 2 },
      { deletions: 1 },
    ].map(async (after) => {
      await rejects([file('a')], { after }, /changed during/)
    }),
  )
  await rejects([file('a')], { after: { labels: [null] } }, /label metadata/)
  const readError = new Error('listing failed')
  await rejects([file('a')], { listError: readError }, readError)
  const addError = new Error('add failed')
  await assert.rejects(check([file('a')], ['size/L'], { addError }), addError)
  checks += 1
  console.log(`PR size workflow checks passed: ${checks}; no real label writes`)

  // Optional read-only replay: label mutations are recorded, never sent.
  if (process.argv.includes('--live')) {
    const repository = process.argv[process.argv.indexOf('--repo') + 1]
    const number = Number(process.argv[process.argv.indexOf('--pr') + 1])
    assert.match(repository, /^[\w.-]+\/[\w.-]+$/)
    assert.ok(Number.isSafeInteger(number) && number > 0)
    const [owner, repo] = repository.split('/')
    const path = `repos/${repository}/pulls/${number}`
    const read = (path) =>
      JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8' }))
    const initial = read(path),
      plan = []
    await run(
      {
        rest: {
          pulls: {
            get: async () => ({ data: read(path) }),
            listFiles: async ({ page }) => ({
              data: read(`${path}/files?per_page=100&page=${page}`),
            }),
          },
          issues: {
            addLabels: async (args) =>
              plan.push({ action: 'addLabels', ...args }),
            removeLabel: async (args) =>
              plan.push({ action: 'removeLabel', ...args }),
          },
        },
      },
      {
        repo: { owner, repo },
        payload: {
          action: 'opened',
          pull_request: { number, head: initial.head },
        },
      },
      { info: console.log },
    )
    console.log(
      JSON.stringify(
        { repository, number, head: initial.head.sha, plan, mutation: false },
        null,
        2,
      ),
    )
  }
} finally {
  if (previousIgnored === undefined) delete process.env.IGNORED
  else process.env.IGNORED = previousIgnored
}
