import { serveSandbox, watchChanges } from '@lifo-sh/core';
import gitCommand from 'lifo-pkg-git';

const excludedDirectories = ['.git', 'node_modules'];

serveSandbox(self, {
	setup(box) {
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
