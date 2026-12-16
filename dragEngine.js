"use strict";

let currentGameRules = null;
let isDealing = false;
let dealCounter = 0;
let won = false;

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
    if(!currentGameRules || isDealing) return;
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
    const move = moveHistory.undo();
    if (!move) {
        console.log('Nothing to undo.');
        return;
    }
    currentGameRules.afterUndo?.(move);
    commitMove(move.dest,move.source,move.stack,false);
}
function redo() {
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
    if(!currentGameRules || isDealing || won) return;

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
    commitMove(sourceContainer,target,draggedStack);
    cleanupDrag();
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
    if(!currentGameRules || isDealing || won) return;

    const card = e.target.closest('.card');
    if(!card) return;
    autoMove(card);
});
function autoMove(card) {
    const source = card.parentElement;
    if(card !== source.lastElementChild) return; // Cannot move a card from mid-stack
    if(source.classList.contains('foundation')) return; // Nothing moves from foundations

    // Check valid foundation
    const foundation = findValidFoundation(card);
    if (foundation){
        commitMove(source,foundation,[card]);
        return;
    }

    // Check freecells
    const freecell = findEmptyFreecell(card);
    if(freecell && !source.classList.contains('freecell')){
        commitMove(source,freecell,[card]);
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

// Deck, element, element, number => Promise
// async function dealCards(deck,deckCon,dest,count = 1) {
//     const myDeal = dealCounter;
//     for (let i = 0; i < count; i++){
//         if(deck.isEmpty) break;
//         if(myDeal !== dealCounter) return;
//         const [name] = deck.take();
//         const cardEl = createCardElement(name, deck.faceDown);
//         deckCon.appendChild(cardEl);
//         updateDeckPicture(deck,deckCon);
//         commitMove(deckCon,dest,[cardEl],false).then(() => turnUp(cardEl,name));
//         await delay(dealGap);
//     }
// }

async function animateDeal(steps,deckEl) {
    console.log('deck cards at start:', deckEl.children.length);
    cancelDeal();
    const myDeal = dealCounter;
    isDealing = true;
    const flights = [];
        try {
        for (const step of steps) {
            const card = deckEl.lastElementChild;
            const target = document.getElementById(step.to);

            const flight = animateMove(card, target);   // no await: the next card can leave before this one lands
            if (step.faceUp) flight.then(() => { delete card.dataset.faceDown; });
            flights.push(flight);

            await delay(DEAL_GAP);
            if (myDeal !== dealCounter) return false;   // a newer deal has started
        }

        await Promise.all(flights);                      // wait for the last card to land
        return myDeal === dealCounter;
    } finally {
        if (myDeal === dealCounter) isDealing = false;
    }
}