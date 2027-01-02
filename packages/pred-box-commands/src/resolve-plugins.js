import fs, {promises as fsp} from "fs";
import path from "path";
import {resolveAllExports} from "resolve-import";
import resolvePackagePath from "resolve-package-path";
import {arrayify} from "./js-util.js";

class PluginResolver {
	constructor({cwd, keyword, exportPath, conditions}) {
		this.pkgDir=cwd;
		this.keyword=keyword;
		this.exportPath=exportPath;
		if (!this.exportPath.startsWith("."))
			this.exportPath="./"+this.exportPath;

		this.conditions=conditions;
		this.moduleInfos=[];
		this.moduleInfosByName={};
	}

	async load() {
		this.moduleInfos=[];
		this.moduleInfosByName={};
		await this.processPackagePath(this.pkgDir,true);
	}

	async processPackagePath(pkgPath, root) {
		let pkgJsonPath=path.join(pkgPath,"package.json");
		let pkg=JSON.parse(await fsp.readFile(pkgJsonPath));
		if (!root &&
				this.keyword &&
				!arrayify(pkg.keywords).includes(this.keyword))
			return;

		if (path.basename(pkgPath)!=pkg.name)
			throw new Error("Unexpected module name / path: "+pkgPath);

		if (this.moduleInfosByName[pkg.name]) {
			if (this.moduleInfosByName[pkg.name].version!=pkg.version)
				throw new Error(
					"Conflicting plugin versions: "+pkg.name+": "+
					pkg.version+" / "+this.moduleInfosByName[pkg.name].version
				);
			return;
		}

		if (pkg.type!="module")
			throw new Error("Not a module: "+pkgPath);

		let allExports=await resolveAllExports(pkgJsonPath,{conditions: this.conditions});
		if (allExports[this.exportPath]) {
			let moduleInfo={
				name: pkg.name,
				version: pkg.version,
				description: pkg.description,
				exportPathname: allExports[this.exportPath].pathname,
				/*defaultEnabled: true,
				internal: false*/
			};

			/*if (this.defaultEnableKey &&
					pkg.hasOwnProperty(this.defaultEnableKey))
				moduleInfo.defaultEnabled=pkg[this.defaultEnableKey];

			if (this.internalKey)
				moduleInfo.internal||=Boolean(pkg[this.internalKey]);

			if (this.internal.includes(pkg.name) || root)
				moduleInfo.internal=true;

			if (moduleInfo.internal && !moduleInfo.defaultEnabled)
				throw new Error("Internal plugins can't be disabled by default.");*/

			this.moduleInfos.push(moduleInfo);
			this.moduleInfosByName[pkg.name]=moduleInfo;
		}

		let deps=pkg.dependencies??{};
		for (let depName in deps) {
			//console.log("resolve "+depName+" pkgPath: "+pkgPath);

			let p=resolvePackagePath(depName,pkgPath);
			if (!p)
				throw new Error("cannot resolve: "+depName+" (from "+pkgPath+")");

			await this.processPackagePath(path.dirname(p));
		}

		/*if (this.workspaceKey && pkg[this.workspaceKey]) {
			let workspaces=arrayify(pkg[this.workspaceKey]);
			for (let workspace of workspaces) {
				for (let dir of await fsp.readdir(path.join(pkgPath,workspace))) {
					let p=path.join(pkgPath,workspace,dir);
					await this.processPackagePath(p);
				}
			}
		}*/
	}

	async getPluginEntrypoints() {
		await this.load();
		//console.log(this.moduleInfos);
		return this.moduleInfos.map(info=>info.exportPathname);
	}
}

export async function resolvePluginEntrypoints({cwd, exportPath, conditions, keyword}) {
	let pluginResolver=new PluginResolver({cwd, exportPath, conditions, keyword});
	return await pluginResolver.getPluginEntrypoints();
}