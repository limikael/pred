#!/usr/bin/env node

import {resolvePluginEntrypoints} from "./resolve-plugins.js";
import PluginChain from "./PluginChain.js";
import {jsonRpcServer} from "./JsonRpcServer.js";
import {createRequestListener} from '@mjackson/node-fetch-server';
import * as http from 'node:http';

class PluginBridge {
	constructor({cwd, keyword, exportPath, port}) {
		this.cwd=cwd;
		this.keyword=keyword;
		this.exportPath=exportPath;
		this.port=port;
		this.chain=new PluginChain();
		this.jsonRpcServer=jsonRpcServer(this.chain);
	}

	async loadPlugins() {
		let eps=await resolvePluginEntrypoints({
			cwd: this.cwd,
			keyword: this.keyword,
			exportPath: this.exportPath
		});

		for (let ep of eps) {
			let mod=await import(ep);
			this.chain.addPlugin(mod.default);
		}
	}

	async listen(port) {
		if (port)
			this.port=port;

		let requestListener=createRequestListener(this.jsonRpcServer.handleRequest);
		this.server=http.createServer(requestListener);

		await new Promise((resolve, reject)=>{
			this.server.listen(this.port,err=>{
				if (err)
					return reject(err);

				resolve();
			});
		});

		//console.log("listen..");
	}
}

export async function startPluginBridge(options={}) {
	if (!options.keyword)
		options.keyword="pred-plugin";

	if (!options.exportPath)
		options.exportPath="pred-hooks";

	let bridge=new PluginBridge(options);
	await bridge.loadPlugins();

	if (options.port)
		await bridge.listen(options.port);

	return bridge;
}
