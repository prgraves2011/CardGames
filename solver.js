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

// state, {card} => position of the first foundation that takes the card, or -1
function findHome(state, card) {
    return state.foundations.findIndex(foundation => {
        const top = foundation.at(-1);
        return canGoOnFoundation(top ? parseCardData(top) : null, card);    // null if empty: only an ace may go there
    });
}

function findColumns(state,card) {
    const colIndexes = [];
    state.columns.forEach((column,index) => {
        if(column.length ===0) return;
        const topCard = parseCardData(column.at(-1));
        if(isValidChild(topCard,card)) colIndexes.push(index);
    });
    return colIndexes;
}

function getMoves(state) {
    const moves = [];   //initiall array
    const cell = state.freecells.indexOf(null); //position of the first empty freecell, or -1
    const emptyCol = state.columns.findIndex(col => col.length ===0); //find first empty column

    state.columns.forEach((column,i) => {
        if(column.length === 0) return;     //skip empty columns

        const from = `col-${i}`;            //id of the source column, e.g. 'col-3'
        const card = parseCardData(column.at(-1));  //the top card as an object, e.g. {rank:'2', suit:'S'}
        
        const home = findHome(state,card);
        if(home !== -1) {   //list move if foundation is valid
            const to = `foundation-${home}`;
            moves.push({from,to,count:1});
        }
        if(cell !== -1){    //list move if freecell is valid
            const to = `freecell-${cell}`;
            moves.push({from,to,count:1});
        }
        if(emptyCol !== -1 && column.length > 1) { //list move if column is empty
            const to = `col-${emptyCol}`;
            moves.push({from,to,count:1});
        }

        // target columns other than source column
        findColumns(state,card).forEach(j => {
            const to = `col-${j}`;
            moves.push({from,to,count:1});
        });
    });
    //moving a card from freecels...
    state.freecells.forEach((name,k) => {
        if(name === null) return;
        const card = parseCardData(name);
        const from = `freecell-${k}`;
        const home = findHome(state,card);
        if(home !== -1) {   //list move if foundation is valid
            const to = `foundation-${home}`;
            moves.push({from,to,count:1});
        }
        // target columns other than source column
        findColumns(state,card).forEach(l => {
            const to = `col-${l}`;
            moves.push({from,to,count:1});
        });
        //empty columns
        if(emptyCol !== -1) { //list move if column is empty
            const to = `col-${emptyCol}`;
            moves.push({from,to,count:1});
        }
    });
    return moves;   //return filled out list of valid moves
}

function runLength(column) {
    let count = 1;
    while(
        count <= column.length &&
        isValidRun(column.slice(column.length - count).map(parseCardData))
    ) {
        count++;
    }
    return count - 1;
}

function maxRun(state,toEmpty) {
    const cells = state.freecells.filter(cell => cell === null).length;
    let cols = state.columns.filter(col => col.length === 0).length;
    if(toEmpty) cols--;
    return (cells + 1) * 2 ** cols;
}