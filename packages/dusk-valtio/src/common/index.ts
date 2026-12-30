/** 判断任意值是否为 Promise / thenable（覆盖原生 Promise、axios、第三方 thenable） */
export function isThenable(value: unknown): value is PromiseLike<unknown> {
    return (
        value !== null &&
        (typeof value === 'object' || typeof value === 'function') &&
        typeof (value as { then?: unknown }).then === 'function'
    );
}

export function isAsyncFunction(fn: Function): boolean {
    return Object.prototype.toString.call(fn) === '[object AsyncFunction]';
}

export function noop(...args: any[]): void {}

export * from './proxy.ts';
