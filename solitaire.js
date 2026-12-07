"use strict";

let piles;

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

    // deal solitare after DOM is built
    currentGameRules = null;
    dealSolitaire();

    // render all piles
    Object.values(piles).forEach(renderPile);
}

function dealSolitaire(){
    const columns = Object.values(piles).filter(pile => pile.kind === 'column');
    columns.forEach((col,n) => {
        piles.deck.moveTo(col,n+1);
        col.faceDownCards = n;
    });
}

function renderPile(pile) { // {pile} => [elements]
    const pileEl = document.getElementById(pile.id);
    pileEl.replaceChildren();
    pile.names.forEach((card,n) => {
        const faceDown = (pile instanceof Column && !pile.isPositionFaceUp(n)) || pile.faceDown;
        const cardEl = createCardElement(card);
        if(faceDown) cardEl.dataset.faceDown = 'true';
        pileEl.appendChild(cardEl);
    });
    updateStackIndices(pileEl);
}

const solitaireRules = {
    canPickUp(stack) {
        // ID pile
        const pile = pileOf(stack[0].parentElement);

        // ID card
        const position = pile.size - stack.length;

        // deck => refuse
        if(pile.type === 'deck') return false;

        // foundation => refuse
        if(pile.type === 'foundation') return false;

        // run in column begins face down => refuse
        if(pile instanceof Column && !pile.isPositionFaceUp(position)) return false;

        // discard => allow one card
        if(pile.type === 'discard' && stack.length === 1) return true;

        
    },
};