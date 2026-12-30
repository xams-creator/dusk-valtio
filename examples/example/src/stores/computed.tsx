import {
    createValtioModel, useSnapshot,
    useSnapshotWithDerived
} from "@xams-framework/dusk-valtio";


const vm = createValtioModel({
    namespace: "computed",
    initialState: {
        count: 10,

        value: 222,

        main: 'main'
    },

    derived: {
        double() {
            return this.count * 2;
        }
    }
});

// @ts-ignore
window.vm = vm;

export function ComputedCounter() {
    const { main } = useSnapshotWithDerived(vm);
    console.log("main");
    return (
        <div>
            <h1>Computed Counter: {main}</h1>
            <Counter />
            <DoubleCounter />
            <ValuePane />
        </div>
    );
}

function Counter() {
    const snap = useSnapshotWithDerived(vm);
    console.log("counter");
    return (
        <div>
            {snap.count}
        </div>
    );
}

function DoubleCounter() {
    const snap = useSnapshotWithDerived(vm);
    console.log("double counter");
    return (
        <div>
            {snap.double}
        </div>
    );
}

function ValuePane() {
    const snap = useSnapshotWithDerived(vm);
    console.log("value pane");
    return (
        <div>
            {snap.value}
        </div>
    );
}
