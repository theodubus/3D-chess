import { WebGLRenderer } from 'three';
import specialMoves from './game/special-moves.pgn?raw';
import { elementOf } from './ui/element';
import { startPage } from './ui/page';

const canvas = elementOf('#view', HTMLCanvasElement);
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
startPage(renderer, specialMoves);
