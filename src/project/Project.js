import { Sandbox, watchChanges } from '@lifo-sh/core';
import { ResolvablePromise } from '../utils/js-util.js';
import ModuleChain from "../utils/ModuleChain.js";
import gitCommand from 'lifo-pkg-git';
import * as shellModule from "../modules/shell.jsx";

const excludedDirectories = new Set(['.git', 'node_modules']);
const gitCorsProxy = import.meta.env.VITE_GIT_CORS_PROXY || 'https://cors.isomorphic-git.org';

function quoteShellArgument(value) {
	return `'${value.replaceAll("'", "'\\''")}'`;
}

export default class Project extends EventTarget {
	constructor(location = null) {
		super();
		this.readyState = 'none';
		this.initPromise = null;
		this.error = null;
		this.location = location;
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
		this.readyState = 'initializing';
		this.dispatchEvent(new Event('change'));

		try {
			this.sandbox = await Sandbox.create({
				env: { LIFO_GIT_CORS_PROXY: gitCorsProxy },
			});
			await this.sandbox.commands.register('git', gitCommand);

			if (this.location?.provider === 'github') {
				const validSegment = (value) => /^[A-Za-z0-9._-]+$/.test(value) && value !== '.' && value !== '..';
				if (!validSegment(this.location.owner) || !validSegment(this.location.repo)) {
					throw new Error('Invalid GitHub project URL');
				}
				this.rootPath = `/home/user/${this.location.repo}`;
				const gitDirectory = `${this.rootPath}/.git`;
				if (!await this.sandbox.fs.exists(gitDirectory)) {
					const remoteUrl = `https://github.com/${this.location.owner}/${this.location.repo}.git`;
					const result = await this.sandbox.commands.run(
						`git clone ${quoteShellArgument(remoteUrl)} ${quoteShellArgument(this.rootPath)}`,
					);
					if (result.exitCode !== 0) {
						throw new Error(result.stderr.trim() || result.stdout.trim() || 'git clone failed');
					}
				}
				this.sandbox.cwd = this.rootPath;
			} else {
				this.rootPath = this.sandbox.cwd;
			}

			this.stopWatchingFileTree = watchChanges(
				this.sandbox.kernel.vfs,
				(change) => this.handleVfsChange(change),
				{ root: this.rootPath, exclude: [...excludedDirectories] },
			);

			this.readyState = 'running';
			this.initPromise.resolve();
		} catch (error) {
			this.error = error;
			this.readyState = 'error';
			this.initPromise.reject(error);
		}

		this.dispatchEvent(new Event('change'));
		return await this.initPromise;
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
