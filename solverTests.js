"use strict";

const test3 = {
    columns: [['9C','QS'], ['KD'], ['5H']],
    freecells: ['3C','4C','5C','6C'],
    foundations: [[], [], [], []]
};
const test4 = {
    columns: [['9C','QS'], ['KD'], [], []],
    freecells: ['3C','4C','5C','6C'],
    foundations: [[], [], [], []]
};
const test5 = {
    columns: [['KD'], ['5H'], []],
    freecells: ['QS', null, 'AH', '9C'],
    foundations: [[], [], [], []]
};
const test6 = {
    columns: [[], ['KD']],
    freecells: ['3C', null, null, null],
    foundations: [[], [], [], []]
}; 
const test7 = {                                           // the example: moves of 1 and 3 cards
    columns: [['5C','JD','10S','9H'], ['QS'], ['10C']],
    freecells: [null, null, '7S', '2C'],
    foundations: [[], [], [], []]
};
const test8 = {                                           // too little space for the run
    columns: [['5C','JD','10S','9H'], ['QS'], []],
    freecells: ['7S', '2C', '7C', '2S'],
    foundations: [[], [], [], []]
};

function testMoves(){
    const boards = [
        [test3,2],
        [test4,6],
        [test5,7],
        [test6,2],
        [test7,5],
        [test8,5]
    ];
    boards.forEach(([board, expected], i) => {
        const got = getMoves(board).length;
        console.log('Test',i,': expected:',expected,'got:',got,expected === got);
    });
}

// () => nothing; logs expected and actual run lengths
function testRuns() {
    const columns = [
        [[], 0],                                          // no cards
        [['7C'], 1],                                      // one card is always a run
        [['9C','KD'], 1],                                 // ranks don't fit
        [['KD','QS','JH'], 3],                            // the whole column is a run
        [['5C','JD','10S','9H'], 3],                      // stops at 5C
        [['9H','8C','7C'], 1],                            // same colour
        [['KH','QS','10D'], 1],                           // a rank is missing
        [['QS','JH','3D','2C'], 2],                       // only the run at the END counts
        [['2S','AH'], 2],                                 // reaches the ace
        [['KD','QS','JH','10C','9D','8S','7H'], 7]        // a long one
    ];
    columns.forEach(([column, expected], i) => {
        const got = runLength(column);
        console.log(i, column.join(' '), 'expected', expected, 'got', got, expected === got);
    });
}

// () => nothing; logs expected and actual limits on how many cards can move
function testMaxRun() {
    const twoCells = {                                    // 2 empty cells, 1 empty column
        columns: [['KD'], []],
        freecells: [null, null, '7H', '2C'],
        foundations: [[], [], [], []]
    };
    const allCells = {                                    // 4 empty cells, no empty columns
        columns: [['KD']],
        freecells: [null, null, null, null],
        foundations: [[], [], [], []]
    };
    const cases = [
        [test3, false, 1],                                // no space at all: one card
        [test4, false, 4],                                // 2 empty columns, no cells
        [test4, true, 2],
        [test5, false, 4],                                // 1 cell, 1 column
        [test5, true, 2],
        [test6, false, 8],                                // 3 cells, 1 column
        [test6, true, 4],
        [twoCells, false, 6],
        [twoCells, true, 3],
        [allCells, false, 5]                              // cells only
    ];
    cases.forEach(([board, toEmpty, expected], i) => {
        const got = maxRun(board, toEmpty);
        console.log(i, 'toEmpty', toEmpty, 'expected', expected, 'got', got, expected === got);
    });
}

// () => nothing; logs whether every legal move keeps all the cards and leaves the original alone
function testApply() {
    const cards = s => [...s.columns.flat(), ...s.freecells.filter(c => c !== null), ...s.foundations.flat()].sort().join(' ');
    [test3, test4, test5, test6, test7, test8].forEach((board, i) => {
        const before = JSON.stringify(board);
        const kept = getMoves(board).every(move => cards(applyMove(board, move)) === cards(board));
        console.log(i, 'cards kept', kept, 'original unchanged', JSON.stringify(board) === before);
    });
}

const good = {
    columns: [['KD','QS','JH'], ['9C','5D'], []],
    freecells: [null, null, null, null],
    foundations: [['AS','2S'], ['AH'], [], []]
};
const bad = {
    columns: [['2S','KD'], ['AS','JH'], ['AH','9C']],
    freecells: ['QS', '5D', null, null],
    foundations: [[], [], [], []]
};
const middle = {
    columns: [['JH','QS'],['9C','5D'],['AH'],['2S']],
    freecells: ['KD',null,null,null],
    foundations: [['AS'],[],[],[]]
}

const shallow = {
    columns: [['KD','QC','AS'], ['9C','8S','2H'], ['5D','AC','AD']],
    freecells: [null, null, null, null],
    foundations: [['AH'], [], [], []]
};
const medium = {
    columns: [['AS','QC'],['9C','2H','5D'],['KD','AC','AD','8S']],
    freecells: [null,null,null,null],
    foundations: [[], ['AH'], [], []]
};
const deep = {
    columns: [['AS','KD','QC'], ['2H','9C','8S'], ['AC','AD','5D']],
    freecells: [null, null, null, null],
    foundations: [['AH'], [], [], []]
};

const easy = {
    columns: [['2H','AH'], ['AS','3H'], ['2S']],
    freecells: [null, null, null, null],
    foundations: [[], [], [], []]
};

// () => state  a fresh shuffled FreeCell deal, as plain data
function randomDeal() {
    const names = new Deck().shuffle().names;
    const columns = [[], [], [], [], [], [], [], []];
    names.forEach((name, i) => columns[i % 8].push(name));
    return { columns, freecells: [null, null, null, null], foundations: [[], [], [], []] };
}

function showDeal(state) {
    Object.values(piles).forEach(pile => pile.take(pile.size));
    state.columns.forEach((names, i) => piles[`col-${i}`].add(names));
    won = false;
    moveHistory.clear();
    renderAll();
    updateHints();
}

const safeTest = {
    columns: [['9C','3S'], ['KD','3H']],
    freecells: [null, null, null, null],
    foundations: [['AS','2S'], ['AH','2H'], ['AD','2D'], []]
};

const notHome = {
    columns: [['AS','2S'], ['KD']],
    freecells: [null, null, null, null],
    foundations: [[], [], [], []]
};