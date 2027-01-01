export class ResolvablePromise extends Promise {
    constructor(executor) {
        let resolve, reject;

        super((res, rej) => {
            resolve = res;
            reject = rej;

            if (executor) {
                executor(res, rej);
            }
        });

        this.resolve = resolve;
        this.reject = reject;
    }
}

export class AsyncInit extends EventTarget {
    constructor() {
        super();
        this.initPromise=new ResolvablePromise();
        Promise.resolve().then(async ()=>{
            try {
                await this.init();
                this.readyState="ready";
                this.initPromise.resolve();
                this.dispatchEvent(new Event("readyStateChange"));
            }

            catch (e) {
                this.readyState="error";
                this.error=e;
                this.initPromise.reject(e);
                this.dispatchEvent(new Event("readyStateChange"));
            }
        });
    }
}

export function pathSplit(pathString) {
    return pathString.split("/").filter(s=>s.length);
}
