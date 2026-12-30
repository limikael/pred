import { serveSandbox, watchChanges } from '@lifo-sh/core';
import gitCommand from 'lifo-pkg-git';

const excludedDirectories = ['.git', 'node_modules'];

async function downloadCommand(context) {
	//console.log("in the download command...");
	//return 1;
	//throw new Error("nope...");

	if (context.args.length !== 2) {
		context.stderr.write('Usage: download <url> <filename>\n');
		return 2;
	}

	let url;
	let filename;
	try {
		url = new URL(context.args[0]);
		if (url.protocol !== 'http:' && url.protocol !== 'https:') {
			throw new Error('URL must use http or https');
		}
		filename = context.args[1];
		/*if (!filename || filename === '.' || filename === '..' || filename.includes('/') || filename.includes('\\')) {
			throw new Error('filename must be a non-empty name without path separators');
		}*/
	} catch (error) {
		context.stderr.write(`download: ${error.message}\n`);
		return 2;
	}

	try {
		const response = await fetch(url, { signal: context.signal });
		if (!response.ok) {
			context.stderr.write(`download: HTTP ${response.status} ${response.statusText}\n`);
			return 1;
		}

		const bytes = new Uint8Array(await response.arrayBuffer());
		//const outputPath = `${context.cwd.endsWith('/') ? context.cwd : `${context.cwd}/`}${filename}`;
		context.vfs.writeFile(filename, bytes);
		context.stdout.write(`Downloaded ${bytes.byteLength} bytes to ${filename}\n`);
		return 0;
	} catch (error) {
		context.stderr.write(`download: ${error instanceof Error ? error.message : String(error)}\n`);
		return context.signal.aborted ? 130 : 1;
	}
}

function makeOpenShellCloseable(box) {
	const openShell = box.openShell.bind(box);
	const processRegistry = box.kernel.processRegistry;
	let opening = Promise.resolve();

	// Sandbox.openShell currently calls kill/reap when a shell ends, but the process
	// registry deliberately rejects both operations for shell processes. Serialize
	// creation so each session can be paired with its own process-table entry, then
	// remove that entry when the shell exits or its UI handle is closed.
	box.openShell = (terminal, options = {}) => {
		const result = opening.then(async () => {
			const previousPids = new Set(processRegistry.getAllPIDs());
			let shellPid;
			const cleanup = () => {
				if (shellPid === undefined || !processRegistry.has(shellPid)) return;
				processRegistry.updateStatus(shellPid, 'zombie');
				processRegistry.collectZombies();
			};
			const session = await openShell(terminal, {
				...options,
				onExit: (code) => {
					cleanup();
					options.onExit?.(code);
				},
			});
			shellPid = processRegistry.getAll().find((process) =>
				!previousPids.has(process.pid) && process.command === 'shell'
			)?.pid;

			return {
				shell: session.shell,
				dispose: () => {
					// endSession is currently TypeScript-private, but is the shell's own
					// exit path and runs the registered onExit callback.
					session.shell.endSession(0);
					session.dispose();
					cleanup();
				},
			};
		});
		opening = result.then(() => undefined, () => undefined);
		return result;
	};
}

serveSandbox(self, {
	setup(box) {
		makeOpenShellCloseable(box);
		box.commands.register('git', gitCommand);
		box.commands.register('download', downloadCommand);
		box.commands.register('workspace-watch-file-tree', async (context) => {
			const stopWatching = watchChanges(
				context.vfs,
				(change) => {
					const event = change.op === 'rename'
						? { op: change.op, from: change.from, to: change.to }
						: { op: change.op, path: change.path };
					context.stdout.write(`${JSON.stringify(event)}\n`);
				},
				{ root: context.cwd, exclude: excludedDirectories },
			);

			await new Promise((resolve) => {
				if (context.signal.aborted) {
					resolve();
					return;
				}
				context.signal.addEventListener('abort', resolve, { once: true });
			});
			stopWatching();
			return 0;
		});
	},
});
