import { WebGLRenderer } from 'three';
import opera from './game/examples/opera.pgn?raw';
import { loadRiggedPlayer } from './scene/rigged-player';
import settings from './scene/settings.proto.json';
import { elementOf } from './ui/element';
import { startPage } from './ui/page';

const canvas = elementOf('#view', HTMLCanvasElement);
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
startPage(renderer, opera, settings, await loadRiggedPlayer());
