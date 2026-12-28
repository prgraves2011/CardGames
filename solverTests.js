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

function testMoves(){
    const boards = [
        [test3,2],
        [test4,6],
        [test5,7],
        [test6,2]
    ];
    boards.forEach(([board, expected], i) => {
        const got = getMoves(board).length;
        console.log('Test',i,': expected:',expected,'got:',got,expected === got);
    });
}