import { DvPlugin, HookInterceptor, UnifiedApply } from '@/types';
import { compileHooks } from './hooks';

export const plugins: DvPlugin[] = [];
export const applyFunctions: UnifiedApply[] = [];

/** 泛型保留的插件定义辅助函数 */
export function definePlugin<P extends DvPlugin>(plugin: P): P {
    return plugin;
}

/** 统一收集插件拦截器：声明式钩子 -> 底层 apply -> 旧版 sync/async 兼容 */
export function getInterceptorApplyFunctions(plugin: DvPlugin): UnifiedApply[] {
    const interceptor = plugin.interceptor;
    if (!interceptor) return [];

    if (interceptor.apply) return [interceptor.apply];

    if (interceptor.before || interceptor.after || interceptor.onError) {
        return [compileHooks(interceptor as HookInterceptor)];
    }

    const list: UnifiedApply[] = [];
    if (interceptor.sync?.apply) list.push(interceptor.sync.apply);
    if (interceptor.async?.apply) {
        const asyncApply = interceptor.async.apply;
        list.push((ctx, next) => asyncApply(ctx, async () => await next()));
    }
    return list;
}

export function use(plugin: DvPlugin) {
    plugins.push(plugin);
    applyFunctions.push(...getInterceptorApplyFunctions(plugin));
}
