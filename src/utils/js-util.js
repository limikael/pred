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