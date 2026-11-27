import Phaser from 'phaser';
import type { Simulation } from '../core/sim/simulation';
import { FRAMES } from './TextureFactory';
import { toScreen } from './iso';

interface Ent {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  tx: number;
  ty: number;
  lastSx: number;
  seen: number;
}

/** Sincroniza o estado do core com sprites (com pool e suavizacao de posicao). */
export class WorldView {
  private enemies = new Map<number, Ent>();
  private ants = new Map<number, Ent>();
  private pool: Ent[] = [];
  private frame = 0;
  private stamp = 0;
  private queen: Phaser.GameObjects.Image;
  private projPool: Phaser.GameObjects.Image[] = [];

  constructor(
    private scene: Phaser.Scene,
    private sim: Simulation,
  ) {
    const q = toScreen(sim.cfg.queen.x, sim.cfg.queen.y);
    scene.add.image(q.x, q.y + 6, 'mound').setDepth(q.y + 1);
    this.queen = scene.add.image(q.x, q.y - 8, 'queen:0').setDepth(q.y + 3);
    sim.on((e) => {
      if (e.t === 'attack') this.projectile(e.fromX, e.fromY, e.toX, e.toY, e.ant);
    });
  }

  private acquire(tex: string): Ent {
    let ent = this.pool.pop();
    if (!ent) {
      const shadow = this.scene.add.image(0, 0, 'shadow');
      const sprite = this.scene.add.image(0, 0, tex);
      ent = { sprite, shadow, tx: 0, ty: 0, lastSx: 0, seen: 0 };
    }
    ent.sprite.setVisible(true).setTexture(tex);
    ent.shadow.setVisible(true);
    return ent;
  }

  private release(ent: Ent): void {
    ent.sprite.setVisible(false);
    ent.shadow.setVisible(false);
    this.pool.push(ent);
  }

  private projectile(fx: number, fy: number, tx: number, ty: number, antId: number): void {
    const a = toScreen(fx, fy);
    const b = toScreen(tx, ty);
    const ant = this.sim.state.ants.find((x) => x.id === antId);
    const color = ant ? (this.sim.cfg.antDefs[ant.def] as unknown as { color: number }).color : 0xffffff;
    const p = this.projPool.pop() ?? this.scene.add.image(0, 0, 'proj');
    p.setVisible(true).setTint(color).setPosition(a.x, a.y - 14).setDepth(1e7).setAlpha(1);
    this.scene.tweens.add({
      targets: p,
      x: b.x,
      y: b.y - 10,
      duration: 110,
      onComplete: () => {
        p.setVisible(false);
        this.projPool.push(p);
      },
    });
  }

  update(time: number, dtMs: number): void {
    const s = this.sim.state;
    this.stamp++;
    this.frame = Math.floor(time / 110) % FRAMES;
    const k = Math.min(1, dtMs / 55);
    const qf = Math.floor(time / 260) % FRAMES;
    this.queen.setTexture(`queen:${qf}`);

    for (const a of s.ants) {
      let ent = this.ants.get(a.id);
      const tex = `ant:${a.def}:${Math.floor(time / 300 + a.id) % FRAMES}`;
      if (!ent) {
        ent = this.acquire(tex);
        const p = toScreen(a.x, a.y);
        ent.sprite.setPosition(p.x, p.y - 6);
        ent.shadow.setPosition(p.x, p.y + 3);
        ent.sprite.setDepth(p.y + 2);
        ent.shadow.setDepth(p.y + 1);
        this.ants.set(a.id, ent);
      } else {
        ent.sprite.setTexture(tex);
      }
      ent.seen = this.stamp;
    }

    for (const e of s.enemies) {
      const def = e.def;
      let ent = this.enemies.get(e.id);
      const p = toScreen(e.x, e.y);
      const tex = `enemy:${def}:${this.frame}`;
      if (!ent) {
        ent = this.acquire(tex);
        ent.sprite.setPosition(p.x, p.y);
        ent.lastSx = p.x;
        this.enemies.set(e.id, ent);
      }
      const fly = this.sim.cfg.enemyDefs[def]?.flying ?? false;
      const lift = fly ? 18 + Math.sin(time / 120 + e.id) * 3 : 0;
      ent.tx = p.x;
      ent.ty = p.y - lift - 6;
      const nx = ent.sprite.x + (ent.tx - ent.sprite.x) * k;
      const ny = ent.sprite.y + (ent.ty - ent.sprite.y) * k;
      if (Math.abs(ent.tx - ent.lastSx) > 0.3) ent.sprite.setFlipX(ent.tx < ent.lastSx);
      ent.lastSx = ent.tx;
      ent.sprite.setTexture(tex).setPosition(nx, ny).setDepth(p.y + 2);
      ent.shadow.setPosition(nx, p.y + 3).setDepth(p.y + 1).setScale(fly ? 0.7 : e.boss ? 1.6 : 1);
      ent.seen = this.stamp;
    }

    this.sweep(this.ants);
    this.sweep(this.enemies);
  }

  private sweep(map: Map<number, Ent>): void {
    for (const [id, ent] of map) {
      if (ent.seen !== this.stamp) {
        this.release(ent);
        map.delete(id);
      }
    }
  }
}
