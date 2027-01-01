import Project from "../src/project/Project.js";

jasmine.DEFAULT_TIMEOUT_INTERVAL=30000;

describe("Project",()=>{
	it("can init github",async ()=>{
		let project=new Project("github/limikael/pred-test");
		await project.initPromise;
		expect(project.readyState).toEqual("ready");

		await project.sandbox.fs.rm("/projects/github/limikael/pred-test/node_modules",{recursive: true});

		/*let files=await project.listFiles();
		console.log(files);*/

		let bytes=await project.sandbox.exportSnapshot();

		let project2=new Project("github/limikael/pred-test",{
			snapshot: bytes
		});
		await project2.initPromise;

		/*let files2=await project2.listFiles();
		console.log(files2);*/
	});
});
