import { createInitialGame } from './engine/game';
import { startBoard } from './ui/controller';
import './styles/main.css';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Could not find the app container');

startBoard(app, createInitialGame());