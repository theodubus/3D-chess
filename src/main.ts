import { WebGLRenderer } from 'three';
import opera from './game/examples/opera.pgn?raw';
import { Mannequin } from './scene/mannequin';
import settings from './scene/settings.proto.json';
import { elementOf } from './ui/element';
import { startPage } from './ui/page';

const canvas = elementOf('#view', HTMLCanvasElement);
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
startPage(renderer, opera, settings, new Mannequin());
