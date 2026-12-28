import ModuleChain from "../src/utils/ModuleChain.js";

describe("ModuleChain",()=>{
	it("can chain modules",()=>{
		let a={hello: (arr)=>arr.push("from a")};
		let b={hello: (arr)=>arr.push("from b")};

		let chain=new ModuleChain();
		chain.addModule(a);
		chain.addModule(b);

		let res=[];
		chain.hello(res);
		expect(res).toEqual(["from a","from b"]);
	});
});
