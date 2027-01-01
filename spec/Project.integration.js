import Project from "../src/project/Project.js";

describe("Project",()=>{
	it("can init github",async ()=>{
		let project=new Project("github/limikael/pred-test");
		await project.initPromise;
		expect(project.readyState).toEqual("ready");

		let files=await project.listFiles();
		console.log(files);
	});
});
