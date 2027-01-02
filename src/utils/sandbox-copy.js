import {lstat, readdir, readFile} from 'node:fs/promises';
import {isAbsolute, join, resolve, posix} from 'node:path';
import path from "path";

/** Copy a local file or directory into a Lifo sandbox's virtual filesystem. */
export async function sandboxCopyTo(sandbox, localPath, sandboxPath) {
	if (!isAbsolute(sandboxPath)) {
		throw new Error(`Sandbox destination must be an absolute path: ${sandboxPath}`);
	}

	const sourcePath=resolve(localPath);
	const destinationPath=posix.normalize(sandboxPath);
	const sourceStat=await lstat(sourcePath);
	if (sourceStat.isSymbolicLink()) {
		throw new Error(`Cannot copy a symbolic link into the sandbox: ${sourcePath}`);
	}

	if (sourceStat.isFile()) {
		await sandbox.fs.mkdir(posix.dirname(destinationPath),{recursive:true});
		await sandbox.fs.writeFile(destinationPath,new Uint8Array(await readFile(sourcePath)));
		return;
	}

	if (!sourceStat.isDirectory()) {
		throw new Error(`Unsupported local file type: ${sourcePath}`);
	}

	await sandbox.fs.mkdir(destinationPath,{recursive:true});
	await copyDirectory(sandbox,sourcePath,destinationPath);
}

async function copyDirectory(sandbox,localDirectory,sandboxDirectory) {
	const entries=await readdir(localDirectory,{withFileTypes:true});
	for (const entry of entries) {
		const localEntry=join(localDirectory,entry.name);
		const sandboxEntry=posix.join(sandboxDirectory,entry.name);
		if (entry.isSymbolicLink()) {
			throw new Error(`Cannot copy a symbolic link into the sandbox: ${localEntry}`);
		}
		if (entry.isDirectory()) {
			await sandbox.fs.mkdir(sandboxEntry,{recursive:true});
			if (entry.name!="node_modules")
				await copyDirectory(sandbox,localEntry,sandboxEntry);
		} else if (entry.isFile()) {
			await sandbox.fs.writeFile(sandboxEntry,new Uint8Array(await readFile(localEntry)));
		} else {
			throw new Error(`Unsupported local file type: ${localEntry}`);
		}
	}
}
