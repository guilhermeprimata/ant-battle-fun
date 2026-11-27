import '@fontsource/nunito/400.css';
import '@fontsource/nunito/800.css';
import Phaser from 'phaser';
import { render, h } from 'preact';
import { BootScene } from './render/BootScene';
import { ColonyScene } from './render/ColonyScene';
import { DefenseScene } from './render/DefenseScene';
import { WarScene } from './render/WarScene';
import { registerPwa } from './platform/pwa';
import { App } from './ui/App';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#2f5d22',
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  scene: [BootScene, DefenseScene, ColonyScene, WarScene],
});

(window as unknown as { __abf: unknown }).__abf = { game, debug: {} };

const ui = document.getElementById('ui');
if (ui) render(h(App, {}), ui);
registerPwa();
