import { isThenable } from '@/common';

export interface CallFrame {
    callId: string;
    depth: number;
    action: string;
}

/** 与 Node.js AsyncLocalStorage 接口兼容，可直接注入 */
export interface CallContextStorage {
    run<T>(store: CallFrame[], fn: () => T): T;
    getStore(): CallFrame[] | undefined;
}

let seq = 0;
const syncStack: CallFrame[] = [];

// 默认使用同步调用栈；浏览器无需额外依赖
let storage: CallContextStorage = {
    run: (_store, fn) => fn(),
    getStore: () => syncStack,
};

/**
 * 替换调用链上下文存储。Node 环境可注入 AsyncLocalStorage 以穿透 await：
 * setCallContextStorage(new AsyncLocalStorage<CallFrame[]>())
 */
export function setCallContextStorage(next: CallContextStorage): void {
    storage = next;
}

export function withCallFrame<T>(action: string, fn: (frame: CallFrame) => T): T {
    const parent = storage.getStore?.() ?? syncStack;
    const frame: CallFrame = {
        callId: parent[0]?.callId ?? `call-${++seq}`,
        depth: parent.length,
        action,
    };
    const nextStack = [...parent, frame];
    syncStack.push(frame);
    const removeFrame = () => {
        const index = syncStack.lastIndexOf(frame);
        if (index >= 0) syncStack.splice(index, 1);
    };
    try {
        const result = storage.run(nextStack, () => fn(frame));
        // 异步 action 的帧保留到 Promise settle，await 恢复后的子调用仍可继承 depth / callId
        if (isThenable(result)) {
            Promise.resolve(result).then(removeFrame, removeFrame);
            return result;
        }
        removeFrame();
        return result;
    } catch (error) {
        removeFrame();
        throw error;
    }
}
