import {AsyncInit, pathSplit} from "../utils/js-util.js";
import pathe from "pathe";
import {Sandbox, watchChanges} from "@lifo-sh/core"
import {initMockProject, readProjectTree, initGithubProject} from "./project-util.js";
import PluginChain from "../utils/PluginChain.js";
import gitCommand from 'lifo-pkg-git';
//import * as shellModule from "../modules/shell.jsx";

export default class Project extends AsyncInit {
	constructor(pathname, {plugins}={}) {
		super();
		this.pathname=pathname;
		this.rootPath=pathe.join("/projects",this.pathname);

		this.chain=new PluginChain();
		this.fileTreeChangeTimer=null;
		this.stopWatchingFileTree=null;
		if (!plugins)
			plugins=[];

		for (let plugin of plugins)
			this.chain.addPlugin(plugin);
	}

	async init() {
		this.sandbox=await Sandbox.create();
		let corsProxy="https://cors.isomorphic-git.org";
		if (import.meta.env && import.meta.env.VITE_GIT_CORS_PROXY)
			corsProxy=import.meta.env.VITE_GIT_CORS_PROXY;

		this.sandbox=await Sandbox.create({
			persist: true,
			env: {
				LIFO_GIT_CORS_PROXY: corsProxy
			},
		});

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
		this.stopWatchingFileTree?.();
		this.stopWatchingFileTree=null;
		clearTimeout(this.fileTreeChangeTimer);
		this.fileTreeChangeTimer=null;
		this.sandbox?.destroy();
	}

	async listFiles() {
		return await readProjectTree(this.sandbox.fs,this.rootPath);
	}
}
