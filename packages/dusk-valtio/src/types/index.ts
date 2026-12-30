import { Snapshot } from 'valtio';

export type Derived<S = any> = Readonly<Record<string, (this: S) => any>>;
export type DerivedReturnType<D extends Derived> = Readonly<{
    [K in keyof D]: ReturnType<D[K]>;
}>;

export interface CreateStoreOptions<
    S extends object = any,
    A extends object = any,
    D extends Derived<S> = Derived<S>,
> extends StoreLifecycle<S, A, D> {
    namespace: string;
    initialState: S | InitialStateProvider<S>;
    actions?: A & ThisType<Store<S, A, D> & A & S & DerivedReturnType<D>>;
    plugins?: DvPlugin[];
    derived?: D & ThisType<S & DerivedReturnType<D>>;
}

export interface Store<
    S extends object = any,
    A extends object = any,
    D extends Derived = Derived<S>,
> extends StoreLifecycle<S, A, D> {
    readonly $namespace: string;
    $state: S;
    $actions: A;
    $methods: A;
    $reset: () => void;
    $$reset: () => void;
    $plugins: DvPlugin[];
    $derived: DerivedReturnType<D>;
}

export type WithUnderscorePrefix<T> = T & {
    [K in keyof T as `_${string & K}`]: T[K];
};

export type InitialStateProvider<S> = (namespace: string) => S;

export interface StoreLifecycle<
    S extends object = any,
    A extends object = any,
    D extends Derived<S> = Derived<S>,
> {
    onInitialization?: (this: ThisTypeValtioModelLifecycle<S, A, D>) => void;
    onFinalize?: (this: ThisTypeValtioModelLifecycle<S, A, D>) => void;
    onStateChange?: (
        this: ThisTypeValtioModelLifecycle<S, A, D>,
        newState: Readonly<Snapshot<S> & DerivedReturnType<D>>,
        oldState: Readonly<Snapshot<S> & DerivedReturnType<D>>,
    ) => void;
}

export type ThisTypeValtioModelLifecycle<
    S extends object,
    A extends object,
    D extends Derived<S>,
> = A &
    S &
    DerivedReturnType<D> &
    Omit<Store<S, A, D>, 'onInitialization' | 'onFinalize' | 'onStateChange' | '$derived'>;

export declare namespace DuskValtio {
    export type ApplyFunction<T> = (ctx: T, next: DuskValtio.Next) => any;
    export type Next = () => any;
    /** @deprecated 统一使用 ApplyFunction */
    export type AsyncApplyFunction<T> = (ctx: T, next: DuskValtio.AsyncNext) => Promise<any>;
    export type AsyncNext = () => Promise<any>;
}

export type UnifiedApply<T = any> = DuskValtio.ApplyFunction<T>;

/** 声明式钩子拦截器：由框架统一处理同步 / thenable 分流 */
export interface HookInterceptor<
    S extends object = any,
    A extends object = any,
    D extends Derived<S> = Derived<S>,
> {
    before?: (ctx: DvPluginContext<S, A, D>) => void;
    after?: (ctx: DvPluginContext<S, A, D>, result: unknown) => unknown;
    /** 未显式返回替代值时，异常会原样重抛 */
    onError?: (ctx: DvPluginContext<S, A, D>, error: unknown) => unknown;
}

export interface DuskValtioManager {
    version: string;
    plugins: DvPlugin[];
    use(plugin: DvPlugin): this;
}

export interface DvPlugin<
    S extends object = any,
    A extends object = any,
    D extends Derived<S> = Derived<S>,
> {
    name: string;
    order?: number;
    enable?: boolean;
    setup?: (model: Store<S, A, D>, options: CreateStoreOptions<S, A, D>) => void;
    beforeInitialization?: (model: Store<S, A, D>, options: CreateStoreOptions<S, A, D>) => void;
    afterInitialization?: (model: Store<S, A, D>, options: CreateStoreOptions<S, A, D>) => void;
    interceptor?: HookInterceptor<S, A, D> & {
        /** 完全控制调用链的底层拦截器（逃生舱，与钩子互斥且优先） */
        apply?: UnifiedApply<DvPluginContext<S, A, D>>;
        /** @deprecated 兼容旧版，建议迁移到 before / after / onError */
        sync?: { apply: DuskValtio.ApplyFunction<DvPluginContext<S, A, D>> };
        /** @deprecated 兼容旧版 */
        async?: { apply: DuskValtio.AsyncApplyFunction<DvPluginContext<S, A, D>> };
    };
}

export interface DvPluginContext<
    S extends object = any,
    A extends object = any,
    D extends Derived<S> = Derived<S>,
> {
    /** store proxy，同时具有 state 字段与 action 方法 */
    model: Store<S, A, D> & A & S & DerivedReturnType<D>;
    /** action 函数名 */
    action: string;
    /** `${namespace}/${action}` */
    fullName: string;
    /** 调用参数数组 */
    params: any[];
    origin: {
        target: Function;
        thisArg: any;
        argArray: any[];
    };
    /** 调用深度：最外层 action 为 0 */
    depth: number;
    /** 同一次外层调用链共享的 ID */
    callId: string;
    /** action 的函数语法声明是否为 async function；仅作预判，运行时类型以 isAsync 为准 */
    declaredAsync: boolean
    /** 结果产生后由框架按返回值是否 thenable 填入；before 阶段为 undefined */
    isAsync?: boolean;
    timestamp: number;
    /** 按需读取状态快照，不主动采集以避免性能损耗 */
    getState: () => Readonly<Snapshot<S>>;
}

export interface CreateStoreInterceptorOptions<
    S extends object = any,
    A extends object = any,
    D extends Derived<S> = Derived<S>,
> {
    apply: UnifiedApply<DvPluginContext<S, A, D>>[];
}
