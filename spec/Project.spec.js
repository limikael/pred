import Project from "../src/project/Project.js";

describe("Project",()=>{
	it("can start",async ()=>{
		let project=new Project("mock/1",{serviceWorker: false});
		await project.initPromise;
		expect(project.readyState).toEqual("ready");

		//let f=await project.sandbox.fs.readdir(project.rootPath);
		//console.log(f);

		let files=await project.listFiles();
		//console.log(files);
	});
});
