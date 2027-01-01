import PluginChain from "../src/utils/PluginChain.js";

describe("PluginChain",()=>{
	it("can chain plugins",async ()=>{
		class Plugin1 {
			constructor(host) {
				this.host=host;
			}

			async hello() {
				return await this.host.test();
			}
		}

		class Host {
			async test() {
				return 123;
			}
		}

		let chain=new PluginChain(new Host());
		chain.addPlugin(Plugin1);

		expect(await chain.hello()).toEqual(123);
	});
});
