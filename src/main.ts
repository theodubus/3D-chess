import { WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { findPlayer } from './engine/player';
import specialMoves from './game/special-moves.pgn?raw';
import playerModel from './scene/assets/player.glb?url';
import salonModel from './scene/assets/salon.bin?url';
import { decorFinder } from './scene/decor/develop';
import salon from './scene/decor/salon.json';
import { modelFinder } from './scene/players';
import { SETTINGS } from './scene/settings';
import { elementOf } from './ui/element';
import { startPage } from './ui/page';

const canvas = elementOf('#view', HTMLCanvasElement);
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
const loader = new GLTFLoader();
// Sans leur modèle, les joueurs ne s'assoient pas, et sans le salon, la table est seule : la page marche quand même.
startPage(renderer, specialMoves, SETTINGS, findPlayer, modelFinder(loader, playerModel), decorFinder(loader, salonModel, salon, renderer));
