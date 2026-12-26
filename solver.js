"use strict";

// snapshot => {columns: [[names]], freecells: [name or null], foundations: [[names]]}
function toSolverState(snap) {
    const entries = Object.entries(snap);

    const columns = entries.filter(([id, data]) =>
        id.startsWith('col-')
    ).map(([id, data]) => data.names);

    const freecells = entries.filter(([id, data]) =>
        id.startsWith('freecell-')
    ).map(([id, data]) => data.names.at(-1) ?? null);

    const foundations = entries.filter(([id, data]) =>
        id.startsWith('foundation-')
    ).map(([id, data]) => data.names);

    return { columns, freecells, foundations };
}

function copyState(state) {
    const columns = state.columns.map(col => [...col]);
    const foundations = state.foundations.map(foundation => [...foundation]);
    const freecells = [...state.freecells];
    return {columns, freecells, foundations};
}

function stateKey(state) {
    const cells = [...state.freecells].sort();
    return JSON.stringify([state.columns,cells,state.foundations]);
}

function getMoves(state) {
    const moves = [];
    const cell = state.freecells.indexOf(null);
    state.columns.forEach((column,i) => {
        if(column.length === 0) return;
        const from = `col-${i}`;
        const card = parseCardData(column.at(-1));
        const home = state.foundations.findIndex(foundation => {
            const top = foundation.at(-1);
            return canGoOnFoundation(top ? parseCardData(top) : null, card);
        });
        if(home !== -1) {
            const to = `foundation-${home}`;
            moves.push({from,to,count:1});
        }
        if(cell !== -1){
            const to = `freecell-${cell}`;
            moves.push({from,to,count:1});
        }
    });
    return moves;
}