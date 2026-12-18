import { createInitialGame } from './engine/game';
import { renderBoard } from './ui/boardView';
import './styles/main.css';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Could not find the app container');

renderBoard(app, createInitialGame());