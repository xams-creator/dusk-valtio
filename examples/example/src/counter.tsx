import {
    Derived,
    DerivedReturnType, useDerivedSnapshot,
    useSnapshot,
    useSnapshotWithDerived,
    ValtioModel
} from "@xams-framework/dusk-valtio";
import { store } from "@/store.ts";
import { Snapshot } from "valtio";

export function useDVM<S extends object, A extends object, D extends Derived<S>>(
    model: ValtioModel<S, A, D>,
    options?: { sync?: boolean }
): [Snapshot<S & DerivedReturnType<D>>, A] {
    const snapshot = useSnapshotWithDerived(model, options);
    return [snapshot, model.$actions];
}

export function Counter() {
    const [snapshot, { asyncAdd }] = useDVM(store);
    const derived = useDerivedSnapshot(store);
    // console.log(snapshot,derived.tripled);
    return (
        <>
            <button onClick={asyncAdd}>+</button>
            {/*<p />*/}
            {snapshot.count} {snapshot.d} {snapshot.tripled}
            {/*<p />*/}
            {/*{snapshot.counter.count} {snapshot.counter.double}*/}
            <p />
            {derived.tripled}
            {/*<ul>*/}
            {/*    {snapshot.obj.list.map((item, index) => (*/}
            {/*        <li key={index}>{item}</li>*/}
            {/*    ))}*/}
            {/*</ul>*/}
        </>
    );
}


export function Counter2() {
    const snapshot = useSnapshot(store);
    console.log(1);
    return (
        <>
            {snapshot.counter.count} {snapshot.counter.count * 2}
        </>
    );
}

