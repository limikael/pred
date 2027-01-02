import {AsyncInit, pathSplit} from "../utils/js-util.js";
import pathe from "pathe";
import {Sandbox, ServiceWorkerBridge, watchChanges} from "@lifo-sh/core"
import {initMockProject, readProjectTree, initGithubProject} from "./project-util.js";
import PluginChain from "../utils/PluginChain.js";
import gitCommand from 'lifo-pkg-git';
import {sandboxRun, sandboxSpawn} from "../utils/lifo-util.js";

export default class Project extends AsyncInit {
	constructor(pathname, {plugins, snapshot, snapshotUrl, serviceWorker}={}) {
		super();
		this.pathname=pathname;
		this.rootPath=pathe.join("/projects",this.pathname);
		this.chain=new PluginChain();
		this.fileTreeChangeTimer=null;
		this.stopWatchingFileTree=null;
		this.previewBridge=null;
		this.boxId=null;
		this.devServerProcess=null;
		if (!plugins)
			plugins=[];

		for (let plugin of plugins)
			this.chain.addPlugin(plugin);

		this.snapshot=snapshot;
		this.snapshotUrl=snapshotUrl;
		this.enableServiceWorker=serviceWorker;
		if (this.enableServiceWorker===undefined)
			this.enableServiceWorker=true;
	}

	async init() {
		let corsProxy="https://cors.isomorphic-git.org";
		if (import.meta.env && import.meta.env.VITE_GIT_CORS_PROXY)
			corsProxy=import.meta.env.VITE_GIT_CORS_PROXY;

		this.sandbox=await Sandbox.create({
			persist: true,
			env: {
				LIFO_GIT_CORS_PROXY: corsProxy
			},
		});

		if (this.enableServiceWorker)
			await this.connectPreviewServiceWorker();

		if (this.snapshot)
			await this.sandbox.importSnapshot(this.snapshot);

		if (this.snapshotUrl) {
			console.log("Loading snapshot: "+this.snapshotUrl);
			let response=await fetch(this.snapshotUrl);
			let bytes=new Uint8Array(await response.arrayBuffer());
			await this.sandbox.importSnapshot(bytes);
		}

		this.sandbox.commands.register('git',gitCommand);

		let pathParts=pathSplit(this.pathname);
		switch (pathParts[0]) {
			case "mock":
				await initMockProject(this.sandbox.fs,this.rootPath);
				break;

			case "github":
				await initGithubProject(this.sandbox,this.rootPath,pathe.join(pathParts[1],pathParts[2]));
				break;

			default:
				throw new Error("Unknown provider: "+pathParts[0]);
		}

		this.sandbox.cwd=this.rootPath;
		this.stopWatchingFileTree=watchChanges(
			this.sandbox.kernel.vfs,
			()=>this.handleFileTreeChange(),
			{root:this.rootPath,exclude:['.git','node_modules']},
		);

		if (await this.sandbox.fs.exists(pathe.join(this.rootPath,".node_modules.zip"))) {
			//console.log("unzipping node_modules snapshot");
			await sandboxRun(this.sandbox,"unzip",[".node_modules.zip"],{
				cwd: this.rootPath,
			});
		}

		let npmRes=await sandboxRun(this.sandbox,"npm",["i"],{cwd: this.rootPath});
		if (await this.sandbox.fs.exists(pathe.join(this.rootPath,"node_modules"))) {
			await sandboxRun(this.sandbox,"zip",[".node_modules.zip","node_modules"],{
				cwd: this.rootPath,
			});
		}
	}

	async connectPreviewServiceWorker() {
		this.previewBridge=new ServiceWorkerBridge(this.sandbox.kernel.portRegistry);
		const connected=await this.previewBridge.connect('/lifo-sw.js','/_sw/');
		if (!connected) throw new Error('Could not connect the preview service worker');
		this.boxId=this.previewBridge.boxId;
	}

	async startDevServer() {
		if (this.devServerProcess) return this.devServerProcess;
		this.devServerProcess=await sandboxSpawn(this.sandbox,'npm',['run','dev'],{
			cwd:this.rootPath,
		});
		return this.devServerProcess;
	}

	stopDevServer() {
		this.devServerProcess?.kill();
		this.devServerProcess=null;
	}

	handleFileTreeChange() {
		clearTimeout(this.fileTreeChangeTimer);
		this.fileTreeChangeTimer=setTimeout(()=>{
			//console.log("dispatching fileTreeChange");
			this.fileTreeChangeTimer=null;
			this.dispatchEvent(new Event('fileTreeChange'));
		},50);
	}

	dispose() {
		this.stopDevServer();
		this.stopWatchingFileTree?.();
		this.stopWatchingFileTree=null;
		clearTimeout(this.fileTreeChangeTimer);
		this.fileTreeChangeTimer=null;
		this.previewBridge?.destroy();
		this.previewBridge=null;
		this.sandbox?.destroy();
	}

	async listFiles() {
		return await readProjectTree(this.sandbox.fs,this.rootPath);
	}
}
