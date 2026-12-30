import { WorkerSandbox } from '@lifo-sh/core';
import { ResolvablePromise } from '../utils/js-util.js';
import ModuleChain from "../utils/ModuleChain.js";
import * as shellModule from "../modules/shell.jsx";
import * as previewModule from "../modules/preview.jsx";
import {sandboxRun} from "../utils/lifo-util.js";

const excludedDirectories = new Set(['.git', 'node_modules']);
const gitCorsProxy = import.meta.env.VITE_GIT_CORS_PROXY || 'https://cors.isomorphic-git.org';

function safePathSegment(segment) {
	if (!segment || segment === '.' || segment === '..' || segment.includes('/') || segment.includes('\\')) {
		throw new Error(`Invalid project path segment: ${segment}`);
	}
	return segment;
}

function parseProjectPath(pathname) {
	const parts = pathname.split('/').filter(Boolean).map((part) => {
		try {
			return decodeURIComponent(part);
		} catch {
			throw new Error(`Invalid encoded project path segment: ${part}`);
		}
	});

	if (parts.length === 0) return null;

	const [provider, ...providerParts] = parts;
	if (provider !== 'github') {
		throw new Error(`Unsupported project provider: ${provider}`);
	}
	if (providerParts.length < 2) {
		throw new Error('A GitHub project path must include an owner and repository');
	}

	providerParts.forEach(safePathSegment);
	const [owner, repo, ...subpathParts] = providerParts;
	const validGithubSegment = (value) => /^[A-Za-z0-9._-]+$/.test(value) && value !== '.' && value !== '..';
	if (!validGithubSegment(owner) || !validGithubSegment(repo)) {
		throw new Error('Invalid GitHub owner or repository in project path');
	}

	const providerPath = providerParts.join('/');
	const repositoryPath = `/projects/${provider}/${owner}/${repo}`;
	return {
		provider,
		owner,
		repo,
		path: subpathParts.join('/'),
		providerPath,
		canonicalPath: `${provider}/${providerPath}`,
		repositoryPath,
		projectPath: `/projects/${provider}/${providerPath}`,
	};
}

let projectModule={
	populateMenuItems: (workspace, items)=>{
		items.push({
			id: 'download-module-snapshot',
			label: 'Download node_modules Snapshot',
			icon: 'zip'
		});
	},

	handleMenuAction: async (workspace, actionId)=>{
		if (actionId=="download-module-snapshot") {
			try {
				const project = workspace.project;
				const archivePath = `/.node_modules-snapshot.zip`;
				const result = await project.runCommand("zip /.node_modules-snapshot.zip node_modules", {
					cwd: project.rootPath,
				});
				if (result.exitCode !== 0) {
					throw new Error(result.stderr.trim() || result.stdout.trim() || `zip failed (${result.exitCode})`);
				}

				const bytes = await project.sandbox.fs.readFile(archivePath, null);
				const objectUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
				const link = document.createElement('a');
				link.href = objectUrl;
				link.download = `${project.location?.repo || 'project'}-node_modules.zip`;
				document.body.append(link);
				link.click();
				link.remove();
				setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
				await project.sandbox.fs.rm(archivePath);
			}

			catch (e) {
				console.error('Could not download node_modules snapshot', e);
				window.alert(`Could not download node_modules snapshot: ${e instanceof Error ? e.message : String(e)}`);
			}
		}
	}
};

export default class Project extends EventTarget {
	constructor(pathname = '/') {
		super();
		this.readyState = 'none';
		this.initPromise = null;
		this.error = null;
		this.pathname = pathname;
		this.location = null;
		this.canonicalPath = null;
		this.projectPath = null;
		this.repositoryPath = null;
		this.rootPath = null;
		this.knownTreePaths = null;
		this.fileTreeChangedTimer = null;
		this.fileTreeWatchController = null;
		this.fileTreeWatchBuffer = '';
		this.devServerState = 'stopped';
		this.devServerController = null;
		this.devServerPid = null;
		this.chain=new ModuleChain();
		this.chain.addModule(shellModule);
		this.chain.addModule(previewModule);
		this.chain.addModule(projectModule);
	}

	async init() {
		console.log("******* init project...");

		if (this.initPromise)
			return await this.initPromise;

		this.initPromise=new ResolvablePromise();
		this.readyState = 'initializing';
		this.dispatchEvent(new Event('change'));

		try {
			this.location = parseProjectPath(this.pathname);
			if (this.location) {
				this.canonicalPath = this.location.canonicalPath;
				this.projectPath = this.location.projectPath;
				this.repositoryPath = this.location.repositoryPath;
			}

			console.log("creating sandbox...");
			this.sandbox = await WorkerSandbox.create({
				worker: () => new Worker(new URL('./project.worker.js', import.meta.url), { type: 'module' }),
				env: { LIFO_GIT_CORS_PROXY: gitCorsProxy },
				persist: true,
			});

			console.log("sandbox created... reg service worker...");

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
				const parentPath = this.repositoryPath.slice(0, this.repositoryPath.lastIndexOf('/'));
				await this.sandbox.fs.mkdir(parentPath, { recursive: true });
				const gitDirectory = `${this.repositoryPath}/.git`;
				if (await this.sandbox.fs.exists(gitDirectory)) {
					await sandboxRun(this.sandbox,"git",["pull"],{cwd: this.repositoryPath});
				} else {
					const remoteUrl = `https://github.com/${this.location.owner}/${this.location.repo}.git`;
					await sandboxRun(this.sandbox,"git",["clone",remoteUrl,this.repositoryPath]);
				}
				this.rootPath = this.projectPath;
				if (!await this.sandbox.fs.exists(this.rootPath)) {
					throw new Error(`Project path does not exist in the repository: ${this.location.path}`);
				}
				this.sandbox.cwd = this.rootPath;
			} else {
				this.rootPath = this.sandbox.cwd;
			}

			let pkg=JSON.parse(await this.sandbox.fs.readFile(this.rootPath+"/package.json"));
			if (pkg.overlays) {
				for (let overlay of pkg.overlays) {
					let overlayUrl=(new URL(overlay,window.location.href)).toString();
					console.log("Apply overlay: "+overlayUrl);

					await sandboxRun(this.sandbox,"download",[overlayUrl,"/tmp/overlay.zip"]);
					await sandboxRun(this.sandbox,"unzip",["/tmp/overlay.zip"],{cwd: this.rootPath});
				}
			}

			await sandboxRun(this.sandbox,"npm",["i"],{cwd: this.rootPath});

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

	setDevServerState(state) {
		if (this.devServerState === state) return;
		this.devServerState = state;
		this.dispatchEvent(new Event('devServerStateChange'));
	}

	startDevServer() {
		if (this.devServerState !== 'stopped' || !this.sandbox || !this.rootPath) return;

		const controller = new AbortController();
		this.devServerController = controller;
		this.setDevServerState('starting');

		void (async () => {
			try {
				const existingPids = new Set((await this.sandbox.processes()).map(({ pid }) => pid));
				const result = await this.runCommand('npm run dev &', {
					cwd: this.rootPath,
					signal: controller.signal,
				});
				if (result.exitCode !== 0) {
					throw new Error(result.stderr.trim() || result.stdout.trim() || `Dev server command failed (${result.exitCode})`);
				}
				const serverProcess = (await this.sandbox.processes()).find((process) =>
					!existingPids.has(process.pid)
					&& process.command === 'npm'
					&& process.args.slice(1).join(' ') === 'run dev'
				);
				if (!serverProcess) {
					throw new Error('Could not find the dev server background process');
				}
				const { pid } = serverProcess;
				this.devServerPid = pid;
				if (controller.signal.aborted || this.devServerController !== controller) {
					await this.killDevServerProcess(pid);
					return;
				}

				await this.sandbox.waitForPort(5173, { timeout: 30000 });
				if (!controller.signal.aborted && this.devServerController === controller) {
					this.setDevServerState('running');
				}
			} catch (error) {
				if (this.devServerController === controller) {
					const pid = this.devServerPid;
					this.devServerPid = null;
					if (pid !== null) await this.killDevServerProcess(pid);
					this.devServerController = null;
					this.setDevServerState('stopped');
					if (!controller.signal.aborted) console.error('Could not start dev server', error);
				}
			}
		})();
	}

	stopDevServer() {
		if (this.devServerState === 'stopped' || this.devServerState === 'stopping') return;

		this.setDevServerState('stopping');
		const controller = this.devServerController;
		const pid = this.devServerPid;
		this.devServerController = null;
		this.devServerPid = null;
		controller?.abort();
		if (pid === null) {
			this.setDevServerState('stopped');
			return;
		}

		void this.killDevServerProcess(pid).finally(() => {
			if (this.devServerState === 'stopping') this.setDevServerState('stopped');
		});
	}

	async killDevServerProcess(pid) {
		try {
			const result = await this.runCommand(`kill ${pid}`, { cwd: this.rootPath });
			if (result.exitCode !== 0) {
				console.error('Could not stop dev server process', result.stderr.trim() || result.stdout.trim());
			}
		} catch (error) {
			console.error('Could not stop dev server process', error);
		}
	}

	async runCommand(line, options = {}) {
		const controller = this.fileTreeWatchController;
		const resumeWatcher = Boolean(controller && !controller.signal.aborted);
		if (resumeWatcher) {
			this.stopWatchingFileTree();
			await this.fileTreeWatchPromise;
		}

		try {
			return await this.sandbox.commands.run(line, options);
		} finally {
			if (resumeWatcher && this.readyState === 'running' && this.sandbox) {
				this.startWatchingFileTree();
			}
		}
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
