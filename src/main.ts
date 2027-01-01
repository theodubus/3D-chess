import { WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { findPlayer } from './engine/player';
import specialMoves from './game/special-moves.pgn?raw';
import playerModel from './scene/assets/player.glb?url';
import { modelFinder } from './scene/players';
import { SETTINGS } from './scene/settings';
import { elementOf } from './ui/element';
import { startPage } from './ui/page';

const canvas = elementOf('#view', HTMLCanvasElement);
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
// Sans leur modèle, les joueurs ne s'assoient pas, et la page marche quand même.
startPage(renderer, specialMoves, SETTINGS, findPlayer, modelFinder(new GLTFLoader(), playerModel));
