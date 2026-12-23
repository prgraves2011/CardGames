'use strict';

let currentGame = null;

const CARD_BACKS = [
    'cards/rearBlack.png',
    'cards/rearBlue.png',
    'cards/rearRed.png',
    'cards/rearGreen.png'
];
const preLoadedBacks = [];
window.addEventListener('load', () => {
    CARD_BACKS.forEach(src => {
        const img = new Image();
        img.src = src;
        img.decode().catch(() => {});
        preLoadedBacks.push(img);
    });
});

function loadGame(gameName) {
    document.body.classList.add('game-loaded');
    closeGamesMenu();
    //check chosen game is active ==> if so, do nothing, else, load new game
    if (currentGame === gameName) {

        console.log('Selected game is currently loaded.');
        return;
        
    } else{

        // assign active game
        currentGame = gameName;
        
        // update active button
        document.querySelectorAll('.menu-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.getElementById(`btn-${gameName}`).classList.add('active');

        // clear game container
        abortDrag();
        stopCascade();
        cancelDrag();
        const container = document.getElementById('game-container');
        container.innerHTML = '';
        container.className = '';

        //report game selection
        console.log(`${gameName} selected`);        

        //load selected game
        if (gameName === 'freecell') {
            console.log('Loading Freecell...');
            loadFreecell(container);
        } else if (gameName === 'solitaire') {
            console.log('Loading Solitaire...');
            loadSolitaire(container);
        }
    }
}

// reset current game
function resetCurrentGame() {
    closeGamesMenu();
    if (currentGame === 'freecell') {
        dealFreecell();
        console.log('Freecell reset');
    } else if (currentGame === 'solitaire') {
        newSolitaireGame();
        console.log('Solitaire reset');
    }
}

// settings and games menu
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('settings-btn').addEventListener('click',toggleSettings);
    document.getElementById('games-btn').addEventListener('click',gamesMenu);
    let saved = null;
    try { saved = localStorage.getItem('hints'); } catch {}
    if (saved === 'off') {
        document.body.classList.add('hints-off');
        document.getElementById('hints-btn').setAttribute('aria-pressed', false);
    }
});
function toggleSettings() {
    const isOpen = document.getElementById('settings-panel').classList.toggle('open');
    document.getElementById('settings-btn').setAttribute('aria-expanded', isOpen);
}
function gamesMenu() {
    const isOpen = document.getElementById('games-panel').classList.toggle('open');
    document.getElementById('games-btn').setAttribute('aria-expanded', isOpen);
    document.getElementById('game-container').classList.toggle('invisible', isOpen);
}
function closeGamesMenu() {
    document.getElementById('games-panel').classList.remove('open');
    document.getElementById('games-btn').setAttribute('aria-expanded', false);
    document.getElementById('game-container').classList.remove('invisible');
}
function closeSettingsMenu() {
    document.getElementById('settings-panel').classList.remove('open');
    document.getElementById('settings-btn').setAttribute('aria-expanded', false);
}
document.addEventListener('click', (e) => {
    const panel = document.getElementById('settings-panel');
    if(!panel.classList.contains('open')) return;

    const button = document.getElementById('settings-btn');
    if(panel.contains(e.target) || button.contains(e.target)) return;

    closeSettingsMenu();
});
function toggleHints() {
    const off = document.body.classList.toggle('hints-off');
    document.getElementById('hints-btn').setAttribute('aria-pressed', !off);
    try { localStorage.setItem('hints', off ? 'off' : 'on'); } catch {}
}

// zoom control
const BOARD_W = 968;
const BOARD_H = 500;
let zoomLevel = 1;
let autoFit = false;

function zoomIn() {
    zoomLevel += 0.1;
    if (zoomLevel > 1.5) zoomLevel = 1.5; // Max zoom
    applyZoom();
    setAutoFit(false);
}
function zoomOut() {
    zoomLevel -= 0.1;
    if (zoomLevel < 0.8) zoomLevel = 0.8; // Min zoom
    applyZoom();
    setAutoFit(false);
}
function applyZoom() {
    document.documentElement.style.setProperty('--zoom', zoomLevel);
}
function fitToWindow() {
    zoomLevel = Math.min(window.innerWidth / BOARD_W, (window.innerHeight) / BOARD_H);
    applyZoom();
}
function setAutoFit(on) {
    autoFit = on;
    document.querySelector('.zoom-control').classList.toggle('auto', on);
    document.getElementById('fit-btn').setAttribute('aria-pressed', on);
    if (on) fitToWindow();
}

function toggleAutoFit() { setAutoFit(!autoFit); }
window.addEventListener('resize', () => { if (autoFit) fitToWindow(); });

// theme switcher
document.addEventListener(
    'DOMContentLoaded',
    initialiseThemeSwitcher
);
function initialiseThemeSwitcher(){

    const themeButtons =
    document.querySelectorAll('.theme-btn');
    themeButtons.forEach(button => {
        button.addEventListener('click',handleThemeClick);
    })
}
function handleThemeClick(e){
    const button = e.currentTarget;
    setActiveThemeButton(button);
    applyTheme(button.dataset.theme);
}
function setActiveThemeButton(activeButton){
    document.querySelectorAll('.theme-btn').forEach(button => {
        button.classList.remove('active');
    })
    activeButton.classList.add('active');
}
function applyTheme(themeName){
    document.documentElement.setAttribute('data-theme',themeName);
}
function toggleDark() {
    const dark = document.documentElement.classList.toggle('dark');
    document.getElementById('dark-btn').setAttribute('aria-pressed', dark);
    try { localStorage.setItem('dark', dark ? 'on' : 'off');} catch {}
}