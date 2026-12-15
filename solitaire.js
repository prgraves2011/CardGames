"use strict";

let piles;
const drawCount = 3;

// SOLITAIRE loader
function loadSolitaire(container) {
    // Scope Freecell's CSS to container
    container.className = 'game-solitaire';

    //  create top row
    const topRow = document.createElement('div');
    topRow.className = 'top-row';
    container.appendChild(topRow);

    // create deck/discard SET
    const deckSet = document.createElement('div');
    deckSet.className = 'deck-set';
    topRow.appendChild(deckSet);

    // create deck foundation
    const deckFoundation = document.createElement('div');
    deckFoundation.className = 'deck';
    deckFoundation.id = 'deck';
    deckSet.appendChild(deckFoundation);

    // create discard
    const discardFoundation = document.createElement('div');
    discardFoundation.className = 'discard';
    discardFoundation.id = 'discard';
    deckSet.appendChild(discardFoundation);

    // create foundation-set
    const foundationSet = document.createElement ('div');
    foundationSet.className = 'foundations';
    topRow.appendChild(foundationSet);

    // create FOUR foundations
    for (let i = 0; i < 4; i++) {
        const cell = document.createElement ('div');
        cell.className = 'foundation';
        cell.id = `foundation-${i}`;
        foundationSet.appendChild(cell);
    }

    // create tableau
    const tableau = document.createElement ('div');
    tableau.className = 'solitaire-tableau';
    container.appendChild(tableau);

    // create columns
    for (let i = 0; i < 7; i++) {
        const column = document.createElement ('div');
        column.className = 'column';
        column.id = `col-${i}`;
        tableau.appendChild(column);
    }

    // deal solitare after DOM is built
    currentGameRules = solitaireRules;
    newSolitaireGame();

    // deck draw listener
    document.getElementById('deck').addEventListener('click',drawFromStock);

}

function buildPiles() {
        // Distribute card piles
    piles = {};

    //deck
    const deck = new Deck().shuffle();
    piles['deck'] = deck;

    // foundations
    for (let i = 0; i < 4; i++) {
        const id = `foundation-${i}`;
        piles[id] = new Pile(id, 'foundation')
    }

    // columns
    for (let i = 0; i < 7; i++) {
        const id = `col-${i}`;
        piles[id] = new Column(id, 'column')
    }

    // discard
    piles['discard'] = new Pile('discard','discard')
}

function dealSolitaire(){
    const columns = Object.values(piles).filter(pile => pile.kind === 'column');
    const steps = [];
    for(let r = 0; r < 7; r++) {
        for(let c = r; c < 7; c++) {
            piles.deck.moveTo(columns[c]);
            steps.push({to: columns[c].id, faceUp: c === r});
        }
    }
    columns.forEach((col,n) => {
        col.faceDownCards = n;
    });
    return steps;
}

async function newSolitaireGame() {
    // stop whatever the last game was doing
    won = false;
    abortDrag();
    stopCascade();
    cancelDeal();
    moveHistory.clear();
    buildPiles();      // fresh piles: 52 cards
    renderAll();       // draw full deck and empty columns
    const steps = dealSolitaire(); // deal data only
    const finished = await animateDeal(steps, document.getElementById('deck'));
    if(finished) renderAll();
}

function renderPile(pile) { // {pile} => [elements]
    const pileEl = document.getElementById(pile.id);
    pileEl.replaceChildren();
    pile.names.forEach((card,n) => {
        const faceDown = (pile instanceof Column && !pile.isPositionFaceUp(n)) || pile.faceDown;
        const cardEl = createCardElement(card);
        if(faceDown) cardEl.dataset.faceDown = 'true';
        pileEl.appendChild(cardEl);
        if(pile.kind === 'discard') {
            const shown = Math.min(pile.size,3);
            const fromTop = pile.size - 1 - n;
        }
    });
    updateStackIndices(pileEl);
}

function renderAll() {
    Object.values(piles).forEach(renderPile);
}

function pileOf(el) { return piles[el.id];} // element => {pile}

const solitaireRules = {
    canPickup(stack) {
        // ID pile and position the clicked card
        const pile = pileOf(stack[0].parentElement);
        const position = pile.size - stack.length;

        // stock clicked
        if(pile.faceDown) return false;

        // discard or foundation => only top card
        if(!(pile instanceof Column)) return stack.length === 1;

        // run can't start in facedown part
        if(!pile.isPositionFaceUp(position)) return false;

        // sequence must be valid
        return isValidRun(stack.map(parseCard));
    },
    canDropOnColumn(stack,column) {
        const targetPile = pileOf(column);
        const stackLead = parseCard(stack[0]);

        // only kings go on empty targets
        if(targetPile.isEmpty) return stackLead.rank === 'K';

        // check valid child
        return isValidChild(parseCardData(targetPile.top),stackLead);
    },
    canDropOnFoundation(stack,foundation) {
        if(stack.length !== 1) return false;
        const target = pileOf(foundation);
        const top = target.isEmpty ? null : parseCardData(target.top);
        return canGoOnFoundation(top, parseCard(stack[0]));
    },
    canDropOnFreecell() {
        return false;
    },
    afterMove(source,target,stack) {
        const sourcePile = pileOf(source);
        const targetPile = pileOf(target);
        sourcePile.moveTo(targetPile,stack.length);
        if(sourcePile instanceof Column) {
            const flipped = sourcePile.flip();
            if(flipped) {renderPile(sourcePile);}
            return flipped;
        }
        return false;
    },
    afterUndo(move){
        if(!move.flipped) return;
        const sourcePile = pileOf(move.source);
        sourcePile.faceDownCards++;
        renderPile(sourcePile);
    },
    isWon() {
        return Object.values(piles)
            .filter(pile => pile.kind === 'foundation')
            .every(pile => pile.size === 13);
    },
};

function drawFromStock() {
    if(isDealing || won) return;
    if(piles.deck.isEmpty) {
        piles.discard.turnOver(piles.deck, piles.discard.size);
    } else piles.deck.turnOver(piles.discard, drawCount);
    renderPile(piles.deck);
    renderPile(piles.discard);
    moveHistory.clear();
}

function debugWinSolitaire() {
    const all = createDeck();   // 52 names in order

    // empty every pile
    Object.values(piles).forEach(p => {
        p.take(p.size);
        if (p instanceof Column) p.faceDownCards = 0;
    });

    // each suit: Ace to Queen on a foundation, its King face up on a column
    const suits = [...new Set(all.map(name => name.slice(-1)))];
    suits.forEach((suit, i) => {
        const cards = all.filter(name => name.endsWith(suit));
        piles[`foundation-${i}`].add(cards.slice(0, -1));
        piles[`col-${i}`].add(cards.slice(-1));
    });

    moveHistory.clear();
    renderAll();
}