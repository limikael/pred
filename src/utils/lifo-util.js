function quoteShellArgument(value) {
	return `'${String(value).replaceAll("'", "'\\''")}'`;
}

function serializeCommand(cmd, args) {
	return String(cmd)+args.map((arg)=>" "+quoteShellArgument(arg)).join("");
}

export async function sandboxRun(sandbox, cmd, args=[], options={}) {
	const result=await sandbox.commands.run(serializeCommand(cmd,args),options);
	if (result.exitCode!==0) {
		throw new Error(result.stderr.trim() || result.stdout.trim() || `Cmd ${cmd} failed, code: ${result.exitCode}`);
	}

	return result;
}

export class BackgroundProcess {
	constructor(sandbox, process) {
		this.sandbox=sandbox;
		this.pid=process.pid;
		this.command=process.command;
		this.args=process.args.slice(1);
		this.cwd=process.cwd;
		this.exited=process.promise;
	}

	get status() {
		return this.sandbox.kernel.processRegistry.get(this.pid)?.status ?? 'exited';
	}

	kill(signal) {
		return this.sandbox.kernel.processRegistry.kill(this.pid,signal);
	}

	wait() {
		return this.exited;
	}
}

export async function sandboxSpawn(sandbox, cmd, args=[], options={}) {
	const registry=sandbox.kernel.processRegistry;
	const existingPids=new Set(registry.getAllPIDs());
	const command=String(cmd);
	const commandArgs=args.map(String);
	const result=await sandbox.commands.run(`${serializeCommand(command,commandArgs)} &`,options);
	if (result.exitCode!==0) {
		throw new Error(result.stderr.trim() || result.stdout.trim() || `Cmd ${command} failed, code: ${result.exitCode}`);
	}

	const candidate=registry.getAll()
		.filter((process)=>!existingPids.has(process.pid)
			&& process.command===command
			&& process.args.slice(1).length===commandArgs.length
			&& process.args.slice(1).every((arg,index)=>arg===commandArgs[index])
			&& (!options.cwd || process.cwd===options.cwd))
		.sort((left,right)=>right.startTime-left.startTime)[0];
	if (!candidate)
		throw new Error(`Could not find background process for: ${command}`);

	return new BackgroundProcess(sandbox,candidate);
}
