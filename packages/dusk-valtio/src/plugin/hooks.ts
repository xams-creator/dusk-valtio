import { isThenable } from '@/common';
import { DvPluginContext, Derived, HookInterceptor, UnifiedApply } from '@/types';

/**
 * 将声明式钩子编译为统一拦截器。
 * 同步与异步路径语义对称：钩子自身抛出的错误不会被自身的 onError 二次捕获。
 */
export function compileHooks<S extends object, A extends object, D extends Derived<S>>(
    hooks: HookInterceptor<S, A, D>,
): UnifiedApply<DvPluginContext<S, A, D>> {
    return (ctx, next) => {
        hooks.before?.(ctx);
        const settleValue = (value: unknown) => {
            if (!hooks.after) return value;
            const nextValue = hooks.after(ctx, value);
            // 未显式返回替代值 -> 透传原返回值，避免副作用钩子吞掉结果
            return nextValue === undefined ? value : nextValue;
        };
        const settleError = (error: unknown): unknown => {
            if (!hooks.onError) throw error;
            const handled = hooks.onError(ctx, error);
            // 未显式返回替代值 -> 原样重抛，避免静默吞错
            if (handled === undefined) throw error;
            return handled;
        };
        try {
            const result = next();
            ctx.isAsync = isThenable(result);
            if (isThenable(result)) {
                return Promise.resolve(result).then(settleValue, settleError);
            }
            return settleValue(result);
        } catch (error) {
            return settleError(error);
        }
    };
}

/** 底层 apply 的轻量辅助器：把 thenable 分流压成一次调用 */
export function tapResult<T>(
    value: T,
    hooks: {
        onFulfill?: (v: Awaited<T>) => unknown;
        onReject?: (e: unknown) => unknown;
    },
): any {
    const { onFulfill, onReject } = hooks;
    const fulfill = (v: any) => {
        if (!onFulfill) return v;
        const nextValue = onFulfill(v);
        return nextValue === undefined ? v : nextValue;
    };
    if (isThenable(value)) {
        return Promise.resolve(value).then(
            fulfill,
            onReject
                ? error => {
                    const handled = onReject(error);
                    return handled === undefined ? Promise.reject(error) : handled;
                }
                : error => {
                    throw error;
                },
        );
    }
    try {
        return fulfill(value as any);
    } catch (error) {
        if (!onReject) throw error;
        const handled = onReject(error);
        if (handled === undefined) throw error;
        return handled;
    }
}
