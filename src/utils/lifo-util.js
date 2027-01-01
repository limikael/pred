function quoteShellArgument(value) {
	return `'${value.replaceAll("'", "'\\''")}'`;
}

export async function sandboxRun(sandbox, cmd, args=[], options={}) {
	let fullCmd=cmd+args.map(a=>" "+quoteShellArgument(a)).join("");
	let result=await sandbox.commands.run(fullCmd,options);
	if (result.exitCode !== 0) {
		throw new Error(result.stderr.trim() || result.stdout.trim() || `Cmd ${cmd} failed, code: ${result.exitCode}`);
	}

	return result;
}