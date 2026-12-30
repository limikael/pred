# Project guide

## What this project is

This repository is a browser-based workspace for opening and working on projects in a Lifo sandbox. The current app uses React, Vite, Mantine, `@lifo-sh/core`, and `@lifo-sh/ui`. Its own `package.json` declares pnpm as the package manager; that is separate from the `npm` command available inside a Lifo sandbox.

## Main code paths

- `src/project/Project.js` owns project path parsing and setup. GitHub paths are cloned or pulled into `/projects/github/<owner>/<repo>`, a persistent `WorkerSandbox` is created, and the preview service worker is connected.
- `src/project/project.worker.js` configures the sandbox worker and registers `git`, `download`, and `workspace-watch-file-tree` commands.
- `src/modules/shell.jsx` opens the sandbox shell in the UI.
- `src/modules/preview.jsx` and `public/lifo-sw.js` provide the project preview.
- `src/app/` contains the workspace UI and API.

## Lifo command API

`sandbox.commands.run(line, options)` takes one complete shell command line as its first argument and an options object as its second. Options include `cwd`, `env`, `signal`, `timeout`, and output callbacks. It does not take a separate argument array. For example:

```js
await sandbox.commands.run('download "https://example.test/deps.zip"', {
  cwd: `${projectRoot}/node_modules/.tmp`,
});
```

The registered `download` command expects exactly one URL in `context.args`, fetches it, and writes the response bytes to the current working directory using the URL's final path segment as the filename. Callers should inspect the returned `exitCode` and report `stderr` on failure.

## Project dependency snapshot direction

The workspace should be able to open arbitrary GitHub projects. The project itself should be able to declare an optional `node_modules` ZIP overlay in its `package.json`, rather than the workspace hard-coding one project's archive. The intended flow is to read that project-level setting, download and extract the archive into the project's `node_modules`, then let the sandbox package manager reconcile dependencies if needed.

This is a design direction, not yet a completed feature. Current project setup contains a hard-coded download of `pred-vite-react.zip` into `node_modules/.tmp`; that should not be treated as the final project-configurable behavior. Downloading alone does not extract a ZIP.

Lifo's in-box `npm` is Lifo's own implementation. Its docs describe registry metadata and tarball fetches, dependency resolution, and a hoisting installer. They do not document lockfile behavior. An `npm i` reporting `added 0 packages` may still make registry requests while checking/resolving dependencies, so a restored `node_modules` archive can reduce work without guaranteeing an offline or network-free install.

## Working conventions

- Keep project-specific choices in the opened project's files/configuration when the workspace is meant to support arbitrary projects.
- Keep host workspace dependencies and in-box project dependencies distinct.
- Preserve the browser sandbox workflow: files and commands for an opened project live in the Lifo box, not the host filesystem.
- Existing tests use Jasmine under `spec/`; run checks when the task asks for verification.
