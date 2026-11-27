import Phaser from 'phaser';
import type { Simulation } from '../core/sim/simulation';
import { EVENT_MAP } from '../data/events';
import { QUEEN_MAP } from '../data/queens';
import { t } from '../i18n';
import { formatNumber } from '../i18n/format';
import { FRAMES, TextureFactory } from './TextureFactory';
import { toScreen } from './iso';

interface Ent {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  hpBar: Phaser.GameObjects.Graphics;
  tx: number;
  ty: number;
  lastSx: number;
  seen: number;
  flashT: number;
  lastHpRatio: number;
}

/** Sincroniza o estado do core com sprites (com pool, interpolacao e FX de combate). */
export class WorldView {
  private enemies = new Map<number, Ent>();
  private ants = new Map<number, Ent>();
  private minions = new Map<number, Ent>();
  private pool: Ent[] = [];
  private frame = 0;
  private stamp = 0;
  private queen: Phaser.GameObjects.Image;
  private mound: Phaser.GameObjects.Image;
  private projPool: Phaser.GameObjects.Image[] = [];
  private partPool: Phaser.GameObjects.Image[] = [];
  private txtPool: Phaser.GameObjects.Text[] = [];
  private activeTexts = 0;
  private gooGfx: Phaser.GameObjects.Graphics;
  private stompGfx: Phaser.GameObjects.Graphics;
  private crumbs = new Map<number, { sprite: Phaser.GameObjects.Image; seen: number }>();
  private crumbPool: Phaser.GameObjects.Image[] = [];
  private quoteTimer = 0;
  private quoteText: Phaser.GameObjects.Text | null = null;

  constructor(
    private scene: Phaser.Scene,
    private sim: Simulation,
  ) {
    const q = toScreen(sim.cfg.queen.x, sim.cfg.queen.y);
    this.mound = scene.add.image(q.x, q.y + 6, `${sim.state.biomeId}:mound`).setDepth(q.y + 1);
    this.queen = scene.add.image(q.x, q.y - 8, 'queen:0').setDepth(q.y + 3);
    this.gooGfx = scene.add.graphics().setDepth(-1e5);
    this.stompGfx = scene.add.graphics().setDepth(1e6 + 20);

    sim.on((e) => {
      const rm = this.sim.state.settings.reduceMotion;
      const qual = this.sim.state.settings.quality ?? 'high';
      if (e.t === 'attack') {
        this.projectile(e.fromX, e.fromY, e.toX, e.toY, e.ant);
        if (!rm && qual !== 'low') {
          const antEnt = this.ants.get(e.ant);
          if (antEnt) {
            this.scene.tweens.add({ targets: antEnt.sprite, scaleX: 1.15, scaleY: 0.88, duration: 70, yoyo: true });
          }
        }
        if (e.aoe) this.ringFx(e.toX, e.toY, e.aoe * 32, 0xff7722);
      } else if (e.t === 'enemyHit') {
        const ent = this.enemies.get(e.id);
        if (ent) ent.flashT = 80;
        if (qual !== 'low') this.floatDmg(e.x, e.y, formatNumber(e.damage, 'suffix'));
      } else if (e.t === 'enemyKilled') {
        const color = (this.sim.cfg.enemyDefs[e.def] as unknown as { color?: number })?.color ?? 0xffffff;
        const pCount = qual === 'low' ? 0 : qual === 'med' ? (e.boss ? 6 : 3) : e.boss ? 12 : 5;
        if (pCount > 0) this.deathPop(e.x, e.y, color, pCount);
        if (e.boss && !rm) this.scene.cameras.main.shake(180, 0.004);
      } else if (e.t === 'antPlaced') {
        const ant = this.sim.state.ants.find((a) => a.id === e.id);
        if (ant && !rm) {
          this.deathPop(ant.x, ant.y, 0xffd23f, 8);
          this.ringFx(ant.x, ant.y, 44, 0xffd23f);
        }
      } else if (e.t === 'antUpgraded') {
        const ant = this.sim.state.ants.find((a) => a.id === e.id);
        if (ant && !rm) {
          this.deathPop(ant.x, ant.y, 0x7df56c, 6);
          this.floatDmg(ant.x, ant.y, `LV ${e.level}!`);
        }
      } else if (e.t === 'waveCleared') {
        if (!rm) {
          this.ringFx(this.sim.cfg.queen.x, this.sim.cfg.queen.y, 120, 0x7df56c);
          this.floatDmg(this.sim.cfg.queen.x, this.sim.cfg.queen.y, `★ ${e.wave}!`);
        }
      } else if (e.t === 'bossSpawned') {
        if (!rm) this.scene.cameras.main.shake(220, 0.005);
      } else if (e.t === 'queenDamaged') {
        if (!rm) this.scene.cameras.main.shake(120, 0.003);
      } else if (e.t === 'heal') {
        this.ringFx(e.x, e.y, e.radius * 28, 0x62e877);
      } else if (e.t === 'ability' && e.kind === 'acidRain') {
        this.acidRainFx(e.x, e.y, e.radius);
      } else if (e.t === 'ability' && (e.kind === 'frenzy' || e.kind === 'colonyCall')) {
        this.ringFx(e.x, e.y, 160, e.kind === 'frenzy' ? 0xff4d4d : 0xffd23f);
      } else if (e.t === 'stompImpact') {
        this.ringFx(e.x, e.y, e.radius * 32, 0xff3b30);
      } else if (e.t === 'biomeChanged') {
        const nq = toScreen(this.sim.cfg.queen.x, this.sim.cfg.queen.y);
        if (this.scene.textures.exists(`${e.biomeId}:mound`)) this.mound.setTexture(`${e.biomeId}:mound`);
        this.mound.setPosition(nq.x, nq.y + 6).setDepth(nq.y + 1);
        this.queen.setPosition(nq.x, nq.y - 8).setDepth(nq.y + 3);
      }
    });
  }

  private acquire(tex: string): Ent {
    let ent = this.pool.pop();
    if (!ent) {
      const shadow = this.scene.add.image(0, 0, 'shadow');
      const sprite = this.scene.add.image(0, 0, tex);
      const hpBar = this.scene.add.graphics();
      ent = { sprite, shadow, hpBar, tx: 0, ty: 0, lastSx: 0, seen: 0, flashT: 0, lastHpRatio: -1 };
    }
    ent.sprite.setVisible(true).setTexture(tex).clearTint();
    ent.shadow.setVisible(true);
    ent.hpBar.setVisible(false).clear();
    ent.flashT = 0;
    ent.lastHpRatio = -1;
    return ent;
  }

  private release(ent: Ent): void {
    ent.sprite.setVisible(false).clearTint();
    ent.shadow.setVisible(false);
    ent.hpBar.setVisible(false);
    this.pool.push(ent);
  }

  private projectile(fx: number, fy: number, tx: number, ty: number, antId: number): void {
    const a = toScreen(fx, fy);
    const b = toScreen(tx, ty);
    const ant = this.sim.state.ants.find((x) => x.id === antId);
    let color = ant ? ((this.sim.cfg.antDefs[ant.def] as unknown as { color?: number }).color ?? 0xffffff) : 0xffffff;
    const pfx = this.sim.state.equippedProjFx;
    if (pfx === 'proj_rainbow') {
      const palette = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x6a4c93];
      color = palette[(antId + this.sim.state.tick) % palette.length]!;
    } else if (pfx === 'proj_confetti') {
      color = [0xffd23f, 0xff6b8b, 0x4cc9f0][this.sim.state.tick % 3]!;
    }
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

  private floatDmg(gx: number, gy: number, label: string): void {
    if (this.activeTexts >= 28 || this.sim.state.enemies.length > 120) return;
    const p = toScreen(gx, gy);
    const txt =
      this.txtPool.pop() ??
      this.scene.add.text(0, 0, '', {
        fontFamily: 'Nunito, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fff6b3',
        stroke: '#1e130c',
        strokeThickness: 3,
      });
    this.activeTexts++;
    txt.setText(label).setVisible(true).setAlpha(1).setPosition(p.x - 10, p.y - 24).setDepth(1e7 + 5).setOrigin(0.5);
    this.scene.tweens.add({
      targets: txt,
      y: p.y - 46,
      alpha: 0,
      duration: 450,
      onComplete: () => {
        txt.setVisible(false);
        this.activeTexts = Math.max(0, this.activeTexts - 1);
        this.txtPool.push(txt);
      },
    });
  }

  private deathPop(gx: number, gy: number, color: number, count: number): void {
    if (this.sim.state.enemies.length > 180) return;
    const p = toScreen(gx, gy);
    for (let i = 0; i < count; i++) {
      const part = this.partPool.pop() ?? this.scene.add.image(0, 0, 'particle');
      const ang = (i / count) * Math.PI * 2 + 0.3;
      const dist = 14 + (i % 3) * 6;
      part.setVisible(true).setTint(color).setPosition(p.x, p.y - 6).setScale(1).setAlpha(1).setDepth(1e7);
      this.scene.tweens.add({
        targets: part,
        x: p.x + Math.cos(ang) * dist,
        y: p.y - 6 + Math.sin(ang) * dist * 0.6,
        alpha: 0,
        scale: 0.3,
        duration: 280,
        onComplete: () => {
          part.setVisible(false);
          this.partPool.push(part);
        },
      });
    }
  }

  private ringFx(gx: number, gy: number, pxRadius: number, color: number): void {
    const p = toScreen(gx, gy);
    const g = this.scene.add.graphics().setPosition(p.x, p.y).setDepth(1e6 + 50);
    g.lineStyle(2.5, color, 0.85);
    g.strokeEllipse(0, 0, pxRadius * 2, pxRadius);
    g.setScale(0.3);
    this.scene.tweens.add({
      targets: g,
      scale: 1,
      alpha: 0,
      duration: 260,
      onComplete: () => g.destroy(),
    });
  }

  private acidRainFx(gx: number, gy: number, radius: number): void {
    this.ringFx(gx, gy, radius * 32, 0x57e34a);
    const p = toScreen(gx, gy);
    for (let i = 0; i < 12; i++) {
      const part = this.partPool.pop() ?? this.scene.add.image(0, 0, 'particle');
      const ox = ((i % 5) - 2) * 18;
      const oy = (Math.floor(i / 5) - 1) * 12;
      part.setVisible(true).setTint(0x57e34a).setPosition(p.x + ox, p.y - 120 + oy).setScale(1.4).setAlpha(0.9).setDepth(1e7);
      this.scene.tweens.add({
        targets: part,
        y: p.y + oy,
        alpha: 0,
        duration: 300 + i * 25,
        onComplete: () => {
          part.setVisible(false);
          this.partPool.push(part);
        },
      });
    }
  }

  private drawHpBar(g: Phaser.GameObjects.Graphics, ratio: number, width: number, color: number): void {
    g.clear();
    const r = Math.max(0, Math.min(1, ratio));
    g.fillStyle(0x111111, 0.85);
    g.fillRect(-width / 2 - 1, -1, width + 2, 5);
    g.fillStyle(color, 1);
    g.fillRect(-width / 2, 0, width * r, 3);
  }

  update(time: number, dtMs: number): void {
    const s = this.sim.state;
    this.stamp++;
    this.frame = Math.floor(time / 110) % FRAMES;
    const k = Math.min(1, dtMs / 55);
    const qf = Math.floor(time / 260) % FRAMES;
    this.queen.setTexture(`queen:${qf}`);
    const qData = QUEEN_MAP[s.equippedQueen];
    if (qData && qData.id !== 'formosa') this.queen.setTint(qData.color);
    else this.queen.clearTint();

    this.gooGfx.clear();
    if (s.gooZones.length > 0) {
      this.gooGfx.fillStyle(0x9be54b, 0.45);
      for (const gz of s.gooZones) {
        const gp = toScreen(gz.x, gz.y);
        this.gooGfx.fillEllipse(gp.x, gp.y + 4, 28, 14);
      }
    }

    this.stompGfx.clear();
    if (s.stompWarn) {
      const sp = toScreen(s.stompWarn.x, s.stompWarn.y);
      const pulse = 0.5 + 0.5 * Math.sin(time / 80);
      this.stompGfx.lineStyle(3, 0xff3b30, 0.7 + pulse * 0.3);
      this.stompGfx.strokeEllipse(sp.x, sp.y, 140, 70);
    }

    for (const a of s.ants) {
      let ent = this.ants.get(a.id);
      const evoTier = a.branch2 ? 2 : a.branch1 ? 1 : 0;
      const skinId = s.equippedSkins[a.def];
      const desiredKey = skinId
        ? TextureFactory.ensureAntSkin(this.scene, a.def, skinId, evoTier)
        : `ant:${a.def}${evoTier > 0 ? `:e${evoTier}` : ''}`;
      const fIdx = Math.floor(time / 300 + a.id) % FRAMES;
      const tex = this.scene.textures.exists(`${desiredKey}:${fIdx}`) ? `${desiredKey}:${fIdx}` : `ant:${a.def}:${fIdx}`;
      const p = toScreen(a.x, a.y);
      if (!ent) {
        ent = this.acquire(tex);
        ent.sprite.setPosition(p.x, p.y - 6);
        ent.shadow.setPosition(p.x, p.y + 3);
        ent.sprite.setDepth(p.y + 2);
        ent.shadow.setDepth(p.y + 1);
        this.ants.set(a.id, ent);
      } else {
        ent.sprite.setTexture(tex).setPosition(p.x, p.y - 6).setDepth(p.y + 2);
        ent.shadow.setPosition(p.x, p.y + 3).setDepth(p.y + 1);
      }
      ent.sprite.setAlpha((a.swallowedT ?? 0) > 0 ? 0.3 : 1);
      if ((a.stunT ?? 0) > 0) ent.sprite.setTint(0x99ccff);
      else if ((a.poisonT ?? 0) > 0) ent.sprite.setTint(0xb565ff);
      else ent.sprite.clearTint();
      const maxHp = this.sim.maxAntHp(a);
      const ratio = a.hp / maxHp;
      if (ratio < 0.999) {
        ent.hpBar.setVisible(true).setPosition(p.x, p.y - 26).setDepth(p.y + 5);
        if (Math.abs(ratio - ent.lastHpRatio) > 0.02) {
          this.drawHpBar(ent.hpBar, ratio, 24, 0x55dd66);
          ent.lastHpRatio = ratio;
        }
      } else {
        ent.hpBar.setVisible(false);
      }
      ent.seen = this.stamp;
    }

    const cb = s.settings.colorblind;
    const view = this.scene.cameras.main.worldView;
    const pad = 96;

    // balao de fala ocasional de formiga ociosa
    this.quoteTimer += dtMs;
    if (this.quoteTimer >= 12_000 && s.ants.length > 0 && !s.settings.reduceMotion) {
      this.quoteTimer = 0;
      const pick = s.ants[s.tick % s.ants.length]!;
      const qp = toScreen(pick.x, pick.y);
      const msg = t(`ant.${pick.def}.quote`);
      if (!this.quoteText) {
        this.quoteText = this.scene.add.text(0, 0, '', {
          fontFamily: 'Nunito, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#1b1104',
          backgroundColor: '#ffe082',
          padding: { x: 6, y: 3 },
        });
      }
      this.quoteText.setText(msg).setPosition(qp.x, qp.y - 42).setOrigin(0.5).setDepth(1e7 + 20).setVisible(true).setAlpha(1);
      this.scene.tweens.add({ targets: this.quoteText, alpha: 0, delay: 2000, duration: 600 });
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
      const inView = p.x >= view.x - pad && p.x <= view.right + pad && p.y >= view.y - pad && p.y <= view.bottom + pad;
      ent.sprite.setVisible(inView);
      ent.shadow.setVisible(inView);
      if (!inView) {
        ent.hpBar.setVisible(false);
        ent.seen = this.stamp;
        continue;
      }
      const fly = this.sim.cfg.enemyDefs[def]?.flying ?? false;
      const lift = fly ? 18 + Math.sin(time / 120 + e.id) * 3 : 0;
      ent.tx = p.x;
      ent.ty = p.y - lift - 6;
      const nx = ent.sprite.x + (ent.tx - ent.sprite.x) * k;
      const ny = ent.sprite.y + (ent.ty - ent.sprite.y) * k;
      if (Math.abs(ent.tx - ent.lastSx) > 0.3) ent.sprite.setFlipX(ent.tx < ent.lastSx);
      ent.lastSx = ent.tx;
      ent.sprite.setTexture(tex).setPosition(nx, ny).setDepth(p.y + 2).setAlpha((e.burrowT ?? 0) > 0 ? 0.28 : 1);
      ent.shadow.setPosition(nx, p.y + 3).setDepth(p.y + 1).setScale(fly ? 0.7 : e.boss ? 1.6 : 1);

      if (ent.flashT > 0) {
        ent.flashT -= dtMs;
        ent.sprite.setTintMode(Phaser.TintModes.FILL).setTint(0xffffff);
      } else {
        ent.sprite.setTintMode(Phaser.TintModes.MULTIPLY);
        if (e.stunT > 0) {
          ent.sprite.setTint(cb ? 0xf0e442 : 0xffe066);
        } else if (e.slowT > 0) {
          ent.sprite.setTint(cb ? 0x56b4e9 : 0x70d6ff);
        } else if (s.activeEventId && EVENT_MAP[s.activeEventId]) {
          ent.sprite.setTint(EVENT_MAP[s.activeEventId]!.tintHex);
        } else {
          ent.sprite.clearTint();
        }
      }

      const ratio = e.hp.div(e.maxHp).toNumber();
      if (e.boss || ratio < 0.999) {
        const w = e.boss ? 44 : 26;
        ent.hpBar.setVisible(true).setPosition(nx, ny - (e.boss ? 28 : 18)).setDepth(p.y + 6);
        if (Math.abs(ratio - ent.lastHpRatio) > 0.02 || ent.lastHpRatio < 0) {
          const barCol = cb ? (e.boss ? 0xd55e00 : 0xe69f00) : e.boss ? 0xff4444 : 0xff7744;
          this.drawHpBar(ent.hpBar, ratio, w, barCol);
          ent.lastHpRatio = ratio;
        }
      } else {
        ent.hpBar.setVisible(false);
      }
      ent.seen = this.stamp;
    }

    for (const m of s.minions) {
      let ent = this.minions.get(m.id);
      const mp = toScreen(m.x, m.y);
      const tex = `minion:${this.frame}`;
      if (!ent) {
        ent = this.acquire(tex);
        ent.sprite.setPosition(mp.x, mp.y - 4);
        this.minions.set(m.id, ent);
      }
      ent.sprite.setTexture(tex).setPosition(mp.x, mp.y - 4).setDepth(mp.y + 2);
      ent.shadow.setPosition(mp.x, mp.y + 2).setDepth(mp.y + 1).setScale(0.65);
      ent.seen = this.stamp;
    }

    this.sweep(this.ants);
    this.sweep(this.enemies);
    this.sweep(this.minions);

    // migalhas clicaveis
    for (const c of s.crumbs) {
      let ce = this.crumbs.get(c.id);
      if (!ce) {
        const sp = this.crumbPool.pop() ?? this.scene.add.image(0, 0, 'crumb');
        sp.setVisible(true);
        ce = { sprite: sp, seen: this.stamp };
        this.crumbs.set(c.id, ce);
      }
      const cp = toScreen(c.x, c.y);
      const bob = Math.sin(time / 140 + c.id) * 3;
      const blink = c.ttl < 2 ? (Math.floor(time / 120) % 2 ? 0.5 : 1) : 1;
      ce.sprite.setPosition(cp.x, cp.y - 6 + bob).setDepth(cp.y + 8).setAlpha(blink);
      ce.seen = this.stamp;
    }
    for (const [id, ce] of this.crumbs) {
      if (ce.seen !== this.stamp) {
        ce.sprite.setVisible(false);
        this.crumbPool.push(ce.sprite);
        this.crumbs.delete(id);
      }
    }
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
