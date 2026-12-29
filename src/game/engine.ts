import { BotBrain } from './ai';
import { renderArena } from './arena';
import { sound } from './audio';
import { loadAllSprites, type FighterSpriteSet } from './sprites';
import {
  ARENA_LEFT,
  ARENA_RIGHT,
  ATTACK_SPECS,
  BLOCK_DAMAGE_REDUCTION,
  FRAME_SIZE,
  FRAMES_PER_SHEET,
  GamePhase,
  GRAVITY,
  GROUND_Y,
  HURT_BOX_CROUCH_HEIGHT,
  HURT_BOX_HEIGHT,
  HURT_BOX_WIDTH,
  JUMP_VELOCITY,
  MAX_HP,
  PIVOT_X,
  PIVOT_Y,
  PUSH_BOX_HALF,
  ROUND_TIME,
  RUN_SPEED,
  SPRITE_SCALE,
  TUMBLE_PIVOT_Y,
  WALK_SPEED,
  WINS_NEEDED,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type AttackMove,
  type Difficulty,
  type Fighter,
  type FloatingText,
  type HudSnapshot,
  type InputState,
  type MatchStats,
  type Particle,
  type SpriteKey,
} from './types';

export interface TouchInputPayload {
  moveX: number;
  moveY: number;
  block: boolean;
}

const PARTICLE_POOL_SIZE = 120;
const FLOATING_TEXT_POOL_SIZE = 20;

export class FightingEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private sprites: FighterSpriteSet | null = null;
  private spritesLoaded = false;
  private loadProgress = 0;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private worldTime = 0;
  private hudSyncTimer = 0;

  private phase: GamePhase = 'MENU';
  private previousPhase: GamePhase = 'MENU';
  private phaseTimer = 0;
  private difficulty: Difficulty = 'normal';

  private roundNumber = 1;
  private playerWins = 0;
  private botWins = 0;
  private roundTimer = ROUND_TIME;
  private winner: 'player' | 'bot' | 'draw' | null = null;
  private bannerText = '';
  private bannerSub = '';
  private bannerId = 0;

  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private shakeOffsetX = 0;
  private shakeOffsetY = 0;
  private koSlowMoTimer = 0;
  private cameraX = 0;
  private dustStepTimerP = 0;
  private dustStepTimerB = 0;

  private player: Fighter;
  private bot: Fighter;
  private botBrain = new BotBrain();
  private stats: MatchStats = {
    playerHits: 0,
    botHits: 0,
    playerBlocked: 0,
    damageDealt: 0,
    maxCombo: 0,
  };

  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  // Input tracking: separate held state from edge-triggered presses
  private keys = new Set<string>();
  private touchState: TouchInputPayload = { moveX: 0, moveY: 0, block: false };
  private pendingJump = false;
  private pendingPunch = false;
  private pendingKick = false;

  // Bindings for cleanup
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundResize: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snapshot: HudSnapshot) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Tidak dapat membuat context Canvas 2D.');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    this.player = this.createFighter('player', WORLD_WIDTH * 0.34, 1);
    this.bot = this.createFighter('bot', WORLD_WIDTH * 0.66, -1);

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 4,
        color: '#ffffff',
        kind: 'spark',
        angle: 0,
        spin: 0,
      });
    }

    for (let i = 0; i < FLOATING_TEXT_POOL_SIZE; i++) {
      this.floatingTexts.push({
        active: false,
        x: 0,
        y: 0,
        vy: 0,
        text: '',
        color: '#ffffff',
        life: 0,
        maxLife: 1,
        scale: 1,
      });
    }

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = this.handleBlur.bind(this);
    this.boundResize = this.resize.bind(this);

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    window.addEventListener('resize', this.boundResize);

    this.resize();
    this.pushHud();
    this.bootSprites();
  }

  private async bootSprites(): Promise<void> {
    try {
      this.sprites = await loadAllSprites((progress) => {
        this.loadProgress = progress;
        this.pushHud();
      });
      this.spritesLoaded = true;
      this.loadProgress = 1;
      this.pushHud();
    } catch (err) {
      console.error(err);
    }
  }

  private createFighter(
    id: 'player' | 'bot',
    x: number,
    facing: 1 | -1
  ): Fighter {
    return {
      id,
      x,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing,
      grounded: true,
      hp: MAX_HP,
      displayHp: MAX_HP,
      maxHp: MAX_HP,
      state: 'idle',
      stateTimer: 0,
      animFrame: 0,
      animTimer: 0,
      activeAttack: null,
      hasHit: false,
      hitFlashTimer: 0,
      blockFlashTimer: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      attackBuffer: null,
      attackBufferTimer: 0,
      invulnTimer: 0,
      comboCount: 0,
      comboTimer: 0,
      landSquash: 0,
      tumbleAngle: 0,
      dashMomentumTimer: 0,
    };
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    window.removeEventListener('resize', this.boundResize);
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = parent.clientWidth || window.innerWidth;
    const height = parent.clientHeight || window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
  }

  // Public Controls called by React UI
  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
    this.pushHud();
  }

  public toggleMute(): void {
    sound.unlock();
    sound.setMuted(!sound.muted);
    this.pushHud();
  }

  public startMatch(): void {
    sound.unlock();
    this.roundNumber = 1;
    this.playerWins = 0;
    this.botWins = 0;
    this.winner = null;
    this.stats = {
      playerHits: 0,
      botHits: 0,
      playerBlocked: 0,
      damageDealt: 0,
      maxCombo: 0,
    };
    this.startRound();
  }

  public startRound(): void {
    this.player = this.createFighter('player', WORLD_WIDTH * 0.34, 1);
    this.bot = this.createFighter('bot', WORLD_WIDTH * 0.66, -1);
    this.botBrain.reset();
    this.roundTimer = ROUND_TIME;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.koSlowMoTimer = 0;
    this.pendingJump = false;
    this.pendingPunch = false;
    this.pendingKick = false;

    for (const p of this.particles) p.active = false;
    for (const ft of this.floatingTexts) ft.active = false;

    this.phase = 'ROUND_INTRO';
    this.phaseTimer = 1.45;
    this.triggerBanner(`RONDE ${this.roundNumber}`, 'SIAP BERTARUNG');
    sound.playGong();
    this.pushHud();
  }

  public returnToMenu(): void {
    this.phase = 'MENU';
    this.player = this.createFighter('player', WORLD_WIDTH * 0.34, 1);
    this.bot = this.createFighter('bot', WORLD_WIDTH * 0.66, -1);
    this.winner = null;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.koSlowMoTimer = 0;
    this.pendingJump = false;
    this.pendingPunch = false;
    this.pendingKick = false;
    this.pushHud();
  }

  public togglePause(): void {
    if (this.phase === 'FIGHTING' || this.phase === 'ROUND_INTRO') {
      this.previousPhase = this.phase;
      this.phase = 'PAUSED';
      this.keys.clear();
      this.touchState = { moveX: 0, moveY: 0, block: false };
      this.pushHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = this.previousPhase;
      this.pushHud();
    }
  }

  public setTouchAxes(moveX: number, moveY: number): void {
    this.touchState.moveX = Math.max(-1, Math.min(1, moveX));
    this.touchState.moveY = Math.max(-1, Math.min(1, moveY));
  }

  public setTouchBlock(blocking: boolean): void {
    sound.unlock();
    this.touchState.block = blocking;
  }

  public triggerJump(): void {
    sound.unlock();
    if (this.phase === 'FIGHTING') this.pendingJump = true;
  }

  public triggerPunch(): void {
    sound.unlock();
    if (this.phase === 'FIGHTING') this.pendingPunch = true;
  }

  public triggerKick(): void {
    sound.unlock();
    if (this.phase === 'FIGHTING') this.pendingKick = true;
  }

  private triggerBanner(text: string, sub: string): void {
    this.bannerText = text;
    this.bannerSub = sub;
    this.bannerId += 1;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      [
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Space',
      ].includes(code)
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (code === 'Escape' || code === 'KeyP') {
      this.togglePause();
      return;
    }

    if (this.phase === 'MENU' && (code === 'Enter' || code === 'Space')) {
      if (this.spritesLoaded) this.startMatch();
      return;
    }

    if (this.phase === 'MATCH_OVER' && code === 'Enter') {
      this.startMatch();
      return;
    }

    sound.unlock();
    this.keys.add(code);

    if (this.phase === 'FIGHTING') {
      if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') {
        this.pendingJump = true;
      } else if (code === 'KeyJ' || code === 'KeyZ') {
        this.pendingPunch = true;
      } else if (code === 'KeyK' || code === 'KeyX') {
        this.pendingKick = true;
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleBlur(): void {
    this.keys.clear();
    this.touchState = { moveX: 0, moveY: 0, block: false };
    if (this.phase === 'FIGHTING' || this.phase === 'ROUND_INTRO') {
      this.previousPhase = this.phase;
      this.phase = 'PAUSED';
      this.pushHud();
    }
  }

  private readPlayerInput(): InputState {
    let moveX = this.touchState.moveX;
    let moveY = this.touchState.moveY;

    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp');

    if (left && !right) moveX = -1;
    else if (right && !left) moveX = 1;
    if (down && !up) moveY = 1;
    else if (up && !down) moveY = -1;

    const block =
      this.touchState.block ||
      this.keys.has('KeyL') ||
      this.keys.has('KeyC') ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight');

    const jumpPressed = this.pendingJump;
    const punchPressed = this.pendingPunch;
    const kickPressed = this.pendingKick;

    this.pendingJump = false;
    this.pendingPunch = false;
    this.pendingKick = false;

    return {
      moveX,
      moveY,
      block,
      jumpPressed,
      punchPressed,
      kickPressed,
    };
  }

  private update(dt: number): void {
    if (this.phase === 'PAUSED') return;

    this.worldTime += dt;

    // Update decaying screen shake even during hitstop
    if (this.shakeIntensity > 0.2) {
      this.shakeOffsetX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.shakeOffsetY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.shakeIntensity *= Math.pow(0.0018, dt);
    } else {
      this.shakeIntensity = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }

    // Update floating particles and popups
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    // Smooth delayed damage bar catch-up
    this.smoothDisplayHp(this.player, dt);
    this.smoothDisplayHp(this.bot, dt);

    // Menu live scene breathing
    if (this.phase === 'MENU') {
      this.player.x = WORLD_WIDTH * 0.36;
      this.bot.x = WORLD_WIDTH * 0.64;
      this.player.facing = 1;
      this.bot.facing = -1;
      this.advanceIdleAnim(this.player, dt);
      this.advanceIdleAnim(this.bot, dt);
      this.cameraX = Math.sin(this.worldTime * 0.35) * 18;
      return;
    }

    // Hitstop freeze frames for crisp impact feel
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    const simDt = this.koSlowMoTimer > 0 ? dt * 0.35 : dt;
    if (this.koSlowMoTimer > 0) {
      this.koSlowMoTimer = Math.max(0, this.koSlowMoTimer - dt);
    }

    // Round phase transitions
    if (this.phase === 'ROUND_INTRO') {
      this.phaseTimer -= dt;
      this.advanceIdleAnim(this.player, dt);
      this.advanceIdleAnim(this.bot, dt);
      this.updateCamera(dt);
      if (this.phaseTimer <= 0) {
        this.phase = 'FIGHTING';
        this.triggerBanner('SERANG!', '');
        this.pushHud();
      }
      return;
    }

    if (this.phase === 'ROUND_OVER') {
      this.phaseTimer -= dt;
      this.stepFighterPhysics(this.player, simDt, this.emptyInput());
      this.stepFighterPhysics(this.bot, simDt, this.emptyInput());
      this.updateCamera(dt);
      if (this.phaseTimer <= 0) {
        if (this.playerWins >= WINS_NEEDED) {
          this.phase = 'MATCH_OVER';
          this.winner = 'player';
          this.pushHud();
        } else if (this.botWins >= WINS_NEEDED) {
          this.phase = 'MATCH_OVER';
          this.winner = 'bot';
          this.pushHud();
        } else {
          this.roundNumber += 1;
          this.startRound();
        }
      }
      return;
    }

    if (this.phase === 'MATCH_OVER') {
      this.stepFighterPhysics(this.player, dt * 0.5, this.emptyInput());
      this.stepFighterPhysics(this.bot, dt * 0.5, this.emptyInput());
      return;
    }

    // ACTIVE FIGHTING
    const playerInput = this.readPlayerInput();
    const botInput = this.botBrain.update(simDt, this.bot, this.player, this.difficulty);

    this.roundTimer = Math.max(0, this.roundTimer - simDt);

    this.stepFighterPhysics(this.player, simDt, playerInput);
    this.stepFighterPhysics(this.bot, simDt, botInput);

    // Pushbox separation so fighters don't overlap weirdly
    this.resolvePushboxes();

    // Update facing toward opponent when grounded & idle/moving/blocking
    this.updateFacing(this.player, this.bot);
    this.updateFacing(this.bot, this.player);

    // Running foot dust feedback
    this.emitRunDust(this.player, simDt, true);
    this.emitRunDust(this.bot, simDt, false);

    // Strict active-frame attack hit checks (once per attack)
    this.checkAttackHit(this.player, this.bot);
    this.checkAttackHit(this.bot, this.player);

    // Smooth camera drift centered between fighters
    this.updateCamera(simDt);

    // Check KO or Time Over
    if (this.player.hp <= 0 || this.bot.hp <= 0) {
      this.handleKo();
    } else if (this.roundTimer <= 0) {
      this.handleTimeOver();
    }

    // Periodic HUD sync (throttled for crisp 60fps Canvas performance)
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.05) {
      this.hudSyncTimer = 0;
      this.pushHud();
    }
  }

  private emptyInput(): InputState {
    return {
      moveX: 0,
      moveY: 0,
      block: false,
      jumpPressed: false,
      punchPressed: false,
      kickPressed: false,
    };
  }

  private advanceIdleAnim(f: Fighter, dt: number): void {
    f.animTimer += dt;
    if (f.animTimer >= 0.11) {
      f.animTimer = 0;
      f.animFrame = (f.animFrame + 1) % FRAMES_PER_SHEET;
    }
  }

  private smoothDisplayHp(f: Fighter, dt: number): void {
    if (f.displayHp > f.hp) {
      const drop = Math.max(180 * dt, (f.displayHp - f.hp) * 4.5 * dt);
      f.displayHp = Math.max(f.hp, f.displayHp - drop);
    } else {
      f.displayHp = f.hp;
    }
  }

  private updateCamera(dt: number): void {
    const midX = (this.player.x + this.bot.x) * 0.5;
    const target = (midX - WORLD_WIDTH * 0.5) * 0.14;
    this.cameraX += (target - this.cameraX) * Math.min(1, dt * 6);
  }

  private updateFacing(f: Fighter, other: Fighter): void {
    const canTurn =
      f.grounded &&
      (f.state === 'idle' ||
        f.state === 'walk' ||
        f.state === 'run' ||
        f.state === 'crouch' ||
        f.state === 'block');
    if (canTurn && Math.abs(other.x - f.x) > 10) {
      f.facing = other.x >= f.x ? 1 : -1;
    }
  }

  private emitRunDust(f: Fighter, dt: number, isPlayer: boolean): void {
    if (!f.grounded || f.state !== 'run') return;
    if (isPlayer) {
      this.dustStepTimerP -= dt;
      if (this.dustStepTimerP <= 0) {
        this.dustStepTimerP = 0.16;
        this.spawnDust(f.x - f.facing * 12, GROUND_Y - 2, -f.facing * 60, -24, 3);
      }
    } else {
      this.dustStepTimerB -= dt;
      if (this.dustStepTimerB <= 0) {
        this.dustStepTimerB = 0.16;
        this.spawnDust(f.x - f.facing * 12, GROUND_Y - 2, -f.facing * 60, -24, 3);
      }
    }
  }

  private stepFighterPhysics(f: Fighter, dt: number, input: InputState): void {
    if (f.hitFlashTimer > 0) f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
    if (f.blockFlashTimer > 0) f.blockFlashTimer = Math.max(0, f.blockFlashTimer - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.landSquash > 0) f.landSquash = Math.max(0, f.landSquash - dt * 6);
    if (f.dashMomentumTimer > 0) f.dashMomentumTimer = Math.max(0, f.dashMomentumTimer - dt);
    if (f.comboTimer > 0) {
      f.comboTimer -= dt;
      if (f.comboTimer <= 0) f.comboCount = 0;
    }

    // Coyote time & input buffer timers
    if (f.grounded) f.coyoteTimer = 0.085;
    else f.coyoteTimer = Math.max(0, f.coyoteTimer - dt);

    if (input.jumpPressed) f.jumpBufferTimer = 0.12;
    else f.jumpBufferTimer = Math.max(0, f.jumpBufferTimer - dt);

    if (input.punchPressed) {
      f.attackBuffer = 'punch';
      f.attackBufferTimer = 0.14;
    } else if (input.kickPressed) {
      f.attackBuffer = 'kick';
      f.attackBufferTimer = 0.14;
    } else if (f.attackBufferTimer > 0) {
      f.attackBufferTimer -= dt;
      if (f.attackBufferTimer <= 0) f.attackBuffer = null;
    }

    f.stateTimer += dt;

    // 1. KO TUMBLE state
    if (f.state === 'tumble') {
      f.vy += GRAVITY * 0.9 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vx *= Math.pow(0.28, dt);
      f.animTimer += dt;
      if (f.animTimer >= 0.08) {
        f.animTimer = 0;
        f.animFrame = (f.animFrame + 1) % FRAMES_PER_SHEET;
      }
      if (f.y >= GROUND_Y) {
        if (Math.abs(f.vy) > 190) {
          f.y = GROUND_Y;
          f.vy = -f.vy * 0.36;
          this.spawnDust(f.x, GROUND_Y, 0, -40, 8);
          sound.playLand();
        } else {
          f.y = GROUND_Y;
          f.vy = 0;
          f.vx *= 0.8;
          f.grounded = true;
          f.animFrame = 4; // resting flat pose in tumble sheet
        }
      }
      this.clampArena(f);
      return;
    }

    // 2. HITSTUN state
    if (f.state === 'hitstun') {
      f.vx *= Math.pow(0.06, dt);
      if (f.stateTimer <= 0) {
        f.state = f.grounded ? 'idle' : 'jump';
        f.animFrame = 0;
        f.animTimer = 0;
      } else {
        f.animTimer += dt;
        const progress = 1 - Math.max(0, Math.min(1, f.stateTimer / 0.34));
        f.animFrame = Math.min(7, Math.floor(progress * 7));
      }
    }

    // 3. ACTIVE ATTACK state
    else if (f.activeAttack) {
      const spec = ATTACK_SPECS[f.activeAttack];
      f.animTimer += dt;
      if (f.animTimer >= spec.frameDuration) {
        f.animTimer -= spec.frameDuration;
        f.animFrame += 1;
      }

      // Lunge friction during ground attack
      if (f.grounded && f.activeAttack === 'dashatk') {
        if (f.animFrame <= 3) {
          f.vx = f.facing * spec.lungeVx;
        } else {
          f.vx *= Math.pow(0.04, dt);
        }
      } else if (f.grounded) {
        f.vx *= Math.pow(0.02, dt);
      } else {
        // Subtle air control during uair
        f.vx += input.moveX * 320 * dt;
        f.vx = Math.max(-RUN_SPEED, Math.min(RUN_SPEED, f.vx));
      }

      if (f.animFrame >= FRAMES_PER_SHEET) {
        f.activeAttack = null;
        f.hasHit = false;
        f.state = f.grounded ? 'idle' : 'jump';
        f.animFrame = 0;
        f.animTimer = 0;
      }
    }

    // 4. LANDING recovery state
    else if (f.state === 'fall_land') {
      f.vx *= Math.pow(0.015, dt);
      f.animTimer += dt;
      if (f.animTimer >= 0.032) {
        f.animTimer = 0;
        f.animFrame += 1;
        if (f.animFrame >= FRAMES_PER_SHEET) {
          f.state = 'idle';
          f.animFrame = 0;
        }
      }
      // Allow attack/jump cancel during late landing
      if (f.animFrame >= 3 && this.tryConsumeAction(f, input)) {
        // transitioned
      }
    }

    // 5. NEUTRAL / MOVEMENT / BLOCK / CROUCH / AIR
    else {
      const consumed = this.tryConsumeAction(f, input);

      if (!consumed) {
        if (f.grounded) {
          const absX = Math.abs(input.moveX);
          if (input.block) {
            f.state = 'block';
            f.vx *= Math.pow(0.005, dt);
            f.animFrame = 2; // crisp guarded crouching pose
          } else if (input.moveY > 0.55) {
            f.state = 'crouch';
            f.vx *= Math.pow(0.01, dt);
            f.animTimer += dt;
            if (f.animTimer >= 0.065 && f.animFrame < 7) {
              f.animTimer = 0;
              f.animFrame = Math.min(7, f.animFrame + 1);
            }
          } else if (absX > 0.14) {
            const running = absX > 0.62;
            const speed = running ? RUN_SPEED : WALK_SPEED;
            const dir = Math.sign(input.moveX);
            f.vx = dir * speed;
            if (running) f.dashMomentumTimer = 0.2;

            const nextState = running ? 'run' : 'walk';
            if (f.state !== nextState) {
              f.state = nextState;
              f.animFrame = 0;
              f.animTimer = 0;
            } else {
              f.animTimer += dt;
              const rate = running ? 0.068 : 0.095;
              if (f.animTimer >= rate) {
                f.animTimer = 0;
                f.animFrame = (f.animFrame + 1) % FRAMES_PER_SHEET;
              }
            }
          } else {
            f.vx *= Math.pow(0.008, dt);
            if (f.state !== 'idle') {
              f.state = 'idle';
              f.animFrame = 0;
              f.animTimer = 0;
            } else {
              this.advanceIdleAnim(f, dt);
            }
          }
        } else {
          // Airborne movement
          const airTarget = input.moveX * (RUN_SPEED * 0.88);
          f.vx += (airTarget - f.vx) * Math.min(1, dt * 6.5);
          f.state = 'jump';
          f.animTimer += dt;
          if (f.animTimer >= 0.075) {
            f.animTimer = 0;
            f.animFrame = (f.animFrame + 1) % FRAMES_PER_SHEET;
          }
        }
      }
    }

    // Integrate gravity & velocity
    if (!f.grounded || f.vy < 0) {
      f.vy += GRAVITY * dt;
    }

    f.x += f.vx * dt;
    f.y += f.vy * dt;

    // Ground landing detection
    if (f.y >= GROUND_Y) {
      const wasAirborne = !f.grounded && f.vy > 140;
      f.y = GROUND_Y;
      f.vy = 0;
      f.grounded = true;

      if (wasAirborne) {
        f.landSquash = 1;
        this.spawnDust(f.x, GROUND_Y, 0, -35, 7);
        sound.playLand();
        if (f.state === 'jump' || (f.activeAttack && ATTACK_SPECS[f.activeAttack].aerial)) {
          f.activeAttack = null;
          f.hasHit = false;
          f.state = 'fall_land';
          f.animFrame = 0;
          f.animTimer = 0;
        }
      }
    }

    this.clampArena(f);
  }

  private tryConsumeAction(f: Fighter, input: InputState): boolean {
    // 1. Jump (with coyote time + input buffer)
    if (f.jumpBufferTimer > 0 && f.coyoteTimer > 0 && !input.block) {
      f.vy = JUMP_VELOCITY;
      f.grounded = false;
      f.coyoteTimer = 0;
      f.jumpBufferTimer = 0;
      f.state = 'jump';
      f.animFrame = 0;
      f.animTimer = 0;
      f.landSquash = 0;
      this.spawnDust(f.x, GROUND_Y, -f.vx * 0.15, -45, 6);
      sound.playJump();
      return true;
    }

    // 2. Attack selection (dashatk / uair / jab_combo / ftilt)
    if (f.attackBuffer) {
      const btn = f.attackBuffer;
      f.attackBuffer = null;
      f.attackBufferTimer = 0;

      let chosen: AttackMove;
      if (!f.grounded) {
        chosen = 'uair';
      } else if (
        f.state === 'run' ||
        (Math.abs(input.moveX) > 0.62 && f.dashMomentumTimer > 0)
      ) {
        chosen = 'dashatk';
      } else if (input.moveY < -0.55) {
        // Allow up + attack from ground as hop-up air kick!
        f.vy = JUMP_VELOCITY * 0.66;
        f.grounded = false;
        chosen = 'uair';
      } else if (btn === 'kick') {
        chosen = 'ftilt';
      } else {
        chosen = 'jab_combo';
      }

      // Face input direction before swinging
      if (Math.abs(input.moveX) > 0.25) {
        f.facing = input.moveX >= 0 ? 1 : -1;
      }

      this.beginAttack(f, chosen);
      return true;
    }

    return false;
  }

  private beginAttack(f: Fighter, move: AttackMove): void {
    const spec = ATTACK_SPECS[move];
    f.activeAttack = move;
    f.hasHit = false;
    f.state = move;
    f.animFrame = 0;
    f.animTimer = 0;
    f.stateTimer = 0;
    if (f.grounded) {
      f.vx = f.facing * spec.lungeVx * 0.45;
    }
    sound.playWhoosh(move === 'ftilt' ? 0.85 : move === 'dashatk' ? 1.15 : 1.0);
  }

  private clampArena(f: Fighter): void {
    if (f.x < ARENA_LEFT) {
      f.x = ARENA_LEFT;
      if (f.vx < 0) f.vx = 0;
    } else if (f.x > ARENA_RIGHT) {
      f.x = ARENA_RIGHT;
      if (f.vx > 0) f.vx = 0;
    }
  }

  private resolvePushboxes(): void {
    const dx = this.bot.x - this.player.x;
    const minDist = PUSH_BOX_HALF * 2;
    const verticalClose = Math.abs(this.player.y - this.bot.y) < 105;

    if (verticalClose && Math.abs(dx) < minDist) {
      const overlap = (minDist - Math.abs(dx)) * 0.5;
      const sign = dx >= 0 ? 1 : -1;
      this.player.x -= sign * overlap;
      this.bot.x += sign * overlap;
      this.clampArena(this.player);
      this.clampArena(this.bot);
    }
  }

  private checkAttackHit(attacker: Fighter, defender: Fighter): void {
    if (!attacker.activeAttack || attacker.hasHit) return;
    if (defender.invulnTimer > 0 || defender.state === 'tumble') return;

    const spec = ATTACK_SPECS[attacker.activeAttack];

    // Damage strictly only on active frames!
    if (attacker.animFrame < spec.activeStart || attacker.animFrame > spec.activeEnd) {
      return;
    }

    // Attack hitbox in world coordinates
    const hbX =
      attacker.facing === 1
        ? attacker.x + spec.offsetX
        : attacker.x - spec.offsetX - spec.width;
    const hbY = attacker.y + spec.offsetY;
    const hbW = spec.width;
    const hbH = spec.height;

    // Defender hurtbox
    const defH =
      defender.state === 'crouch' || defender.state === 'block'
        ? HURT_BOX_CROUCH_HEIGHT
        : HURT_BOX_HEIGHT;
    const defX = defender.x - HURT_BOX_WIDTH * 0.5;
    const defY = defender.y - defH;

    const overlap =
      hbX < defX + HURT_BOX_WIDTH &&
      hbX + hbW > defX &&
      hbY < defY + defH &&
      hbY + hbH > defY;

    if (!overlap) return;

    // Mark hit immediately so this attack only deals damage ONCE!
    attacker.hasHit = true;

    const impactX =
      Math.max(hbX, defX) + Math.min(hbX + hbW, defX + HURT_BOX_WIDTH) - Math.max(hbX, defX);
    const hitX = (Math.max(hbX, defX) + Math.min(hbX + hbW, defX + HURT_BOX_WIDTH)) * 0.5;
    const hitY = (Math.max(hbY, defY) + Math.min(hbY + hbH, defY + defH)) * 0.5;
    void impactX;

    const isBlocked =
      defender.state === 'block' &&
      defender.grounded &&
      defender.facing !== attacker.facing;

    if (isBlocked) {
      const reducedDamage = Math.max(
        1,
        Math.round(spec.damage * (1 - BLOCK_DAMAGE_REDUCTION))
      );
      defender.hp = Math.max(0, defender.hp - reducedDamage);
      defender.vx = attacker.facing * spec.knockbackX * 0.45;
      defender.blockFlashTimer = 0.14;
      this.hitstopTimer = 0.032;
      this.shakeIntensity = Math.max(this.shakeIntensity, 4);

      this.spawnBlockEffect(hitX, hitY, attacker.facing);
      this.spawnFloatingText(hitX, hitY - 26, `BLOK -${reducedDamage}`, '#9ad0ff', 0.92);
      sound.playBlock();

      if (defender.id === 'player') {
        this.stats.playerBlocked += 1;
      }
    } else {
      defender.hp = Math.max(0, defender.hp - spec.damage);
      defender.activeAttack = null;
      defender.hasHit = false;
      defender.hitFlashTimer = 0.11;

      attacker.comboCount += 1;
      attacker.comboTimer = 2.0;

      if (attacker.id === 'player') {
        this.stats.playerHits += 1;
        this.stats.damageDealt += spec.damage;
        this.stats.maxCombo = Math.max(this.stats.maxCombo, attacker.comboCount);
      } else {
        this.stats.botHits += 1;
      }

      const isKoHit = defender.hp <= 0;
      const heavy = spec.damage >= 55 || isKoHit;

      if (isKoHit) {
        defender.state = 'tumble';
        defender.grounded = false;
        defender.vx = attacker.facing * 520;
        defender.vy = -590;
        defender.animFrame = 0;
        defender.animTimer = 0;
        this.hitstopTimer = 0.13;
        this.shakeIntensity = 20;
        this.koSlowMoTimer = 1.0;
      } else {
        defender.state = 'hitstun';
        defender.stateTimer = spec.hitstun;
        defender.animFrame = 1;
        defender.animTimer = 0;
        defender.vx = attacker.facing * spec.knockbackX;
        if (spec.knockbackY < -200 || !defender.grounded) {
          defender.vy = Math.min(defender.vy, spec.knockbackY);
          defender.grounded = false;
        }
        this.hitstopTimer = spec.hitstop;
        this.shakeIntensity = Math.max(this.shakeIntensity, spec.shake);
      }

      this.spawnHitSparks(hitX, hitY, attacker.facing, heavy);
      this.spawnFloatingText(
        hitX,
        hitY - 30,
        `-${spec.damage}`,
        heavy ? '#ffd166' : '#fff5e4',
        heavy ? 1.25 : 1.0
      );
      sound.playHit(heavy);
    }

    this.pushHud();
  }

  private handleKo(): void {
    this.phase = 'ROUND_OVER';
    this.phaseTimer = 2.4;
    sound.playKo();

    if (this.bot.hp <= 0 && this.player.hp <= 0) {
      this.triggerBanner('SERI!', 'DOUBLE K.O.');
      this.playerWins += 1;
      this.botWins += 1;
    } else if (this.bot.hp <= 0) {
      this.playerWins += 1;
      this.triggerBanner('K.O.!', 'PEMAIN MENANG RONDE');
    } else {
      this.botWins += 1;
      this.triggerBanner('K.O.!', 'BOT MENANG RONDE');
    }
    this.pushHud();
  }

  private handleTimeOver(): void {
    this.phase = 'ROUND_OVER';
    this.phaseTimer = 2.2;
    sound.playGong();

    if (this.player.hp > this.bot.hp) {
      this.playerWins += 1;
      this.triggerBanner('WAKTU HABIS', 'PEMAIN MENANG RONDE');
    } else if (this.bot.hp > this.player.hp) {
      this.botWins += 1;
      this.triggerBanner('WAKTU HABIS', 'BOT MENANG RONDE');
    } else {
      this.triggerBanner('WAKTU HABIS', 'SERI');
    }
    this.pushHud();
  }

  // Particle Spawners (Object-Pooled)
  private allocParticle(): Particle | null {
    for (let i = 0; i < this.particles.length; i++) {
      if (!this.particles[i].active) return this.particles[i];
    }
    return null;
  }

  private spawnHitSparks(x: number, y: number, dir: 1 | -1, heavy: boolean): void {
    // Expanding shock ring
    const ring = this.allocParticle();
    if (ring) {
      ring.active = true;
      ring.x = x;
      ring.y = y;
      ring.vx = 0;
      ring.vy = 0;
      ring.life = heavy ? 0.24 : 0.16;
      ring.maxLife = ring.life;
      ring.size = heavy ? 92 : 56;
      ring.color = heavy ? '#ffcb6b' : '#fff3d6';
      ring.kind = 'ring';
      ring.angle = 0;
      ring.spin = 0;
    }

    const count = heavy ? 16 : 9;
    for (let i = 0; i < count; i++) {
      const p = this.allocParticle();
      if (!p) break;
      const spread = (Math.random() - 0.5) * Math.PI * 1.45;
      const speed = (heavy ? 240 : 170) + Math.random() * (heavy ? 480 : 280);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(spread) * speed * dir * (Math.random() < 0.78 ? 1 : -0.5);
      p.vy = Math.sin(spread) * speed - 60;
      p.life = 0.18 + Math.random() * 0.2;
      p.maxLife = p.life;
      p.size = heavy ? 4 + Math.random() * 5 : 3 + Math.random() * 3.5;
      p.color = i % 3 === 0 ? '#fff6e0' : i % 3 === 1 ? '#ffb703' : '#ff5e4d';
      p.kind = i % 2 === 0 ? 'spark' : 'shard';
      p.angle = Math.atan2(p.vy, p.vx);
      p.spin = (Math.random() - 0.5) * 14;
    }
  }

  private spawnBlockEffect(x: number, y: number, dir: 1 | -1): void {
    const ring = this.allocParticle();
    if (ring) {
      ring.active = true;
      ring.x = x;
      ring.y = y;
      ring.vx = 0;
      ring.vy = 0;
      ring.life = 0.18;
      ring.maxLife = 0.18;
      ring.size = 62;
      ring.color = '#8fd3ff';
      ring.kind = 'guard';
      ring.angle = dir === 1 ? Math.PI : 0;
      ring.spin = 0;
    }

    for (let i = 0; i < 6; i++) {
      const p = this.allocParticle();
      if (!p) break;
      const a = (Math.random() - 0.5) * Math.PI * 1.1;
      const spd = 140 + Math.random() * 200;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = -dir * Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd;
      p.life = 0.15 + Math.random() * 0.12;
      p.maxLife = p.life;
      p.size = 3 + Math.random() * 2.5;
      p.color = i % 2 === 0 ? '#d8f1ff' : '#5bb2ff';
      p.kind = 'spark';
      p.angle = Math.atan2(p.vy, p.vx);
      p.spin = 0;
    }
  }

  private spawnDust(x: number, y: number, vx: number, vy: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.allocParticle();
      if (!p) break;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 28;
      p.y = y - Math.random() * 8;
      p.vx = vx + (Math.random() - 0.5) * 140;
      p.vy = vy - Math.random() * 75;
      p.life = 0.25 + Math.random() * 0.22;
      p.maxLife = p.life;
      p.size = 6 + Math.random() * 9;
      p.color = '#f2dec0';
      p.kind = 'dust';
      p.angle = Math.random() * Math.PI * 2;
      p.spin = (Math.random() - 0.5) * 4;
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1
  ): void {
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      if (!ft.active) {
        ft.active = true;
        ft.x = x;
        ft.y = y;
        ft.vy = -88;
        ft.text = text;
        ft.color = color;
        ft.life = 0.65;
        ft.maxLife = 0.65;
        ft.scale = scale;
        return;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark' || p.kind === 'shard') {
        p.vy += 680 * dt;
        p.angle = Math.atan2(p.vy, p.vx);
      } else if (p.kind === 'dust') {
        p.vx *= Math.pow(0.15, dt);
        p.vy *= Math.pow(0.25, dt);
        p.size += 22 * dt;
      }
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.12, dt);
    }
  }

  // Rendering
  private render(): void {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;

    // Full-bleed background fill matching sky top & deck bottom
    const bgGrad = ctx.createLinearGradient(0, 0, 0, ch);
    bgGrad.addColorStop(0, '#2a2234');
    bgGrad.addColorStop(0.55, '#b8684e');
    bgGrad.addColorStop(0.8, '#8d6a4f');
    bgGrad.addColorStop(1, '#261817');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cw, ch);

    // Keep full fighting width (ARENA_LEFT..ARENA_RIGHT) visible while filling landscape crisply
    const scaleX = cw / WORLD_WIDTH;
    const scaleY = ch / WORLD_HEIGHT;
    const scale = Math.min(scaleX * 1.04, Math.max(scaleX, scaleY));
    const offsetX = (cw - WORLD_WIDTH * scale) * 0.5;
    const offsetY = (ch - WORLD_HEIGHT * scale) * 0.62;

    ctx.save();
    ctx.translate(
      offsetX + this.shakeOffsetX * scale,
      offsetY + this.shakeOffsetY * scale
    );
    ctx.scale(scale, scale);

    // 1. Sunset rooftop dojo arena background
    renderArena(ctx, this.worldTime, this.cameraX);

    // 2. Ground shadows directly beneath fighter feet (scaled by jump height!)
    this.renderShadow(ctx, this.player);
    this.renderShadow(ctx, this.bot);

    // 3. Dust behind fighters
    this.renderParticles(ctx, 'dust');

    // 4. Fighters (render attacker on top for crisp overlap readability)
    const playerOnTop = this.player.activeAttack !== null && this.bot.activeAttack === null;
    if (playerOnTop) {
      this.renderFighter(ctx, this.bot);
      this.renderFighter(ctx, this.player);
    } else {
      this.renderFighter(ctx, this.player);
      this.renderFighter(ctx, this.bot);
    }

    // 5. Block shield arc when blocking
    this.renderGuardShield(ctx, this.player);
    this.renderGuardShield(ctx, this.bot);

    // 6. Hit sparks, shards, shock rings on top
    this.renderParticles(ctx, 'fx');

    // 7. Crisp floating damage numbers
    this.renderFloatingTexts(ctx);

    ctx.restore();
  }

  private renderShadow(ctx: CanvasRenderingContext2D, f: Fighter): void {
    const heightAbove = Math.max(0, GROUND_Y - f.y);
    const ratio = Math.max(0.28, 1 - heightAbove / 440);
    const rx = (f.state === 'tumble' ? 42 : 48) * ratio;
    const ry = 10 * ratio;

    ctx.fillStyle = `rgba(38, 22, 24, ${0.42 * ratio})`;
    ctx.beginPath();
    ctx.ellipse(f.x - this.cameraX * 0.25, GROUND_Y + 4, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private resolveSpriteKey(f: Fighter): SpriteKey {
    if (f.state === 'block') return 'crouch';
    return f.state;
  }

  private renderFighter(ctx: CanvasRenderingContext2D, f: Fighter): void {
    if (!this.sprites) return;

    const spriteKey = this.resolveSpriteKey(f);
    const sheet =
      f.hitFlashTimer > 0.03
        ? this.sprites.flash[spriteKey]
        : f.id === 'player'
          ? this.sprites.player[spriteKey]
          : this.sprites.bot[spriteKey];

    if (!sheet) return;

    const frameIdx = Math.max(0, Math.min(FRAMES_PER_SHEET - 1, f.animFrame));
    const sx = frameIdx * FRAME_SIZE;
    const drawPivotY = spriteKey === 'tumble' ? TUMBLE_PIVOT_Y : PIVOT_Y;
    const drawX = f.x - this.cameraX * 0.25;
    const drawY = spriteKey === 'tumble' ? f.y - 68 : f.y;

    // Subtle squash & stretch on landing
    const squash = f.landSquash;
    const scaleX = f.facing * SPRITE_SCALE * (1 + squash * 0.14);
    const scaleY = SPRITE_SCALE * (1 - squash * 0.12);

    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.scale(scaleX, scaleY);

    // Nearest-neighbor pixel crispness!
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      sheet,
      sx,
      0,
      FRAME_SIZE,
      FRAME_SIZE,
      -PIVOT_X,
      -drawPivotY,
      FRAME_SIZE,
      FRAME_SIZE
    );
    ctx.restore();

    // Small crisp fighter marker arrow above head during fighting (for quick clarity)
    if (this.phase === 'FIGHTING' || this.phase === 'ROUND_INTRO') {
      const markerY = drawY - (f.state === 'crouch' || f.state === 'block' ? 128 : 162);
      ctx.fillStyle = f.id === 'player' ? '#6db4ff' : '#ff6b6b';
      ctx.beginPath();
      ctx.moveTo(drawX, markerY + 9);
      ctx.lineTo(drawX - 6, markerY);
      ctx.lineTo(drawX + 6, markerY);
      ctx.closePath();
      ctx.fill();
    }
  }

  private renderGuardShield(ctx: CanvasRenderingContext2D, f: Fighter): void {
    if (f.state !== 'block' && f.blockFlashTimer <= 0) return;

    const drawX = f.x - this.cameraX * 0.25 + f.facing * 32;
    const drawY = f.y - 74;
    const flashBoost = f.blockFlashTimer > 0 ? 0.55 : 0;

    ctx.save();
    ctx.strokeStyle =
      f.id === 'player'
        ? `rgba(126, 198, 255, ${0.58 + flashBoost * 0.7})`
        : `rgba(255, 148, 138, ${0.58 + flashBoost * 0.7})`;
    ctx.lineWidth = f.blockFlashTimer > 0 ? 8 : 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (f.facing === 1) {
      ctx.arc(drawX - 18, drawY, 44, -Math.PI * 0.42, Math.PI * 0.42);
    } else {
      ctx.arc(drawX + 18, drawY, 44, Math.PI * 0.58, Math.PI * 1.42);
    }
    ctx.stroke();
    ctx.restore();
  }

  private renderParticles(ctx: CanvasRenderingContext2D, layer: 'dust' | 'fx'): void {
    const camOff = this.cameraX * 0.25;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      if (layer === 'dust' && p.kind !== 'dust') continue;
      if (layer === 'fx' && p.kind === 'dust') continue;

      const t = 1 - p.life / p.maxLife;
      const alpha = Math.max(0, 1 - t);

      ctx.save();
      ctx.globalAlpha = layer === 'dust' ? alpha * 0.48 : alpha;

      if (p.kind === 'dust') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x - camOff, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ring') {
        const radius = p.size * (0.25 + t * 0.85);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, 9 * (1 - t));
        ctx.beginPath();
        ctx.arc(p.x - camOff, p.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'guard') {
        const radius = p.size * (0.4 + t * 0.7);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2, 8 * (1 - t));
        ctx.beginPath();
        ctx.arc(p.x - camOff, p.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'spark') {
        ctx.translate(p.x - camOff, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        const len = p.size * (3.2 - t * 1.4);
        ctx.fillRect(-len * 0.5, -p.size * 0.32, len, p.size * 0.64);
      } else if (p.kind === 'shard') {
        ctx.translate(p.x - camOff, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(p.size, 0);
        ctx.lineTo(-p.size * 0.7, -p.size * 0.55);
        ctx.lineTo(-p.size * 0.7, p.size * 0.55);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    const camOff = this.cameraX * 0.25;
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      if (!ft.active) continue;
      const t = 1 - ft.life / ft.maxLife;
      const alpha = t < 0.7 ? 1 : (1 - t) / 0.3;
      const pop = t < 0.14 ? 1.25 - t * 1.7 : 1;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(ft.x - camOff, ft.y);
      ctx.scale(ft.scale * pop, ft.scale * pop);
      ctx.font = '800 32px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(20, 12, 16, 0.9)';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
  }

  private pushHud(): void {
    this.onHudUpdate({
      phase: this.phase,
      previousPhase: this.previousPhase,
      difficulty: this.difficulty,
      playerHp: Math.round(this.player.hp),
      playerDisplayHp: Math.round(this.player.displayHp),
      botHp: Math.round(this.bot.hp),
      botDisplayHp: Math.round(this.bot.displayHp),
      maxHp: MAX_HP,
      timer: Math.ceil(this.roundTimer),
      roundNumber: this.roundNumber,
      playerWins: this.playerWins,
      botWins: this.botWins,
      winsNeeded: WINS_NEEDED,
      bannerText: this.bannerText,
      bannerSub: this.bannerSub,
      bannerId: this.bannerId,
      winner: this.winner,
      playerCombo: this.player.comboCount,
      botCombo: this.bot.comboCount,
      muted: sound.muted,
      spritesLoaded: this.spritesLoaded,
      loadProgress: this.loadProgress,
      stats: { ...this.stats },
    });
  }
}
