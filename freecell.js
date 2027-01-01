"use strict";

// Helper functions
function isValidStack(stack) { // [elements] => Y/N
    return isValidRun(
        stack.map(
            parseCard
        )
    );
}
function countEmptyFreeCells() {
    return pilesOfKind('freecell').filter(p => p.isEmpty).length;
}
function countEmptyFreeColumns(target) {
    const targetPile = target ? pileOf(target) : null;
    return pilesOfKind('column').filter(p => p.isEmpty && p !== targetPile).length;
}
function maxMoveableStackSize(target) {
    return (countEmptyFreeCells() + 1) * 2 ** countEmptyFreeColumns(target);
}

const freecellRules = {
    canPickup(stack){
        return isValidStack(stack);
    },
    canDropOnColumn(stack,column){
        if(stack.length > maxMoveableStackSize(column)) return false;
        const top = pileOf(column).top;
        if(top === undefined) return true;
        return isValidChild(parseCardData(top), parseCard(stack[0]));
    },
    canDropOnFreecell(stack,cell){
        return stack.length === 1 && pileOf(cell).isEmpty;
    },
    canDropOnFoundation(stack,foundation){
        if(stack.length !== 1) return false;
        const top = pileOf(foundation).top;
        return canGoOnFoundation(top ? parseCardData(top) : null, parseCard(stack[0]));
    },
    isWon(){
      return pilesOfKind('foundation').reduce((n, p) => n + p.names.length, 0) === 52;
    },
    afterMove(source,dest,stack){
        const sourcePile = pileOf(source);
        const destPile = pileOf(dest);
        sourcePile.moveTo(destPile, stack.length);
        return false;
    },
};

// FREECELL loader
function loadFreecell(container) {
    // Scope Freecell's CSS to container
    container.className = 'game-freecell';

    //  create top row
    const topRow = document.createElement('div');
    topRow.className = 'top-row';
    container.appendChild(topRow);

    // create freecell-set
    const freecellSet = document.createElement ('div');
    freecellSet.className = 'freecells';
    topRow.appendChild(freecellSet);

    // create foundation-set
    const foundationSet = document.createElement ('div');
    foundationSet.className = 'foundations';
    topRow.appendChild(foundationSet);

    // create FOUR freecells
    for (let i = 0; i < 4; i++) {
        const cell = document.createElement ('div');
        cell.className = 'freecell';
        cell.id = `freecell-${i}`;
        freecellSet.appendChild(cell);
    }

    // create FOUR foundations
    for (let i = 0; i < 4; i++) {
        const cell = document.createElement ('div');
        cell.className = 'foundation';
        cell.id = `foundation-${i}`;
        foundationSet.appendChild(cell);
    }

    // create tableau
    const tableau = document.createElement ('div');
    tableau.className = 'tableau';
    container.appendChild(tableau);

    // create columns
    for (let i = 0; i < 8; i++) {
        const column = document.createElement ('div');
        column.className = 'column';
        column.id = `col-${i}`;
        tableau.appendChild(column);
    }

    // Create deck
    const deckSpace = document.createElement('div');
    deckSpace.className = 'deckSpace';
    deckSpace.id = 'deck';
    container.appendChild(deckSpace);

    // deal freecell after DOM is built
    currentGameRules = freecellRules;
    dealFreecell();
}

async function dealFreecell() {
    won = false;
    abortDrag();
    stopCascade();
    cancelDeal();
    moveHistory.clear();
    buildFreecellPiles();
    renderAll();
    const steps = dealFreecellCards();
    const finished = await animateDeal(steps, document.getElementById('deck'));
    if(finished) {
        renderAll();
        await autoSeq({safeOnly: true});
        updateHints();
        moveHistory.clear();
    }
}

function buildFreecellPiles() {
    // Distribute card piles
    piles = {};

    // columns
    for (let i = 0; i < 8; i++) {
        const id = `col-${i}`;
        piles[id] = new Column(id, 'column')
    }

    // foundations
    for (let i = 0; i < 4; i++) {
        const id = `foundation-${i}`;
        piles[id] = new Pile(id, 'foundation')
    }

    // freecells
    for (let i = 0; i < 4; i++) {
        const id = `freecell-${i}`;
        piles[id] = new Pile(id, 'freecell')
    }

    //deck
    piles['deck'] = new Deck().shuffle();
}

function dealFreecellCards() {
    const columns = Object.values(piles).filter(pile => pile.kind === 'column');
    const steps = [];
    for(let i = 0; i < 52; i++) {
        const column = columns[i % 8];
        piles.deck.moveTo(column);
        steps.push({to: column.id, faceUp: true});
    }
    return steps;
}

// AUTO play
// () => Promise  solves the game on the page and plays the solution
async function autoplay() {
    if (currentGameRules !== freecellRules || isDealing || won || autoRun) return;
    const answer = solveBeam(toSolverState(snapshot()), BEAM_WIDTH);                // snapshot, state, solve with 100 boards
    if (!answer) {
        alert('No solution found from here.');
        return;
    }
    await playMoves(answer);                         // play it
}