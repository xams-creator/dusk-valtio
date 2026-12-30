import { createValtioModel, dvm, proxy, snapshot } from "@xams-framework/dusk-valtio";
import { computed } from "valtio-reactive";
import { deepClone } from "valtio/utils";
import createValtioLogger from "@/valtio-logger.ts";
//
// function deepCloneWithGetters<T>(obj: T): T {
//     // 处理非对象或 null
//     if (obj === null || typeof obj !== 'object') {
//         return obj
//     }
//
//     // 处理数组（简单处理，假设数组内元素不需要保留 getter 或为基本类型）
//     if (Array.isArray(obj)) {
//         return obj.map(item => deepCloneWithGetters(item))
//     }
//
//     // 1. 获取所有自身属性的描述符（包括 getter）
//     const descriptors = Object.getOwnPropertyDescriptors(obj)
//
//     // 2. 创建一个新对象，保持相同的原型
//     const clonedObj = Object.create(Object.getPrototypeOf(obj))
//
//     // 3. 遍历描述符，递归克隆数据属性，并原样保留 getter/setter
//     for (const key of Object.keys(descriptors)) {
//         const descriptor = descriptors[key]
//
//         // 如果属性有 get 或 set，说明是访问器属性，直接复制描述符（保留函数引用）
//         // 注意：这里 getter 内部的 this 会动态指向新对象，所以只要它依赖的是兄弟属性，就能正常工作
//         if (descriptor.get || descriptor.set) {
//             Object.defineProperty(clonedObj, key, descriptor)
//         } else if ('value' in descriptor && typeof descriptor.value === 'object' && descriptor.value !== null) {
//             // 如果是普通数据属性，且值是对象/数组，则递归克隆
//             descriptor.value = deepCloneWithGetters(descriptor.value)
//             Object.defineProperty(clonedObj, key, descriptor)
//         } else {
//             // 基本类型值，直接定义
//             Object.defineProperty(clonedObj, key, descriptor)
//         }
//     }
//
//     return clonedObj
// }
// const os = {
//     counter: {
//         count: 1,
//         get double() {
//             return this.count * 2;
//         }
//     }
// };
// const state1 = deepCloneWithGetters(os);
// console.log(state1);
// export const s = proxy(state1);
//
// // @ts-ignore
// window.rs = () => {
//     const _os = deepCloneWithGetters(os);
//     Object.keys(_os).forEach(key => {
//        s[key] = _os[key];
//     });
// };
// // @ts-ignore
// window.s = s;
// // @ts-ignore
// window.os = os;


interface CounterState {
    count: number;
    counter: {
        count: number;
        foo?: string
        gooapsd?: number
    };
    obj: {
        list: any[]
    };
}


export const store = createValtioModel({
    namespace: "counter",
    initialState: {
        count: 0,
        counter: {
            count: 10
        },
        obj: {
            list: []
        }
    } as CounterState,
    actions: {
        add() {
            this.count++;
            this.counter.count++;
            return this.count;
        },
        async asyncAdd() {
            this.add();
            // await new Promise((resolve) => setTimeout(resolve, 1000));
            // this.add();
        },
        test() {
            this.$derived.d;
            this.$state.counter.count;
            return this.count + this.d + this.tripled;
        }
    },
    derived: {
        d() {
            return this.count * 2;
        },
        tripled() {
            return this.count * 3;
        }
    },
    onInitialization() {

        this.count;
        this.counter.count
        this.tripled;
        this.counter.gooapsd;
        this.counter.count;
        this.obj.list;
        this.d;
        this.$state.counter.count;
        this.count;
        this.tripled

        // const v = this.add();
        // this.count;
        // this.count = 12;
        // this.tripled = 123;
        // this.obj.list.push(v);
        // this.counter.foo  ='123';
        // this.counter.gooapsd = 123;
        // this.counter.count = 123;
        // this.$state.obj.list.push(123);
        // this.$state.counter.count = 123;
        // this.$derived.d;
        // this.$state.counter.count = 123123;
        // console.log("初始化", this.tripled);
    }
});
// @ts-ignore
window.store = store;
// @ts-ignore
