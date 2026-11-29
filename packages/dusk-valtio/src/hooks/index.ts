import { useSnapshot, Snapshot } from 'valtio';
import { Derived, DerivedReturnType, ValtioModel } from '@/types';

export function useDuskValtioSnapshot<S extends object>(model: ValtioModel<S>) {
    return useSnapshot(model.$state);
}

export function useSnapshotWithDerived<S extends object, A extends object, D extends Derived<S>>(
    model: ValtioModel<S, A, D>,
    options?: { sync?: boolean },
): Snapshot<S & DerivedReturnType<D>> {
    return useSnapshot(model.$state, options) as Snapshot<S & DerivedReturnType<D>>;
}


export function useDerivedSnapshot<S extends object, A extends object, D extends Derived<S>>(
    model: ValtioModel<S, A, D>,
    options?: { sync?: boolean }
) {
    return useSnapshot(model.$derived, options) as Snapshot<DerivedReturnType<D>>;
}

