import { useSnapshot, Snapshot } from 'valtio';
import { useTrackedSnapshot } from 'valtio-select';
import { Derived, DerivedReturnType, ValtioModel } from '@/types';

export function useDVSnapshot<S extends object, A extends object, D extends Derived<S>>(
    model: ValtioModel<S, A, D>,
    options?: { sync?: boolean },
): Snapshot<S> {
    return useSnapshot(model.$state, options) as Snapshot<S>;
}

export function useSnapshotWithDerived<S extends object, A extends object, D extends Derived<S>>(
    model: ValtioModel<S, A, D>,
    options?: { sync?: boolean },
): Snapshot<S & DerivedReturnType<D>> {
    return useSnapshot(model.$state, options) as Snapshot<S & DerivedReturnType<D>>;
}


export function useDerivedSnapshot<S extends object, A extends object, D extends Derived<S>>(
    model: ValtioModel<S, A, D>,
    options?: { sync?: boolean },
) {
    return useSnapshot(model.$derived, options) as Snapshot<DerivedReturnType<D>>;
}

export function useSelector<S extends object, A extends object, D extends Derived<S>, R>(
    model: ValtioModel<S, A, D>,
    getSnapshot: (state: S & DerivedReturnType<D>) => R,
) {
    return useTrackedSnapshot(model.$state as S & DerivedReturnType<D>, getSnapshot);
}

