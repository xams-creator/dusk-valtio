import { Snapshot } from 'valtio';

export type Derived<S = any> = Readonly<Record<string, (this: S) => any>>
export type DerivedReturnType<D extends Derived> = Readonly<{
    [K in keyof D]: ReturnType<D[K]>
}>

export interface CreateValtioModelOptions<S extends object = any, A extends object = any, D extends Derived<S> = Derived<S>> extends ValtioModelLifecycle<S, A, D> {
    namespace: string;
    initialState: S | InitialStateProvider<S>;
    actions?: A & ThisType<ValtioModel<S, A, D> & A & S & DerivedReturnType<D>>;
    plugins?: DvPlugin[];
    derived?: D & ThisType<S & DerivedReturnType<D>>;
}


export interface ValtioModel<S extends object = any, A extends object = any, D extends Derived = Derived<S>> extends ValtioModelLifecycle<S, A, D> {
    readonly $namespace: string;
    $state: S;
    // $actions: WithUnderscorePrefix<A>;// todo 拼接 _add 已完成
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

export type ThisTypeValtioModelLifecycle<S extends object, A extends object, D extends Derived<S>> =
    A
    & S
    & DerivedReturnType<D>
    & Omit<ValtioModel<S, A, D>, | 'onInitialization' | 'onFinalize' | 'onStateChange' | '$derived'>

export interface ValtioModelLifecycle<S extends object = any, A extends object = any, D extends Derived<S> = Derived<S>> {
    onInitialization?: (this: ThisTypeValtioModelLifecycle<S, A, D>) => void;
    onFinalize?: (this: ThisTypeValtioModelLifecycle<S, A, D>) => void;
    onStateChange?: (
        this: ThisTypeValtioModelLifecycle<S, A, D>,
        newState: Readonly<Snapshot<S> & DerivedReturnType<D>>,
        oldState: Readonly<Snapshot<S> & DerivedReturnType<D>>,
    ) => void;
}

export interface CreateValtioModelInterceptorOptions<S extends object = any, A extends object = any, D extends Derived = Derived<S>> {
    sync?: DuskValtio.ApplyFunction<DvPluginContext<S, A, D>>[];
    async?: DuskValtio.AsyncApplyFunction<DvPluginContext<S, A, D>>[];
}


export declare namespace DuskValtio {

    type ApplyFunction<T> = (ctx: T, next: DuskValtio.Next) => any;
    type Next = () => any;

    type AsyncApplyFunction<T> = (ctx: T, next: DuskValtio.AsyncNext) => Promise<any>;
    type AsyncNext = () => Promise<any>;
}


export interface DuskValtioManager {
    version: string;
    plugins: DvPlugin[];

    use(plugin: DvPlugin): this;
}


export interface DvPlugin<S extends object = any, A extends object = any, D extends Derived<S> = Derived<S>> {
    name: string;
    order?: number;
    enable?: boolean;

    setup?: (model: ValtioModel<S, A, D>, options: CreateValtioModelOptions<S, A, D>) => void;

    // model 状态初始化之前
    beforeInitialization?: (model: ValtioModel<S, A, D>, options: CreateValtioModelOptions<S, A, D>) => void;

    // model 状态初始化之后
    afterInitialization?: (model: ValtioModel<S, A, D>, options: CreateValtioModelOptions<S, A, D>) => void;

    interceptor?: {
        sync?: {
            apply: DuskValtio.ApplyFunction<DvPluginContext<S, A, D>>
        }
        async?: {
            apply: DuskValtio.AsyncApplyFunction<DvPluginContext<S, A, D>>
        }
    };
}

export interface DvPluginContext<S extends object = any, A extends object = any, D extends Derived = Derived<S>> {
    model: ValtioModel<S, A, D>;
    params: any[];
    origin: { target: Function; thisArg: any; argArray: any[] };
}
