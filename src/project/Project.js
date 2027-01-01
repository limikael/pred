import {AsyncInit, pathSplit} from "../utils/js-util.js";
import pathe from "pathe";
import {Sandbox, ServiceWorkerBridge, watchChanges} from "@lifo-sh/core"
import {initMockProject, readProjectTree, initGithubProject} from "./project-util.js";
import PluginChain from "../utils/PluginChain.js";
import gitCommand from 'lifo-pkg-git';
import {sandboxRun} from "../utils/lifo-util.js";

export default class Project extends AsyncInit {
	constructor(pathname, {plugins, snapshot}={}) {
		super();
		this.pathname=pathname;
		this.rootPath=pathe.join("/projects",this.pathname);
		this.chain=new PluginChain();
		this.fileTreeChangeTimer=null;
		this.stopWatchingFileTree=null;
		this.previewBridge=null;
		this.boxId=null;
		this.devServerState='stopped';
		this.devServerController=null;
		this.devServerPid=null;
		if (!plugins)
			plugins=[];

		for (let plugin of plugins)
			this.chain.addPlugin(plugin);

		this.snapshot=snapshot;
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
		await this.connectPreviewServiceWorker();

		if (this.snapshot)
			await this.sandbox.importSnapshot(this.snapshot);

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
		await sandboxRun(this.sandbox,"zip",[".node_modules.zip","node_modules"],{
			cwd: this.rootPath,
		});

		//console.log(npmRes);
	}

	async connectPreviewServiceWorker() {
		this.previewBridge=new ServiceWorkerBridge(this.sandbox.kernel.portRegistry);
		const connected=await this.previewBridge.connect('/lifo-sw.js','/_sw/');
		if (!connected) throw new Error('Could not connect the preview service worker');
		this.boxId=this.previewBridge.boxId;
	}

	setDevServerState(state) {
		if (this.devServerState===state) return;
		this.devServerState=state;
		this.dispatchEvent(new Event('devServerStateChange'));
	}

	startDevServer() {
		if (this.devServerState!=='stopped' || !this.sandbox || !this.rootPath) return;
		const controller=new AbortController();
		this.devServerController=controller;
		this.setDevServerState('starting');

		void (async()=>{
			try {
				const registry=this.sandbox.kernel.processRegistry;
				const existingPids=new Set(registry.getAllPIDs());
				const result=await this.sandbox.commands.run('npm run dev &',{
					cwd:this.rootPath,
					signal:controller.signal,
				});
				if (result.exitCode!==0)
					throw new Error(result.stderr.trim() || result.stdout.trim() || `Dev server command failed (${result.exitCode})`);

				const serverProcess=registry.getAll().find((process)=>
					!existingPids.has(process.pid) && process.command==='npm' && process.args.slice(1).join(' ')==='run dev'
				);
				if (!serverProcess) throw new Error('Could not find the dev server background process');
				this.devServerPid=serverProcess.pid;
				if (controller.signal.aborted || this.devServerController!==controller) {
					registry.kill(serverProcess.pid);
					return;
				}

				await this.sandbox.waitForPort(5173,{timeout:30000});
				if (!controller.signal.aborted && this.devServerController===controller)
					this.setDevServerState('running');
			} catch (error) {
				if (this.devServerController===controller) {
					this.devServerController=null;
					this.devServerPid=null;
					this.setDevServerState('stopped');
					if (!controller.signal.aborted) console.error('Could not start dev server',error);
				}
			}
		})();
	}

	stopDevServer() {
		if (this.devServerState==='stopped' || this.devServerState==='stopping') return;
		this.setDevServerState('stopping');
		const controller=this.devServerController;
		const pid=this.devServerPid;
		this.devServerController=null;
		this.devServerPid=null;
		controller?.abort();
		if (pid!==null) this.sandbox?.kernel.processRegistry.kill(pid);
		this.setDevServerState('stopped');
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
