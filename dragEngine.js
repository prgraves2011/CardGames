"use strict";

let currentGameRules = null;
let isDealing = false;
let skipDeal = false;
let dealCounter = 0;
let won = false;
let autoRun = false;

// Move History
class MoveHistory {
    #moves = [];
    #undone = [];
    push(source,dest,stack,flipped=false){
        if(source === dest) return;
        this.#moves.push({source,dest,stack:[...stack],flipped});
        this.#undone.length = 0;
    }
    undo(){
        const move = this.#moves.pop();
        if(move) this.#undone.push(move);
        return move;
    }
    redo(){
        const move = this.#undone.pop();
        if(move) this.#moves.push(move);
        return move;
    }
    clear(){
        this.#moves.length = 0;
        this.#undone.length = 0;
    }
    peek(){
        return this.#moves.at(-1);
    }
}
let moveHistory = new MoveHistory();

document.addEventListener('keydown', e => {
    if(!currentGameRules || isDealing || autoRun) return;
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey){
        e.preventDefault();
        undo();
    } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        redo();
        }
    }
);
function undo() {
    if(autoRun) return;
    const move = moveHistory.undo();
    if (!move) {
        console.log('Nothing to undo.');
        return;
    }
    currentGameRules.afterUndo?.(move);
    commitMove(move.dest,move.source,move.stack,false);
}
function redo() {
    if(autoRun) return;
    const move = moveHistory.redo();
    if (!move) {console.log('Nothing to redo.'); return;}
        commitMove(move.source,move.dest,move.stack,false);
}

function commitMove(sourceCon,destCon,stack,record=true) {
    const landings = stack.map(card => animateMove(card,destCon));
    updateStackIndices(sourceCon);
    updateStackIndices(destCon);
    const flipped = currentGameRules.afterMove?.(sourceCon,destCon,stack);
    if(record) moveHistory.push(sourceCon,destCon,stack,flipped);
    return Promise.all(landings)
        .then(() => {
            if(destCon.classList.contains('foundation')) checkWin();
            updateHints();
        });
}

// Check for a win
function checkWin() {
    if (!currentGameRules || won || isDealing) return;
    if (currentGameRules.isWon?.()) {
        won = true;
        startCascade();
    }
}

// prevent drag native behaviour
document.addEventListener('dragstart', e => e.preventDefault());

// Global variables
let draggedStack = [];
let dragOffsetX = 0;
let dragOffsetY = 0;
let stackOffsets = [];
let sourceContainer = null;
const dragThreshold = 4;
let dragStartX = 0;
let dragStartY = 0;
let dragStarted = false;

// pointer-down
document.addEventListener('pointerdown',startDrag);
function startDrag(e) {
    if(!currentGameRules || isDealing || won || autoRun) return;

    const card = e.target.closest('.card');
    if (!card) return;

    // prevent drags from foundations
    if (card.closest('.foundation')) return;

    // prevent invalid stacks moving
    const stack = getMovingStack(card);
    if(!currentGameRules.canPickup(stack)) return;
    
    sourceContainer = card.parentElement;    
    draggedStack = stack;

    const rect = card.getBoundingClientRect();
    dragOffsetX = e.clientX - rect.left;
    dragOffsetY = e.clientY - rect.top;

    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragStarted = false;
};
function prepareDraggedCards(stack){
    const leadTop = stack[0].getBoundingClientRect().top;
    stackOffsets = stack.map(c => c.getBoundingClientRect().top - leadTop);
    stack.forEach((c,i) => {
        const r = c.getBoundingClientRect();
            c.style.left = `${r.left}px`;
            c.style.top  = `${r.top}px`;
            c.style.zIndex = 1000 + i;
            c.style.pointerEvents = 'none';
            document.body.appendChild(c);
        });    
}

// pointer-move
document.addEventListener('pointermove',dragStack);
function dragStack(e){
    // no stack selected
    if (draggedStack.length === 0) return;

    // lift cards once pointer has moved far enough
    if(!dragStarted) {
        const moved = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);
        if(moved < dragThreshold) return;
        dragStarted = true;
        prepareDraggedCards(draggedStack);
    }

    // move the cards
    draggedStack.forEach((card, i) => {
        card.style.left = `${e.clientX - dragOffsetX}px`;
        card.style.top  = `${e.clientY - dragOffsetY + stackOffsets[i]}px`;
    });
}

// pointer-up
document.addEventListener('pointerup',dropStack);
function dropStack(e){
    if(!currentGameRules || isDealing || won) return;

    if (draggedStack.length === 0) return;
    if(!dragStarted) {
        draggedStack = [];
        sourceContainer = null;
        return;
    }
    const dropTarget = e.target.closest('.foundation, .freecell, .column');
    const target = validateMove(currentGameRules,dropTarget,draggedStack);
    releaseStack(target);
}
function releaseStack(target){
    const source = sourceContainer;
    const landed = commitMove(source,target,draggedStack);
    cleanupDrag();
    if(target !== source) landed.then(() => autoSeq({safeOnly: true}));
}
function validateMove(rules,dropTarget,stack){
    if(!dropTarget) return sourceContainer;
    if(dropTarget.classList.contains('column')) {
        return rules.canDropOnColumn(stack,dropTarget) ? dropTarget : sourceContainer;
    }
    if(dropTarget.classList.contains('freecell')) {
        return rules.canDropOnFreecell(stack,dropTarget) ? dropTarget : sourceContainer;
    }
    if(dropTarget.classList.contains('foundation')) {
        return rules.canDropOnFoundation(stack,dropTarget) ? dropTarget : sourceContainer;
    }
    return sourceContainer;
}
function cleanupDrag(){
    draggedStack.forEach(card => {
        card.style.pointerEvents = '';
    });
    draggedStack = [];
    sourceContainer = null;
    dragStarted = false;
}

// Pointer-leave
document.addEventListener('pointercancel',cancelDrag);
document.addEventListener('DOMContentLoaded', () => {
    const board = document.getElementById('game-container');
    board.addEventListener('pointerleave',cancelDrag);
    board.addEventListener('pointerdown', () => {
        if(isDealing) skipDeal = true;
    });
})
function cancelDrag(){
    if(!sourceContainer) return;
    if(!dragStarted) return;
    releaseStack(sourceContainer);
}
function abortDrag(){
    draggedStack.forEach(card => card.remove());
    draggedStack = [];
    sourceContainer = null;
    dragStarted = false;
}

// Double-click helpers
document.addEventListener('dblclick', e => {
    if(!currentGameRules || isDealing || won || autoRun) return;

    const card = e.target.closest('.card');
    if(!card) return;
    autoMove(card);
});
function autoMove(card) {
    const source = card.parentElement;
    if(card !== source.lastElementChild) return; // Cannot move a card from mid-stack
    if(!currentGameRules.canPickup([card])) return;
    if(source.classList.contains('foundation')) return; // Nothing moves from foundations

    // Check valid foundation
    const foundation = findValidFoundation(card);
    if (foundation){
        commitMove(source,foundation,[card]).then(() => autoSeq({safeOnly: true}));
        return;
    }

    // Check freecells
    const freecell = findEmptyFreecell(card);
    if(freecell && !source.classList.contains('freecell')){
        commitMove(source,freecell,[card]).then(() => autoSeq({safeOnly: true}));
        return;
    }
}
function findEmptyFreecell(card) {
    const freecells = document.querySelectorAll('.freecell');
    return [...freecells].find(cell => currentGameRules.canDropOnFreecell([card],cell));
}
function findValidFoundation(card){
    const foundations = document.querySelectorAll('.foundation');
    return [...foundations].find(foundation => currentGameRules.canDropOnFoundation([card],foundation));
}
function findColumnMove(columnEl) {
    const cards = [...columnEl.children];
    if (cards.length === 0) return null;
    const others = [...document.querySelectorAll('.column')]
        .filter(col => col !== columnEl && col.children.length > 0);
    let start = cards.length - 1;
    while (start > 0 && currentGameRules.canPickup(getMovingStack(cards[start - 1]))) {
        start--;
    }
    const stack = getMovingStack(cards[start]);
    if (!currentGameRules.canPickup(stack)) return null;
    for (const col of others) {
        if (currentGameRules.canDropOnColumn(stack, col)) return col;
    }
    return null;
}
function updateHints() {
    document.querySelectorAll('.column').forEach(col => {
        col.classList.toggle('has-move', findColumnMove(col) !== null);
    });
}
async function autoSeq({ safeOnly = false } = {}) {
    if (!currentGameRules || isDealing || won || autoRun) return;
    autoRun = true;
    try {
        let moved = true;
        while (moved && !won) {
            moved = false;

            // rebuilt every pass: the last move may have emptied a pile or uncovered a card
            const sources = Object.values(piles).filter(pile =>
                (pile.kind === 'column' || pile.kind === 'freecell' || pile.kind === 'discard') &&
                !pile.isEmpty
            );

            for (const pile of sources) {
                const source = document.getElementById(pile.id);
                const card = source.lastElementChild;
                const target = findValidFoundation(card);

                if (target && (!safeOnly || isSafeHome(card))) {
                    await commitMove(source, target, [card]);
                    moved = true;
                    break;              // start a fresh pass from the new board
                }
            }
        }
    } finally {
        autoRun = false;                // always cleared, however the run ends
    }
}
function suitScore(suit) {
    const foundation = Object.values(piles).find(pile =>
        pile.kind === 'foundation' &&
        !pile.isEmpty &&
        parseCardData(pile.top).suit === suit
    );
    return foundation ? foundation.size : 0;
}
function isSafeHome(card) {     // element => Y/N
    const {rank,suit} = parseCard(card);
    const value = rank_val[rank];
    if(value <= 2) return true;
    const otherSuits = Object.keys(suitColor).filter(s => suitColor[s] !== suitColor[suit]);    
    return otherSuits.every(s => suitScore(s) >= value -1);
}

// Decks and dealing
const DEAL_GAP = 60;

// number => Promise
function delay(ms){
    return new Promise(resolve => {
        setTimeout(resolve,ms)
    });
}

// Stops a deal in progress
function cancelDeal(){
    dealCounter++;
    isDealing = false;
}

async function animateDeal(steps,deckEl) {
    cancelDeal();
    skipDeal = false;
    const myDeal = dealCounter;
    isDealing = true;
    const flights = [];
    try {
        for (const step of steps) {
            const card = deckEl.lastElementChild;
            const target = document.getElementById(step.to);
            const instant = isReducedMotion() || skipDeal;

            const flight = animateMove(card, target, {instant});   // no await: the next card can leave before this one lands
            if (step.faceUp) flight.then(() => { delete card.dataset.faceDown; });
            flights.push(flight);

            if(!instant) await delay(DEAL_GAP);
            if (myDeal !== dealCounter) return false;   // a newer deal has started
        }

        await Promise.all(flights);                      // wait for the last card to land
        return myDeal === dealCounter;
    } finally {
        if (myDeal === dealCounter) isDealing = false;
    }
}

// solver

async function playMoves(moves) {
    autoRun = true;
    const myDeal = dealCounter;
    try {
        for(const move of moves) {
            const from = document.getElementById(move.from);
            const to = document.getElementById(move.to);
            const cards = [...from.children].slice(-move.count);
            await commitMove(from,to,cards);
            if(myDeal !== dealCounter) return;
        }        
    } finally {
        autoRun = false;
    }
}