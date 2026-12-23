"use strict";

// CARD UTILITIES
const rank_val = {
    A: 1,
    '2': 2,
    '3': 3,
    '4': 4,
    '5': 5,
    '6': 6,
    '7': 7,
    '8': 8,
    '9': 9,
    '10': 10,
    J: 11,
    Q: 12,
    K: 13,
};

const suitColor = {
    C: 'B',
    S: 'B',
    D: 'R',
    H: 'R',
};

const rankToWord = {
    A: 'Ace',
    '2': 'Two',
    '3': 'Three',
    '4': 'Four',
    '5': 'Five',
    '6': 'Six',
    '7': 'Seven',
    '8': 'Eight',
    '9': 'Nine',
    '10': 'Ten',
    J: 'Jack',
    Q: 'Queen',
    K: 'King'
};

const suitToWord = {
    H: 'Hearts',
    C: 'Clubs',
    D: 'Diamonds',
    S: 'Spades'
};

function parseCard(card){
    const name = card.dataset.card;
    return parseCardData(name);
}

function parseCardData(name){
    const suit = name.charAt(name.length-1);
    const rank = name.substring(0,name.length-1);
    return {rank,suit};
}


// DECK UTILITIES

function createDeck(){
    // create cards
    const suits = ['H', 'D', 'C', 'S'];
    const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];

    // build a deck
    const deck = [];
    for (const suit of suits) {
        for (const rank of ranks) {
            //create a suit-rank pair and append to deck
            deck.push(`${rank}${suit}`);
        }
    }
    return deck;
}

function shuffleDeck(deck){
    for ( let i = deck.length -1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

function clearContainers(selector = '.column, .freecell, .foundation, .deckSpace'){
    document.querySelectorAll(selector).forEach(container => {
        container.innerHTML = '';
    });
}

function getMovingStack(cardEl) {
    const container = cardEl.parentElement;
    const cards = [...container.querySelectorAll('.card')];
    const index = cards.indexOf(cardEl);
    return cards.slice(index);
}


// VISUAL UTILITIES

function updateStackIndices(container) {
    container.style.setProperty('--pile-size',container.children.length);
    const cards = [...container.querySelectorAll('.card')];
    cards.forEach((card, index) => {
        card.style.setProperty('--stack-index', index);
    });
}

function animateMove(card,target,{instant = isReducedMotion()} = {}) {
    if(instant){
        target.appendChild(card);
        updateStackIndices(target);
        card.style.left = '';
        card.style.top = '';
        card.style.transform = '';
        card.style.transition = '';
        card.style.zIndex = '';
        return Promise.resolve();
    }
    const first = card.getBoundingClientRect();
    target.appendChild(card);
    updateStackIndices(target);

    card.style.left = '';
    card.style.top = '';
    const last = card.getBoundingClientRect();

    const dx = first.left - last.left;
    const dy = first.top - last.top;
    card.style.transition = 'none';
    card.style.transform = `translate(${dx}px,${dy}px)`;
    card.getBoundingClientRect();

    const flight = {};
    card.flight = flight;

    return new Promise(resolve => {
        let landed = false;
        function finish() {
            if(landed) return;
            landed = true;
            card.removeEventListener('transitionend', finish);
            card.removeEventListener('transitioncancel', finish);
            if(card.flight === flight) {
                card.style.transition = '';
                if(card.parentElement !== document.body) card.style.zIndex = '';
            }
            resolve();
        }
        card.addEventListener('transitionend', finish);
        card.addEventListener('transitioncancel', finish);
        setTimeout(finish,300);

        requestAnimationFrame( () => {
            card.style.zIndex = 'var(--cardZindex)';
            card.style.transition = `transform 150ms ease-out`;
            card.style.transform = '';
        });
    });
}

function createCardElement(name,isFaceDown = false) {
    const card = document.createElement('img');
    card.className = 'card';
    card.draggable = false;
    if (isFaceDown) {
        card.src = 'cards/rear.png'
        card.alt = 'Face-down card';
        card.dataset.faceDown = '';
    } else {
        turnUp(card,name);
    }    
    return card;
}

function turnUp(cardEl,name) {
    const {rank,suit} = parseCardData(name);
    cardEl.alt = `${rankToWord[rank]} of ${suitToWord[suit]}`;
    cardEl.src = `cards/${name}.png`;
    cardEl.dataset.card = name;
    delete cardEl.dataset.faceDown;
}

function isReducedMotion() {
    return typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}


// PILES AND DECKS

let piles;

class Pile {
    #names; // Private to the class, 'Pile'
    constructor(id, kind, {names = [], faceDown = false} = {}) { //Constructors are private
        this.id = id;
        this.kind = kind;
        this.faceDown = faceDown;
        this.#names = [...names];
    }
    // Accessible to the exteded class 'Pile'...
    get names() {return [...this.#names];}
    get top() {return this.#names.at(-1);}
    get size() {return this.#names.length;}
    get isEmpty() {return this.#names.length === 0;}
    take(count = 1) {return this.#names.splice(-count,count);}
    add(names) {this.#names.push(...names);}
    moveTo(otherPile, count = 1) {otherPile.add(this.take(count));}
    turnOver(otherPile,count = 1) {otherPile.add(this.take(count).reverse());}
    shuffle() {
        shuffleDeck(this.#names);
        return this;
    }
}
class Deck extends Pile { // Extended class for decks
    constructor(id = 'deck', names = createDeck()) { //Constructors are private
        super(id, 'deck', {names, faceDown: true}); // Calls the 'Class:Pile' constructor
    }
}
class Column extends Pile {
    faceDownCards = 0;
    flip() {
        if(this.size > 0 && this.faceDownCards === this.size) {
            this.faceDownCards--;
            return true;
        } return false;
    }
    isPositionFaceUp(index) {
        return index >= this.faceDownCards; 
    }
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
function renderAll() {
    Object.values(piles).forEach(renderPile);
}
function pileOf(el) { return piles[el.id];} // element => {pile}

function pilesOfKind(kind) {
    return Object.values(piles).filter(p => p.kind === kind);
}


// SOLVER

function snapshot() {
    const pairs = Object.entries(piles);
    const newPairs = pairs.map(([id, pile]) => {
        const data = { names: pile.names };        // every pile
        if (pile.kind === 'column') {
            data.faceDownCards = pile.faceDownCards;       // columns only
        }
        return [id, data];                 // the new pair
    });
    return Object.fromEntries(newPairs);
}