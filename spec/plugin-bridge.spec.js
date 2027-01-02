import {startPluginBridge} from "../packages/pred-box-commands/src/plugin-bridge.js";
import {resolvePluginEntrypoints} from "../packages/pred-box-commands/src/resolve-plugins.js";
import path from "node:path";
import {jsonRpcClient} from "../src/utils/JsonRpcClient.js";
import fs, {promises as fsp} from "fs";

describe("plugin-bridge",()=>{
	it("can resolve plugins",async ()=>{
		await fsp.rm(path.join(import.meta.dirname,"./data/testproject/node_modules"),{recursive: true, force: true});
		await fsp.cp(
			path.join(import.meta.dirname,"./data/testproject/node_modules.keep"),
			path.join(import.meta.dirname,"./data/testproject/node_modules"),
			{recursive: true, force: true}
		);

		let projectDir=path.join(import.meta.dirname,"./data/testproject");
		let eps=await resolvePluginEntrypoints({cwd: projectDir, exportPath: "pred-hooks", keyword: "pred-plugin"});
		//console.log(eps);

		expect(eps.length).toEqual(2);
	});

	it("can load plugins",async ()=>{
		await fsp.rm(path.join(import.meta.dirname,"./data/testproject/node_modules"),{recursive: true, force: true});
		await fsp.cp(
			path.join(import.meta.dirname,"./data/testproject/node_modules.keep"),
			path.join(import.meta.dirname,"./data/testproject/node_modules"),
			{recursive: true, force: true}
		);

		let projectDir=path.join(import.meta.dirname,"./data/testproject");
		let bridge=await startPluginBridge({cwd: projectDir, port: 8080});

		let res=await bridge.chain.testhook();
		expect(res).toEqual(123);

		let client=jsonRpcClient("http://localhost:8080");
		res=await client.testfunc();

		//let client=await 

	});
});