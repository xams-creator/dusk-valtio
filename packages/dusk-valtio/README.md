# Dusk Valtio （dv.js）

基于 [Valtio](https://github.com/pmndrs/valtio) 封装的轻量 React 状态模型层。

## 特性

- **简化 Store**
  - `state`、`actions`、`derived` 挂载一个对象，支持 `vm.count` / `vm.add()` 等快捷访问

- **响应式**
  - 底层状态依旧为 `proxy`，可直接配合 `useSnapshot` 在 `React` 使用

- **插件**
  - 支持对 `store` 进行增强，可以灵活扩展出 `loading`、`logger`、`storage-persist` 等插件

- **拦截器**
    - 针对不同的 `action` 类型，可以灵活拦截并执行额外的逻辑

- **生命周期**
    - 提供 `onInitialization` 与 `onStateChange`

- **内置工具函数**
    - `$$reset()` 恢复初始状态。

- **工具再导出**
    - 自动导出 `Valtio` 相关常用 API，无需重新安装依赖

- **TypeScript 友好**

## 安装

```
npm i @xams-framework/dusk-valtio
```

## 快速开始

### 1.创建 Store

```ts
// store/counter.ts
import { createStore } from '@xams-framework/dusk-valtio';

interface CounterState {
    count: number;
}

export const counter = createStore({
    namespace: 'counter',
    initialState: {
        count: 0,
    } as CounterState,

    derived: {
        double() {
            // this 指向 $state
            return this.count * 2;
        },
    },

    actions: {
        add(step = 1) {
            // this 指向 store，可直接读写 state 字段
            this.count += step;
        },

        async asyncAdd(step = 1) {
            this.count += step;
            await Promise.resolve();
            return this.count;
        },
    },

    onStateChange(newState, oldState) {
        console.log(`${oldState.count} -> ${newState.count}`);
    },
});
```

### 2. 在 React 中读取

```tsx
import { useSnapshotWithDerived } from '@xams-framework/dusk-valtio';
import { counter } from '@/store/counter';

export function Counter() {
    const snap = useSnapshotWithDerived(counter);

    return (
        <div>
            <span>count: {snap.count}</span>
            <span>double: {snap.double}</span>
            <button onClick={() => counter.add()}>加 1</button>
            <button onClick={() => counter.asyncAdd(2)}>异步加 2</button>
        </div>
    );
}
```
也可以直接使用 Valtio 的 `useSnapshot`：

```tsx
import { useSnapshot } from '@xams-framework/dusk-valtio';

const snap = useSnapshot(counter.$state);
```

> 在组件渲染中读取 snapshot，在事件、请求、定时器中修改 model 源对象。不要直接修改 snapshot。


## Store API

`createStore(options)` 返回一个被 Proxy 包装的 store。它同时具有 store 内部字段、state 字段、action 方法和 derived 值。

### 内部字段

| 字段           | 说明                                                       |
| ------------ |----------------------------------------------------------|
| `$namespace` | 只读命名空间，对应 `options.namespace`。                           |
| `$state`     | Valtio proxy 状态源，可直接修改或用 `useSnapshot` 读取。               |
| `$actions`   | 经过插件拦截器包装后的 action 集合。                                   |
| `$methods`   | 原始 action 集合，不经过插件拦截器。                                   |
| `$derived`   | `computed` 后的派生值集合，只读。                                   |
| `$plugins`   | 当前 store 创建时的全局插件 + store 局部插件。                          |
| `$reset()`   | 用创建 store 时捕获的初始状态重置。                                    |
| `$$reset()`  | 若 `initialState` 是函数，会重新调用该函数生成初始状态再重置；否则等价于 `$reset()`。 |

### 直接访问 state / action / derived

```ts
counter.count;          // state 字段
counter.add(1);         // 等价于 counter.$actions.add(1)，会经过插件
counter.$methods.add(1);// 原始方法，不经过插件
counter.double;         // 等价于 counter.$derived.double
counter.$state.count;   // 显式访问 Valtio proxy
```

写入顺序：

- `vm.xxx = value`：若 `xxx` 是 state 字段，写入 `$state.xxx`；若是 derived 字段，会抛出错误。
- `vm.$state.xxx = value`：直接写状态。
- `vm.$derived.xxx = value`：派生值只读，不允许操作。


## 配置项

### `namespace: string`

必填。为空会抛出：

```text
`namespace` is a required option for model
```

### `initialState`

可以是对象，也可以是函数：

```ts
createStore({
    namespace: 'user',
    initialState: (namespace) => ({
        namespace,
        name: '',
        loading: false,
    }),
});
```

对象会被 `deepClone` 后放进 `proxy`。函数会在创建 model 时调用一次；`$reset()` 使用这次调用得到的结果，`$$reset()` 会重新调用该函数。

### `actions`

定义模型方法。推荐使用对象方法简写，而不是箭头函数：

```ts
actions: {
    // 推荐：this 会被绑定到 model
    setName(name: string) {
        this.name = name;
    },

    // 不推荐：箭头函数的 this 无法通过 bind 改变
    // setName: (name: string) => { ... }
}
```

在 action 中可以访问：

```ts
this.count;          // state
this.double;         // derived
this.add();          // 其他 action
this.$state;         // 原始 proxy
this.$methods.add(); // 绕过插件调用原始方法
```

如果 action 是原生 `async function`，会使用异步拦截器；普通函数即使返回 Promise，也会被当作同步 action 处理。

### `derived`

定义只读派生值，`this` 指向 `$state`：

```ts
derived: {
    double() {
        return this.count * 2;
    },
    label() {
        return `count=${this.count}`;
    },
}
```

派生值可以通过以下方式读取：

```ts
counter.double;
counter.$derived.double;
useDerivedSnapshot(counter);
useSnapshotWithDerived(counter);
```

注意：`snapshot(counter.$state)` 不会枚举 derived 字段；需要通过 `$derived` 或对应 hook 读取。


## 生命周期

```ts
createStore({
    namespace: 'counter',
    initialState: { count: 0 },

    onInitialization() {
        console.log('初始化完成', this.count);
    },

    onStateChange(newState, oldState) {
        console.log('状态变化', oldState.count, newState.count);
    },
});
```

- `onInitialization` 在 store 创建阶段调用，早于状态订阅。此时修改 state 不会触发 `onStateChange`。
- `onStateChange` 的参数顺序是 **newState, oldState**，两者都是只读 snapshot。


## 插件与拦截器

### 注册全局插件

```ts
import { dvm, definePlugin } from '@xams-framework/dusk-valtio';

dvm.use(
    definePlugin({
        name: 'logger',
        interceptor: {
            sync: {
                apply(ctx, next) {
                    const name = ctx.origin.target.name;
                    console.log(`[${ctx.model.$namespace}] ${name} 开始`);
                    const result = next();
                    console.log(`[${ctx.model.$namespace}] ${name} 结束`);
                    return result;
                },
            },
        },
    }),
);
```

>全局插件会影响**注册之后创建的 model**。已经创建好的 model 不会重新包装 action。
需要在 store 被创建前注册

### 注册局部插件

```ts
const auditPlugin = definePlugin({
    name: 'audit',
    interceptor: {
        async: {
            async apply(ctx, next) {
                console.log('请求参数', ctx.params);
                return await next();
            },
        },
    },
});

createStore({
    namespace: 'order',
    initialState: { list: [] },
    plugins: [auditPlugin],
    actions: {
        async load() {
            // ...
        },
    },
});
```

### 插件字段

| 字段                                   | 当前版本行为                             |
| ------------------------------------ | ---------------------------------- |
| `name`                               | 必填，用于标识插件。                         |
| `setup(model, options)`              | 在 model 创建阶段调用，可给 model 挂载扩展字段或方法。 |
| `interceptor.sync.apply(ctx, next)`  | 包装同步 action。                       |
| `interceptor.async.apply(ctx, next)` | 包装原生 `async function` action。      |
| `order`                              | 类型中声明，但当前版本未参与排序。                  |
| `enable`                             | 类型中声明，但当前版本未参与启用判断。                |
| `beforeInitialization`               | 类型中声明，但当前版本未调用。                    |
| `afterInitialization`                | 类型中声明，但当前版本未调用。                    |

拦截器上下文 `ctx`：

```ts
{
    model,   // 当前 model
    params,  // action 参数数组
    origin: {
        target,   // 原始 action 函数
        thisArg,  // 调用时的 this
        argArray, // 原始参数数组
    }
}
```

执行顺序为：**全局拦截器 → model 局部拦截器 → 原始 action**。`next()` 必须且只能调用一次；重复调用会抛出 `next() called multiple times`。

若插件通过 `setup` 给 model 加了字段，需要用模块增强补充类型：

```ts
declare module '@xams-framework/dusk-valtio' {
    interface ValtioModel {
        $logger?: (...args: unknown[]) => void;
    }
}
```

## React Hooks

| Hook                                      | 返回                                   | 说明                                 |
| ----------------------------------------- | ------------------------------------ | ---------------------------------- |
| `useDVSnapshot(model, options?)`          | `Snapshot<S>`                        | 只订阅 state。                         |
| `useSnapshotWithDerived(model, options?)` | `Snapshot<S & DerivedReturnType<D>>` | 同一个 snapshot 中可读取 state 与 derived。 |
| `useDerivedSnapshot(model, options?)`     | `Snapshot<DerivedReturnType<D>>`     | 只订阅派生值。                            |
| `useSnapshot(state, options?)`            | Valtio snapshot                      | 从 Valtio 原样导出的 hook。               |

`options` 支持 `{ sync?: boolean }`，透传给 Valtio `useSnapshot`。

## 重置行为

```ts
counter.$state.extra = '临时字段';
counter.count = 10;

counter.$reset();
```

`$reset()` 会遍历初始状态的顶层 key 并逐个赋值。因此：

- state 中原有的字段会恢复为初始值；
- 后续新增的顶层字段（如上面的 `extra`）不会被删除；
- 函数式 `initialState` 不会在 `$reset()` 时重新执行。

如果需要重新执行初始化函数，使用：

```ts
counter.$$reset();
```
