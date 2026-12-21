# Contribution Guide

If you have any comment or advice, please report your [issue](https://github.com/bubkoo/html-to-image/issues),
or make any change as you wish and submit a [PR](https://github.com/bubkoo/html-to-image/pulls).

## Reporting New Issues

- Please specify what kind of issue it is.
- Before you report an issue, please search for related issues. Make sure you are not going to open a duplicate issue.
- Explain your purpose clearly in labels, title, or content.

We will confirm the purpose of the issue, replace more accurate labels for it, identify related milestone, and assign developers working on it.

## Submitting Code

### Pull Request Guide

1. [Fork][fork] and clone the repository
2. Use Node.js 22.14+ (22.x) or 24.10+ and the pnpm version pinned in `package.json` (`corepack enable`), then install dependencies with `pnpm install --frozen-lockfile`.
3. Run `pnpm run test:browser` to check lint, types, the source browser tests, and the built package. `pnpm test` runs the source browser tests only.
4. Create a new branch `git checkout -b my-branch-name` for development. The name of branch should be semantic, avoiding words like 'update' or 'tmp'. We suggest to use `'feature/xxx'`, if the modification is about to implement a new feature.
5. Every bug fix must include a regression case that fails before the fix and passes after it. Assert the exported content, pixels, request flow, or package consumer behavior relevant to the bug; a resolved Promise alone is not enough. Run `pnpm test` after the change. For package-entry changes, also run `pnpm run build` and `pnpm run test:package`.
   Browser-facing fixes also require `pnpm run test:browser:source`; after a build, run `pnpm run test:browser:package` for changes to emitted code or browser loading. `pnpm run test:browser` builds and runs both browser layers. See [test architecture](docs/test-architecture.md) for setup and coverage boundaries.
6. Push to your fork and [submit a pull request][pr]
7. Pat your self on the back and wait for your pull request to be reviewed and merged.

No one can guarantee how much will be remembered about certain PR after some time. To make sure we can easily recap what happened previously, please provide the following information in your PR.

1. Need: What function you want to achieve (Generally, please point out which issue is related).
2. Updating Reason: Different with issue. Briefly describe your reason and logic about why you need to make such modification.
3. Related Testing: Briefly describe what part of testing is relevant to your modification.
4. User Tips: Notice for html-to-image users. You can skip this part, if the PR is not about update in API or potential compatibility problem.

### Style Guide

ESLint checks source, browser tests, and build tools using `eslint.config.mjs`. Run `pnpm run lint:check` to check without modifying files, or `pnpm lint` to fix source issues. Prettier formats staged files through the local Husky/lint-staged hook.

### Trying a local build in an app

Run `pnpm run build` in the library checkout. In your app, run
`pnpm link /absolute/path/to/html-to-image`, then start the app and import
`html-to-image` as usual. Rebuild the library after editing its source.

Run `pnpm run test:package` in the checkout to check the installable tarball's
ESM, CommonJS, UMD and TypeScript entries.

### Commit Message Format

You are encouraged to use [angular commit-message-format](https://github.com/angular/angular.js/blob/master/CONTRIBUTING.md#commit-message-format) to write commit message. In this way, we could have a more trackable history and an automatically generated changelog.

```xml
<type>(<scope>): <subject>
<BLANK LINE>
<body>
<BLANK LINE>
<footer>
```

（1）type

Must be one of the following:

- feat: A new feature
- fix: A bug fix
- docs: Documentation-only changes
- style: Changes that do not affect the meaning of the code (white-space, formatting, missing semi-colons, etc)
- refactor: A code change that neither fixes a bug nor adds a feature
- perf: A code change that improves performance
- test: Adding missing tests
- chore: Changes to the build process or auxiliary tools and libraries such as documentation generation
- deps: Updates about dependencies

（2）scope

The scope could be anything specifying place of the commit change.

（3）subject

Use succinct words to describe what did you do in the commit change.

（4）body

Feel free to add more content in the body, if you think subject is not self-explanatory enough, such as what it is the purpose or reasons of you commit.

（5）footer

- **If the commit is a Breaking Change, please note it clearly in this part.**
- related issues, like `Closes #1, Closes #2, #3`

e.g.

```
fix($compile): [BREAKING_CHANGE] couple of unit tests for IE9

Older IEs serialize html uppercased, but IE9 does not...
Would be better to expect case insensitive, unfortunately jasmine does
not allow to user regexps for throw expectations.

Document change on bubkoo/html-to-image#123

Closes #392

BREAKING CHANGE:

  Breaks foo.bar api, foo.baz should be used instead
```

Look at [these files](https://docs.google.com/document/d/1QrDFcIiPjSLDn3EL15IJygNPiHORgU1_OOAqWjiDU5Y/edit) for more details.

## Release

We use semantic versioning in release process based on [semver](https://semver.org/).

### Branch Strategy

`master` branch is the latest stable version.

- Just checkout develop branch from `master`
- All new features will be added into `master` or `next` branch as well as all bug-fix except security issues. In such way, we can motivate developers to update to the latest stable version.

### Release Strategy

In the release of every stable version, there will be a PM who has the following responsibilities in different stages of the release.

#### Preparation

- Set up milestone. Confirm that request is related to milestone.

#### Before Release

- Confirm that performance test is passed and all issues in current Milestone are either closed or can be delayed to later versions.
- Open a new [Release Proposal MR](https://github.com/nodejs/node/pull/4181), and write `History` as [node CHANGELOG](https://github.com/nodejs/node/blob/master/CHANGELOG.md). Don't forget to correct content in documentation which is related to the releasing version.
- Nominate PM for next stable version.
