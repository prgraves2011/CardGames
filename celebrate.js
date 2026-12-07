"use strict";

let winDialog = null;

const gravity = 2000;
const bounce = 0.75;
const minSpeed = 400;
const maxSpeed = 900;
const mxDt = 1/30;
const launchGap = 0.25;
const messageDelay = 3000;

let cascadeCanvas = null;
let cascadeCtx = null;
let launchOrder = [];
let flyingCards = [];
let sinceLaunch = 0;
let lastTime = null;
let frameId = null;
let messageTimer = null;

function buildWinDialog() { //nothing => element
    const dialog = document.createElement('dialog');
    dialog.className = 'win-dialog';

    const heading = document.createElement('h2');
    heading.textContent = 'You Won!';

    const message = document.createElement('p');
    message.textContent = 'Every card is home!';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'win-btn';
    button.textContent = 'Play Again';
    button.addEventListener('click', () => {
        dialog.close();
        resetCurrentGame();
    });

    dialog.append(heading,message,button);
    document.body.appendChild(dialog);
    return  dialog;
}

function showWinMessage() { //nothing => nothing - opens message
    if(!winDialog) winDialog = buildWinDialog();
    if(winDialog.open) return;
    winDialog.showModal();
}

function createCanvas () {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    Object.assign(canvas.style, {
        position: 'fixed',
        top: '0',
        left: '0',
        width: '100vw',
        height: '100vh',
        zIndex: '2000',
        pointerEvents: 'none'
    });

    document.body.appendChild(canvas);

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }

    resize();
    window.addEventListener('resize', resize);
}

function startCascade() {
    cascadeCanvas = document.createElement('canvas');
    cascadeCanvas.className = 'cascade';
    cascadeCanvas.addEventListener('click', () => {
        stopCascade();
        showWinMessage();
    });
    document.body.appendChild(cascadeCanvas);
    cascadeCanvas.width = window.innerWidth;
    cascadeCanvas.height = window.innerHeight;
    cascadeCtx = cascadeCanvas.getContext('2d');
    launchOrder = buildLaunchOrder();
    flyingCards = [];
    launchNextCard();
    sinceLaunch = 0;
    lastTime = null;
    frameId = requestAnimationFrame(frame);
    messageTimer = setTimeout(showWinMessage,messageDelay);
}

function buildLaunchOrder() { // notjing => elements
    const foundations = [...document.querySelectorAll('.foundation')];
    const order = [];
    for ( let rank = 12; rank >= 0; rank--) {
        for (const foundation of foundations) {
            const card = foundation.children[rank];
            if (card) order.push(card);
        }
    }
    return order;
}

function randomBetween(lo,hi) {
    return lo + Math.random() * (hi - lo);
}

function launchNextCard() {     //npthing => Y/N
    const card = launchOrder.shift();
    if (!card) return false;
    const rect = card.getBoundingClientRect();
    card.style.visibility = 'hidden';
    const sign = Math.random() < 0.5 ? -1: 1;
    flyingCards.push({
        img: card,
        x: rect.left,
        y: rect.top,
        w: rect.width,
        h: rect.height,
        vx: sign * randomBetween(minSpeed,maxSpeed),
        vy: randomBetween(-300,100),
    });
    return true;
}

function  moveCard(c,dt) { // {card} , s => nothing
    c.vy += gravity * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    const floor = cascadeCanvas.height;
    if(c.y + c.h > floor) {
        c.y = floor - c.h;
        c.vy = -c.vy * bounce;
    }
}

function isOffScreen(c) { // card => Y/N
    return c.x + c.w < 0 || c.x > cascadeCanvas.width;
}

function frame(now) { //timestamp => one frame
    const dt = lastTime === null ? 0 : Math.min((now - lastTime) / 1000, maxSpeed);
    lastTime = now;
    sinceLaunch += dt;
    if(sinceLaunch >= launchGap) {
        sinceLaunch = 0;
        launchNextCard();
    }
    for (const c of flyingCards) {
        moveCard(c, dt);
        cascadeCtx.drawImage(c.img, c.x, c.y, c.w, c.h);
    }

    // forget cards that have left the screen
    flyingCards = flyingCards.filter(c => !isOffScreen(c));

    // finished when nothing is left to launch or flying
    if (launchOrder.length === 0 && flyingCards.length === 0) {
        frameId = null;
        return;
    }
    frameId = requestAnimationFrame(frame);
}

function stopCascade() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    if (messageTimer !== null) clearTimeout(messageTimer);
    if (cascadeCanvas) cascadeCanvas.remove();
    cascadeCanvas = null;
    cascadeCtx    = null;
    launchOrder   = [];
    flyingCards   = [];
    lastTime      = null;
    frameId       = null;
    messageTimer  = null;
}