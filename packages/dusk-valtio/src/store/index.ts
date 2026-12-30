import { proxy, snapshot, subscribe } from 'valtio';
import {
    CreateStoreInterceptorOptions,
    CreateStoreOptions,
    DvPluginContext,
    Derived,
    DerivedReturnType,
    UnifiedApply,
    Store,
    StoreLifecycle,
} from '@/types';

import { _proxy, isAsyncFunction, isThenable } from '@/common';
import { deepClone } from 'valtio/utils';
import { plugins as _plugins, getInterceptorApplyFunctions, applyFunctions } from '@/plugin';
import { withCallFrame, type CallFrame } from '@/plugin/context';
import { computed } from 'valtio-reactive';

export function createStore<S extends object, A extends object, D extends Derived<S>>(
    options: CreateStoreOptions<S, A, D>,
): Store<S, A, D> & A & S & DerivedReturnType<D> {
    const {
        namespace,
        actions = {},
        derived = {},
        initialState,
        onInitialization,
        onStateChange,
        plugins = [],
    } = options;
    if (!namespace) {
        throw new Error('`namespace` is a required option for model');
    }
    if (!initialState) {
        throw new Error(
            'You must provide an `initialState` value that is not `undefined`. You may have misspelled `initialState`',
        );
    }
    const state = typeof initialState == 'function' ? initialState(namespace) : initialState;
    const $state = proxy(deepClone(state));

    function reset(_initialState: S) {
        Object.keys(_initialState).forEach(key => {
            $state[key] = _initialState[key];
        });
    }

    const model: Store<S, A, D> = {
        $namespace: namespace,
        $state,
        $actions: actions as A,
        $methods: {} as A,
        $reset() {
            reset(deepClone(state));
        },
        $$reset() {
            if (typeof initialState == 'function') {
                reset(initialState(namespace));
                return;
            }
            this.$reset();
        },
        $plugins: [..._plugins, ...plugins],
        $derived: {} as DerivedReturnType<D>,
    };

    const ctx = new Proxy(model, {
        get(target, prop) {
            if (prop in model.$actions)
                return model.$actions[prop as keyof typeof model.$actions];
            if (prop in target)
                return target[prop as keyof typeof target];
            return model.$state[prop as keyof typeof model.$state];
        },
        has(target, prop) {
            return prop in target || prop in model.$actions || prop in model.$state;
        },
        set(target, prop, value) {
            if (prop in model.$derived) {
                throw new Error(`Cannot set derived "${String(prop)}"`);
            }
            if (prop in model.$state) {
                model.$state[prop] = value;
            } else {
                target[prop] = value;
            }
            return true;
        },
    }) as Store<S, A, D> & A & S & DerivedReturnType<D>;

    for (const name of Object.keys(state)) {
        _proxy(model, '$state', name);
    }

    const _derived = {};
    for (const key of Object.keys(derived)) {
        const fn = derived[key];
        if (typeof fn === 'function') {
            _derived[key] = fn.bind($state);
            Object.defineProperty($state, key, {
                get: () => model.$derived[key], enumerable: false,
            });
            _proxy(model, '$derived', key);
        }
    }
    model.$derived = computed(_derived as any);

    // 统一收集局部插件拦截器，不再区分 sync / async
    const interceptorOptions: CreateStoreInterceptorOptions = {
        apply: [],
    };
    plugins?.forEach(plugin => {
        interceptorOptions.apply.push(...getInterceptorApplyFunctions(plugin));
    });

    for (const name of Object.keys(model.$actions)) {
        const fn = model.$actions[name];
        if (typeof fn === 'function') {
            // 存原始无插件方法
            model.$methods[name] = fn.bind(ctx);
            model.$actions[name] = createInterceptedAction(
                fn,
                ctx,
                name,
                [...applyFunctions, ...interceptorOptions.apply],
            ).bind(ctx);
            _proxy(model, '$actions', name);
        }
    }

    model.$plugins.forEach(plugin => {
        plugin.setup?.(ctx, options);
    });

    const lifecycle = {} as StoreLifecycle<S, A, D>;
    if (onStateChange) {
        lifecycle.onStateChange = onStateChange?.bind(ctx);
    }
    if (onInitialization) {
        lifecycle.onInitialization = onInitialization?.bind(ctx);
        lifecycle.onInitialization.call(ctx);
    }
    createSubscribe(model, lifecycle);
    return ctx;
}

/** 统一 action 拦截器：洋葱模型 + 调用链上下文 + 结果 thenable 分派 */
function createInterceptedAction<F extends Function>(
    fn: F,
    model: any,
    name: string,
    middlewares: UnifiedApply[],
) {
    const declaredAsync = isAsyncFunction(fn); // 包装期计算一次
    return new Proxy(fn, {
        apply(target, thisArg, argArray) {
            return withCallFrame(name, frame => {
                const ctx = createMiddlewareContext(
                    model,
                    argArray,
                    { target, thisArg, argArray },
                    name,
                    frame,
                    declaredAsync
                );
                const dispatch = makeDispatcher(
                    middlewares.length,
                    () => Reflect.apply(target, thisArg, argArray),
                    (i, next) => middlewares[i](ctx, next),
                );
                const result = dispatch(0);
                const async = isThenable(result);
                ctx.isAsync = async;
                return async ? Promise.resolve(result) : result;
            });
        },
    });
}

function createSubscribe<S extends object = any, A extends object = any, D extends Derived<S> = Derived<S>>(
    model: Store<S, A, D>,
    lifecycle: StoreLifecycle<S, A, D>,
) {
    let oldState = snapshot(model.$state);
    subscribe(model.$state, () => {
        const newState = snapshot(model.$state);
        if (oldState !== newState) {
            (lifecycle as any)?.onStateChange?.(newState, oldState);
            oldState = newState;
        }
    });
}

/** 通用调度器：只负责 index 守卫 + 终点分发 */
function makeDispatcher(
    size: number,
    final: () => any,
    invoke: (i: number, next: () => any) => any,
): (i: number) => any {
    let index = -1;
    const dispatch = (i: number): any => {
        if (i <= index) throw new Error('next() called multiple times');
        index = i;
        return i === size ? final() : invoke(i, () => dispatch(i + 1));
    };
    return dispatch;
}

function createMiddlewareContext(
    model: any,
    args: any[],
    origin: { target: Function; thisArg: any; argArray: any[] },
    name: string,
    frame: CallFrame,
    declaredAsync: boolean,
): DvPluginContext {
    return {
        model,
        action: name,
        fullName: `${model.$namespace}/${name}`,
        params: args,
        origin,
        depth: frame.depth,
        callId: frame.callId,
        timestamp: Date.now(),
        getState: () => snapshot(model.$state),
        declaredAsync
    };
}
