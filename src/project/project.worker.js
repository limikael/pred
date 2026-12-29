import { serveSandbox, watchChanges } from '@lifo-sh/core';
import gitCommand from 'lifo-pkg-git';

const excludedDirectories = ['.git', 'node_modules'];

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
