import { proxy, snapshot, subscribe } from 'valtio';
import {
    CreateValtioModelInterceptorOptions,
    CreateValtioModelOptions, DuskValtio, DvPluginContext, Derived, DerivedReturnType,
    ValtioModel, ValtioModelLifecycle,
} from '@/types';

import { _proxy, isAsyncFunction } from '@/common';
import { deepClone } from 'valtio/utils';
import { plugins as _plugins, getInterceptorApplyFunctions, applyFunctions, asyncApplyFunctions } from '@/plugin';
import { computed } from 'valtio-reactive';

export function createStore<S extends object, A extends object, D extends Derived<S>>(
    options: CreateValtioModelOptions<S, A, D>): ValtioModel<S, A, D> & A & S & DerivedReturnType<D> {
    return createValtioModel(options);
}

export function createValtioModel<S extends object, A extends object, D extends Derived<S>>(
    options: CreateValtioModelOptions<S, A, D>,
): ValtioModel<S, A, D> & A & S & DerivedReturnType<D> {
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

    const model: ValtioModel<S, A, D> = {
        $namespace: namespace,
        $state,
        // $actions: actions as WithUnderscorePrefix<A>,    // todo 拼接 _add 已完成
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

        // 方式1: 可以$derived.set，但是下次修改依赖会被刷掉，不允许 model set，因为被 Proxy 拦截了，可以使用 useDerived 监听
        $derived: {} as DerivedReturnType<D>,

        // 方式2: 严格不允许$derived.set,但是无法使用useDerived
        // $derived: proxy({}) as D,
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
    }) as ValtioModel<S, A, D> & A & S & DerivedReturnType<D>;

    for (const name of Object.keys(state)) {
        // 可以让model.出$state 的属性
        _proxy(model, '$state', name);
    }

    const _derived = {};
    for (const key of Object.keys(derived)) {
        const fn = derived[key];
        if (typeof fn === 'function') {
            // 1.
            _derived[key] = fn.bind($state);
            Object.defineProperty($state, key, {
                get: () => model.$derived[key], enumerable: false,
            });
            // Object.defineProperty($state, key, { get: _derived[key], enumerable: false });
            // 2.JSON.stringify($state) 无值  JSON.stringify($derived) 有值,不允许 $derived.set
            // model.$derived[key] = fn.bind(model.$state);
            // Object.defineProperty($state, key, { get: model.$derived[key], enumerable: false });
            // Object.defineProperty(model.$derived, key, { get: () => $state[key], enumerable: true });

            // common部分，允许model直接访问$derived.xxx
            _proxy(model, '$derived', key);
        }
    }
    // 方式1 必备 转换对象为proxy
    model.$derived = computed(_derived as any);

    const interceptorOptions: CreateValtioModelInterceptorOptions = {
        sync: [],
        async: [],
    };
    plugins?.forEach(plugin => {
        const [applyFunctions, asyncApplyFunctions] = getInterceptorApplyFunctions(plugin);
        interceptorOptions.sync?.push(...applyFunctions);
        interceptorOptions.async?.push(...asyncApplyFunctions);
    });

    for (const name of Object.keys(model.$actions)) {
        const fn = model.$actions[name];
        if (typeof fn === 'function') {
            // 存私有无插件函数
            model.$methods[name] = fn.bind(ctx);
            model.$actions[name] = createInterceptedAction(fn, ctx, interceptorOptions).bind(ctx);
            // model.$actions['_' + name] = fn.bind(ctx);
            _proxy(model, '$actions', name);
        }
    }

    model.$plugins.forEach(plugin => {
        plugin.setup?.(ctx, options);
    });

    const lifecycle = {} as ValtioModelLifecycle<S, A, D>;
    if (onStateChange) {
        lifecycle.onStateChange = onStateChange?.bind(ctx);
    }
    if (onInitialization) {
        lifecycle.onInitialization = onInitialization?.bind(ctx);
        // model.$plugins.forEach(plugin => {
        //     plugin.beforeInitialization?.(ctx, options);
        // });
        lifecycle.onInitialization.call(ctx);
        // model.$plugins.forEach(plugin => {
        //     plugin.afterInitialization?.(ctx, options);
        // });
    }
    createSubscribe(model, lifecycle);
    return ctx;
}


function createInterceptedAction<F extends Function>(
    fn: F,
    model: any,
    middleware: CreateValtioModelInterceptorOptions,
) {
    const isAsync = isAsyncFunction(fn);
    const { async = [], sync = [] } = middleware;
    if (isAsync) {
        return new Proxy(fn, {
            apply: createAsyncMiddlewarePipeline([...(asyncApplyFunctions || []), ...async], model),
        });
    } else {
        return new Proxy(fn, {
            apply: createSyncMiddlewarePipeline([...(applyFunctions || []), ...sync], model),
        });
    }
}

function createSubscribe<S extends object = any, A extends object = any, D extends Derived<S> = Derived<S>>(
    model: ValtioModel<S, A, D>,
    lifecycle: ValtioModelLifecycle<S, A, D>,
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

function createSyncMiddlewarePipeline(
    middlewares: DuskValtio.ApplyFunction<any>[],
    model: any,
) {
    return function(target: Function, thisArg: any, argArray: any[]): any {
        const ctx = createMiddlewareContext(model, argArray, { target, thisArg, argArray });
        const dispatch = makeDispatcher(
            middlewares.length,
            () => Reflect.apply(target, thisArg, argArray),
            (i, next) => middlewares[i](ctx, next),
        );
        return dispatch(0);
    };
}

function createAsyncMiddlewarePipeline(
    middlewares: DuskValtio.AsyncApplyFunction<any>[],
    model: any,
) {
    return async function(target: Function, thisArg: any, argArray: any[]): Promise<any> {
        const ctx = createMiddlewareContext(model, argArray, { target, thisArg, argArray });
        const dispatch = makeDispatcher(
            middlewares.length,
            () => Reflect.apply(target, thisArg, argArray),
            (i, next) => middlewares[i](ctx, async () => await next()),  // ← 异步 here
        );
        // dispatch 返回的可能是 Promise（中间件异步）或值（中间件同步但异步版语义）
        return await dispatch(0);
    };
}

function createMiddlewareContext(model, args, origin): DvPluginContext {
    return {
        model,
        params: args,
        origin,
    };
}

