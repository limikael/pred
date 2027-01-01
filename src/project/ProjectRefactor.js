import {Sandbox} from '@lifo-sh/core';

jasmine.DEFAULT_TIMEOUT_INTERVAL=30000;

export default class ProjectRefactor {
	constructor() {

	}

	async init() {
		this.sandbox=await Sandbox.create();

		await this.sandbox.fs.writeFile("/bin/test.mjs",`
			console.log('hello'); 
			for (let i=0; i<10; i++) {
				console.log("tick: "+i);
				await new Promise(r=>setTimeout(r,1000));
			}
		`);

		/*let pid=this.sandbox.kernel.processRegistry.spawn({
			command: "node",
			args: ["/bin/test.mjs"]
		});

		console.log(pid);*/

		let p=await this.sandbox.commands.run("node /bin/test.mjs &",{
	        onStdout: chunk => console.log(chunk),
	        onStderr: chunk => console.error(chunk),
    	});

		//console.log(await this.sandbox.processes());
		console.log(this.sandbox.kernel.processRegistry.getAll());
	
		await new Promise(r=>setTimeout(r,2000));
	}
}