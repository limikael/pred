export default class PluginChain {
    constructor(host) {
        this.plugins=[];
        this.host=host;

        return new Proxy(this, {
            get(target, property, receiver) {
                if (property in target)
                    return Reflect.get(target,property,receiver);

                return (...args)=>target.call(property,...args);
            }
        });
    }

    setHost(host) {
        if (host===this.host)
            return;

        this.host=host;
        this.createModules();
    }

    addPlugin(module) {
        this.plugins.push(module);
        this.createModules();
    }

    removePlugin(module) {
        const index=this.plugins.indexOf(module);
        if (index>=0)
            this.plugins.splice(index,1);

        this.createModules();
    }

    createModules() {
        this.modules=[];
        for (let plugin of this.plugins)
            this.modules.push(new plugin(this.host));
    }

    async call(method, ...args) {
        let index=0;

        for (let mod of this.modules) {
            if (mod[method]) {
                let res=await mod[method](...args)
                if (res!==undefined)
                    return res;
            }
        }
    }
}