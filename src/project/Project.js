import { WorkerSandbox } from '@lifo-sh/core';
import { ResolvablePromise } from '../utils/js-util.js';
import ModuleChain from "../utils/ModuleChain.js";
import * as shellModule from "../modules/shell.jsx";
import * as previewModule from "../modules/preview.jsx";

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
		this.fileTreeWatchController = null;
		this.fileTreeWatchBuffer = '';
		this.chain=new ModuleChain();
		this.chain.addModule(shellModule);
		this.chain.addModule(previewModule);
	}

	async init() {
		if (this.initPromise)
			return await this.initPromise;

		this.initPromise=new ResolvablePromise();
		this.readyState = 'initializing';
		this.dispatchEvent(new Event('change'));

		try {
			let workerUrl=new URL('./project.worker.js', import.meta.url);
			//console.log("creating sandbox: ",workerUrl);
			this.sandbox = await WorkerSandbox.create({
				worker: () => new Worker(workerUrl, { type: 'module' }),
				env: { LIFO_GIT_CORS_PROXY: gitCorsProxy },
			});

			const registration=await navigator.serviceWorker.register(
				'/lifo-sw.js',
				{ scope: '/_sw/' },
			);			

			const serviceWorker=registration.active;

			console.log("active serivce worker: ",serviceWorker,"state: ",serviceWorker.state);
			if (!serviceWorker || serviceWorker.state!="activated")
				throw new Error("service worker didn't start");


			let sandbox=this.sandbox;

			let connectPreviewHost=async function() {
				const channel=new MessageChannel();
				const boxId=await sandbox.servePreviews(channel.port1);
				console.log("connect box id: "+boxId);

				registration.active.postMessage(
					{ type: 'lifo-connect', boxId },
					[channel.port2],
				);

				return boxId;
			}

			this.boxId=await connectPreviewHost();

			navigator.serviceWorker.addEventListener('message', (event) => {
				console.log("service worker event!!!")
				if (event.data?.type === 'lifo-need-host') {
					connectPreviewHost().catch(console.error);
				}
			});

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

			this.startWatchingFileTree();

			this.readyState = 'running';
			this.initPromise.resolve();
		} catch (error) {
			console.log("sandbox error...",error);

			this.stopWatchingFileTree();
			this.sandbox?.destroy();
			this.error = error;
			this.readyState = 'error';
			this.initPromise.reject(error);
		}

		this.dispatchEvent(new Event('change'));
		return await this.initPromise;
	}

	startWatchingFileTree() {
		const controller = new AbortController();
		this.fileTreeWatchController = controller;
		this.fileTreeWatchBuffer = '';

		this.fileTreeWatchPromise = this.sandbox.commands.run('workspace-watch-file-tree', {
			cwd: this.rootPath,
			signal: controller.signal,
			onStdout: (chunk) => {
				this.fileTreeWatchBuffer += chunk;
				let newlineIndex;
				while ((newlineIndex = this.fileTreeWatchBuffer.indexOf('\n')) !== -1) {
					const line = this.fileTreeWatchBuffer.slice(0, newlineIndex);
					this.fileTreeWatchBuffer = this.fileTreeWatchBuffer.slice(newlineIndex + 1);
					if (!line) continue;
					try {
						this.handleVfsChange(JSON.parse(line));
					} catch (error) {
						console.error('Could not read project file change event', error);
					}
				}
			},
		}).then((result) => {
			if (!controller.signal.aborted && result.exitCode !== 0) {
				console.error('Project file watcher stopped', result.stderr || result.stdout);
			}
		}).catch((error) => {
			if (!controller.signal.aborted) console.error('Project file watcher failed', error);
		});
	}

	stopWatchingFileTree() {
		this.fileTreeWatchController?.abort();
		this.fileTreeWatchController = null;
		this.fileTreeWatchBuffer = '';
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
