import pathe from "pathe";
import {sandboxRun} from "../utils/lifo-util.js";

export async function initGithubProject(sandbox, repositoryPath, githubProject) {
	const gitDirectory = `${repositoryPath}/.git`;
	if (await sandbox.fs.exists(gitDirectory)) {
		console.log("init git project: pull");
		await sandboxRun(sandbox,"git",["pull"],{cwd: repositoryPath});
	} else {
		console.log("init git project: clone");
		const remoteUrl = `https://github.com/${githubProject}.git`;
		await sandboxRun(sandbox,"git",["clone",remoteUrl,repositoryPath]);
	}
}

export async function initMockProject(fs, rootPath) {
	await fs.mkdir(rootPath,{recursive: true});
	await fs.mkdir(pathe.join(rootPath,"src"),{recursive: true});
	await fs.mkdir(pathe.join(rootPath,"node_modules"),{recursive: true});

	await fs.writeFile(pathe.join(rootPath,"package.json"),JSON.stringify({
		"name": "mock-project",
	}));

	await fs.writeFile(pathe.join(rootPath,"src/hello.js"),`console.log("hello");`);
}

export async function readProjectTree(fs, rootPath) {
		const excludedDirectories = new Set(['.git', 'node_modules']);
		const excludedFiles=[".node_modules.zip"];

		const treePaths = new Set();
		const readDirectory = async (absolutePath, relativePath = '') => {
			const entries = await fs.readdir(absolutePath);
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
					if (!excludedFiles.includes(entry.name))
						items.push({ id: path, label: entry.name, path });
				}
			}

			return items;
		};

		const files = await readDirectory(rootPath);
		return files;

}