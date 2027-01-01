"use strict";
const HOME_WEIGHT = 10;
const CELL_WEIGHT = 3;
const COLUMN_WEIGHT = 5;
const BURIED_WEIGHT = 2;
const BEAM_WIDTH = 100;
const RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const SUITS = ['H','D','C','S'];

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
    const limit = maxRun(state,false);
    const emptyLimit = maxRun(state,true);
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

        if(cell !== -1) {
            const to = `freecell-${cell}`;
            moves.push({from,to,count:1});
        }

        const longest = runLength(column);
        for(let n = 1; n <= longest; n++) {
            const lead = parseCardData(column.at(-n));
            if(n <= limit) {
                findColumns(state,lead).forEach(j => {
                    const to = `col-${j}`;
                    moves.push({from,to,count:n});
                });
            }
            if(emptyCol !== -1&& column.length > n && n <= emptyLimit) {
                const to = `col-${emptyCol}`;
                moves.push({from,to,count:n});
            }
        }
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
// state, {from, to, count} => new state after the move; the original is unchanged
function applyMove(state, move) {
    const next = copyState(state);
    const [fromKind, fromIndex] = move.from.split('-');   // 'col-0' => 'col', '0'
    const [toKind, toIndex] = move.to.split('-');

    // take the cards: always an array of names
    let taken;
    if (fromKind === 'col') {
        taken = next.columns[fromIndex].splice(-move.count);
    } else {
        taken = [next.freecells[fromIndex]];
        next.freecells[fromIndex] = null;
    }

    // put the cards
    if (toKind === 'freecell') {
        next.freecells[toIndex] = taken[0];
    } else if (toKind === 'col') {
        next.columns[toIndex].push(...taken);
    } else {
        next.foundations[toIndex].push(...taken);
    }
    return next;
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

function cardsOnTop(column,name) {
    const index = column.indexOf(name);
    if(index === -1) return 0;
    return column.length - index - 1;
}

function homeCount(state,suit) {
    return state.foundations.find(f => f.at(-1)?.endsWith(suit))?.length ?? 0;
}

function isSafe(state,card) {
    const value = rank_val[card.rank];
    if(value <= 2) return true;
    const others = SUITS.filter(s => suitColor[s] !== suitColor[card.suit]);
    return others.every(s => homeCount(state, s) >= value - 1);
}

function movingCard(state,move) {
    const [kind,index] = move.from.split('-');
    if(kind === 'col') return state.columns[index].at(-1);
    return state.freecells[index];
}

function usefulMoves(state) {
    const all = getMoves(state);
    const safe = all.find(move =>
        move.to.startsWith('foundation') &&
        isSafe(state, parseCardData(movingCard(state, move)))
    );
    if(safe) return [safe];
    return all;
}

function nextCards(state) {
    return SUITS.map((suit) => {
        const pile = state.foundations.find(f => f.at(-1)?.endsWith(suit));
        return RANKS[pile?.length ?? 0] + suit;
    })
}

function buried(state) {
    return nextCards(state).map(
        name => state.columns.map(
            col => cardsOnTop(col,name))).flat().reduce((sum, n) => sum + n, 0);
}

function score(state) {
    const home = state.foundations.flat().length;
    const cells = state.freecells.filter(cell => cell === null).length;
    const cols = state.columns.filter(col => col.length ===0).length;
    return home * HOME_WEIGHT + cells * CELL_WEIGHT + cols * COLUMN_WEIGHT - buried(state) * BURIED_WEIGHT;
}

function rankMoves(state) {
    return usefulMoves(state)
        .map(move => {
            const next = applyMove(state,move);
            return {move, state:next, score:score(next)};
        })
        .sort((a,b) => b.score - a.score);
}

function isSolved(state) {
    return state.columns.flat().length === 0 &&
    state.freecells.every(cell => cell === null);
}

// state => [moves] that win the game, or null if it gets stuck
function solveSimple(state) {
    const moves = [];
    const seen = new Set([stateKey(state)]);        // keys of every board visited so far
    let board = state;
    for(let round = 0; round < 200; round++) {
        if(isSolved(board)) return moves;
        const best = rankMoves(board)
            .find(option => !seen.has(stateKey(option.state)));   // best board not seen before
        if(!best) return null;                      // no moves, or nowhere new to go
        moves.push(best.move);
        board = best.state;
        seen.add(stateKey(board));
    }
    return null;
}

function growEntry(entry) {
    return rankMoves(entry.state).map(option => ({
        state: option.state,
        moves: [...entry.moves, option.move],
        score: option.score
    }));
}

function growBeam(beam) {
    return beam.flatMap(growEntry);
}

// state, number => [moves] that win the game, or null
function solveBeam(state, width = BEAM_WIDTH) {
    let beam = [{state: state, moves: [], score: score(state)}];
    const seen = new Set([stateKey(state)]);        // keys of every board seen so far
    for (let round = 0; round < 200; round++) {
        const winner = beam.find(entry => isSolved(entry.state));
        if (winner) return winner.moves;
        beam = growBeam(beam)
            .filter(entry => {
                const key = stateKey(entry.state);
                if (seen.has(key)) return false;    // been here before: drop it
                seen.add(key);                      // remember it
                return true;                        // a new board: keep it
            })
            .sort((a, b) => b.score - a.score)
            .slice(0, width);
        if (beam.length === 0) return null;         // nowhere left to go
    }
    return null;
}