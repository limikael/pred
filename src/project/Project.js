import { Sandbox, watchChanges } from '@lifo-sh/core';
import { ResolvablePromise } from '../utils/js-util.js';
import ModuleChain from "../utils/ModuleChain.js";
import * as shellModule from "../modules/shell.jsx";

const excludedDirectories = new Set(['.git', 'node_modules']);

export default class Project extends EventTarget {
	constructor() {
		super();
		this.readyState = 'none';
		this.initPromise = null;
		this.rootPath = null;
		this.knownTreePaths = null;
		this.fileTreeChangedTimer = null;
		this.chain=new ModuleChain();
		this.chain.addModule(shellModule);
	}

	async init() {
		if (this.initPromise)
			return await this.initPromise;

		this.initPromise=new ResolvablePromise();
		this.sandbox=await Sandbox.create();
		this.rootPath = this.sandbox.cwd;
		this.stopWatchingFileTree = watchChanges(
			this.sandbox.kernel.vfs,
			(change) => this.handleVfsChange(change),
			{ root: this.rootPath, exclude: [...excludedDirectories] },
		);

		this.initPromise.resolve();
		this.readyState = 'running';
		this.dispatchEvent(new Event('change'));
	}

	async listFiles() {
		if (!this.sandbox || !this.rootPath) {
			throw new Error('Project is not initialized');
		}

		const treePaths = new Set();
		const readDirectory = async (absolutePath, relativePath = '') => {
			const entries = await this.sandbox.fs.readdir(absolutePath);
			const visibleEntries = entries
				.filter((entry) => !excludedDirectories.has(entry.name))
				.sort((left, right) => {
					if (left.type !== right.type) return left.type === 'directory' ? -1 : 1;
					return left.name.localeCompare(right.name);
				});

			const items = [];
			for (const entry of visibleEntries) {
				const path = relativePath ? `${relativePath}/${entry.name}` : entry.name;
				const entryAbsolutePath = `${absolutePath.endsWith('/') ? absolutePath.slice(0, -1) : absolutePath}/${entry.name}`;
				treePaths.add(path);

				if (entry.type === 'directory') {
					items.push({
						id: path,
						label: entry.name,
						children: await readDirectory(entryAbsolutePath, path),
					});
				} else {
					items.push({ id: path, label: entry.name, path });
				}
			}

			return items;
		};

		const files = await readDirectory(this.rootPath);
		this.knownTreePaths = treePaths;
		return files;
	}

	handleVfsChange(change) {
		let treeChanged = change.op !== 'put';
		if (change.op === 'put') {
			const rootPrefix = `${this.rootPath.endsWith('/') ? this.rootPath.slice(0, -1) : this.rootPath}/`;
			const relativePath = change.path.startsWith(rootPrefix)
				? change.path.slice(rootPrefix.length)
				: '';
			treeChanged = !this.knownTreePaths?.has(relativePath);
		}

		if (!treeChanged) return;

		clearTimeout(this.fileTreeChangedTimer);
		this.fileTreeChangedTimer = setTimeout(() => {
			this.fileTreeChangedTimer = null;
			this.dispatchEvent(new Event('file-tree-changed'));
		}, 50);
	}
}
