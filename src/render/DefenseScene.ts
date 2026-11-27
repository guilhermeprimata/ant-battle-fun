import Phaser from 'phaser';

export class DefenseScene extends Phaser.Scene {
  constructor() {
    super('Defense');
  }
  create(): void {
    this.cameras.main.setBackgroundColor('#2f5d22');
  }
}
