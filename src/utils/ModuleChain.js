export default class ModuleChain {
    constructor() {
        this.modules = [];

        return new Proxy(this, {
            get(target, property, receiver) {
                if (property in target) {
                    return Reflect.get(target, property, receiver);
                }

                return (...args) => target.call(property, ...args);
            }
        });
    }

    addModule(module) {
        this.modules.push(module);
    }

    removeModule(module) {
        const index = this.modules.indexOf(module);

        if (index !== -1) {
            this.modules.splice(index, 1);
        }
    }

    call(method, ...args) {
        let index = 0;

        const next = () => {
            while (index < this.modules.length) {
                const module = this.modules[index++];
                const result = module[method]?.(...args);

                if (result && typeof result.then === "function") {
                    return Promise.resolve(result).then(next);
                }
            }
        };

        return next();
    }
}