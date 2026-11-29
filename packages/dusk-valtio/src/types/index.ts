import { Snapshot } from 'valtio';

export type Derived<S = any> = Readonly<Record<string, (this: S) => any>>
export type DerivedReturnType<D extends Derived> = Readonly<{
    [K in keyof D]: ReturnType<D[K]>
}>

export interface CreateValtioModelOptions<S, A, D extends Derived> extends ValtioModelLifecycle<S, A, D> {
    namespace: string;
    initialState: S | InitialStateProvider<S>;
    actions?: A & ThisType<ValtioModel<S, A, D> & A & S & DerivedReturnType<D>>;
    plugins?: DvPlugin[];
    derived?: D & ThisType<S & DerivedReturnType<D>>;
}


export interface ValtioModel<S = any, A = any, D extends Derived = any> extends ValtioModelLifecycle<S, A, D> {
    readonly $namespace: string;
    $state: S;
    // $actions: WithUnderscorePrefix<A>;// todo 拼接 _add 已完成
    $actions: A;
    $methods: A;
    $reset: () => void;
    $plugins: DvPlugin<S, A, D>[];

    $derived: Readonly<D>;
}

export type WithUnderscorePrefix<T> = T & {
    [K in keyof T as `_${string & K}`]: T[K];
};


export type InitialStateProvider<S> = (namespace: string) => S;

export type ThisTypeValtioModelLifecycle<S, A, D extends Derived> =
    A
    & S
    & DerivedReturnType<D>
    & Omit<ValtioModel<S, A, D>, | 'onInitialization' | 'onFinalize' | 'onStateChange'>

export interface ValtioModelLifecycle<S, A, D extends Derived> {
    onInitialization?: (this: ThisTypeValtioModelLifecycle<S, A, D>) => void;
    onFinalize?: (this: ThisTypeValtioModelLifecycle<S, A, D>) => void;
    onStateChange?: (
        this: ThisTypeValtioModelLifecycle<S, A, D>,
        oldState: Snapshot<S>,
        newState: Snapshot<S>,
    ) => void;
}

export interface CreateValtioModelInterceptorOptions {
    sync?: DuskValtio.ApplyFunction<ValtioModel>[];
    async?: DuskValtio.AsyncApplyFunction<ValtioModel>[];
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


export interface DvPlugin<S = any, A = any, D extends Derived<S> = any> {
    name: string;
    order?: number;
    enable?: boolean;

    setup?: (model: ValtioModel<S, A, D>, options: CreateValtioModelOptions<S, A, D>) => void;

    interceptor?: {
        sync?: {
            apply: DuskValtio.ApplyFunction<DvPluginContext>
        }
        async?: {
            apply: DuskValtio.AsyncApplyFunction<DvPluginContext>
        }
    };
}

export interface DvPluginContext {
    model: ValtioModel;
    params: any[];
    origin: any;
}
