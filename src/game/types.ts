export type GamePhase =
  | 'MENU'
  | 'ROUND_INTRO'
  | 'FIGHTING'
  | 'ROUND_OVER'
  | 'MATCH_OVER'
  | 'PAUSED';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type SpriteKey =
  | 'idle'
  | 'walk'
  | 'run'
  | 'dash'
  | 'skid'
  | 'jumpsquat'
  | 'jump'
  | 'fall_land'
  | 'crouch'
  | 'jab_combo'
  | 'ftilt'
  | 'uair'
  | 'dashatk'
  | 'hitstun'
  | 'tumble';

export type FighterState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jumpsquat'
  | 'jump'
  | 'fall_land'
  | 'crouch'
  | 'block'
  | 'jab_combo'
  | 'ftilt'
  | 'uair'
  | 'dashatk'
  | 'hitstun'
  | 'tumble';

export type AttackMove = 'jab_combo' | 'ftilt' | 'uair' | 'dashatk';

export interface AttackSpec {
  sprite: AttackMove;
  damage: number;
  knockbackX: number;
  knockbackY: number;
  hitstun: number;
  hitstop: number;
  shake: number;
  /** Duration of each animation frame in seconds */
  frameDuration: number;
  /** Active hit frame indices (inclusive range) */
  activeStart: number;
  activeEnd: number;
  /** Hitbox relative to fighter foot pivot (facing right) */
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  /** Optional forward lunge velocity during active startup */
  lungeVx: number;
  /** Is this an aerial attack? */
  aerial: boolean;
  /** Label for subtle popup feedback */
  label: string;
}

export interface Fighter {
  id: 'player' | 'bot';
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  hp: number;
  displayHp: number;
  maxHp: number;
  state: FighterState;
  stateTimer: number;
  animFrame: number;
  animTimer: number;
  activeAttack: AttackMove | null;
  hasHit: boolean;
  hitFlashTimer: number;
  blockFlashTimer: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  attackBuffer: AttackMove | 'punch' | 'kick' | null;
  attackBufferTimer: number;
  invulnTimer: number;
  comboCount: number;
  comboTimer: number;
  landSquash: number;
  tumbleAngle: number;
  dashMomentumTimer: number;
}

export interface InputState {
  moveX: number; // -1..1
  moveY: number; // -1..1 (positive = down, negative = up)
  block: boolean;
  jumpPressed: boolean;
  punchPressed: boolean;
  kickPressed: boolean;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'spark' | 'dust' | 'ring' | 'ember' | 'shard' | 'guard';
  angle: number;
  spin: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface MatchStats {
  playerHits: number;
  botHits: number;
  playerBlocked: number;
  damageDealt: number;
  maxCombo: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  previousPhase: GamePhase;
  difficulty: Difficulty;
  playerHp: number;
  playerDisplayHp: number;
  botHp: number;
  botDisplayHp: number;
  maxHp: number;
  timer: number;
  roundNumber: number;
  playerWins: number;
  botWins: number;
  winsNeeded: number;
  bannerText: string;
  bannerSub: string;
  bannerId: number;
  winner: 'player' | 'bot' | 'draw' | null;
  playerCombo: number;
  botCombo: number;
  muted: boolean;
  spritesLoaded: boolean;
  loadProgress: number;
  stats: MatchStats;
}

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 568;
export const ARENA_LEFT = 110;
export const ARENA_RIGHT = 1170;

export const FRAME_SIZE = 96;
export const FRAMES_PER_SHEET = 8;
export const PIVOT_X = 48;
export const PIVOT_Y = 84;
export const TUMBLE_PIVOT_Y = 48;
export const SPRITE_SCALE = 3.15;

export const MAX_HP = 1000;
export const BLOCK_DAMAGE_REDUCTION = 0.7; // Blok mengurangi 70% damage
export const ROUND_TIME = 90;
export const WINS_NEEDED = 2;

export const GRAVITY = 2150;
export const JUMP_VELOCITY = -820;
export const WALK_SPEED = 245;
export const RUN_SPEED = 420;
export const PUSH_BOX_HALF = 32;
export const HURT_BOX_WIDTH = 66;
export const HURT_BOX_HEIGHT = 138;
export const HURT_BOX_CROUCH_HEIGHT = 96;

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Mudah',
  normal: 'Sedang',
  hard: 'Sulit',
};

export const ATTACK_SPECS: Record<AttackMove, AttackSpec> = {
  jab_combo: {
    sprite: 'jab_combo',
    damage: 40,
    knockbackX: 250,
    knockbackY: -90,
    hitstun: 0.28,
    hitstop: 0.042,
    shake: 7,
    frameDuration: 0.048,
    activeStart: 1,
    activeEnd: 5,
    offsetX: 22,
    offsetY: -102,
    width: 84,
    height: 44,
    lungeVx: 90,
    aerial: false,
    label: 'PUKUL',
  },
  ftilt: {
    sprite: 'ftilt',
    damage: 70,
    knockbackX: 460,
    knockbackY: -220,
    hitstun: 0.38,
    hitstop: 0.07,
    shake: 13,
    frameDuration: 0.058,
    activeStart: 2,
    activeEnd: 4,
    offsetX: 18,
    offsetY: -106,
    width: 102,
    height: 52,
    lungeVx: 130,
    aerial: false,
    label: 'TENDANG',
  },
  uair: {
    sprite: 'uair',
    damage: 55,
    knockbackX: 290,
    knockbackY: -410,
    hitstun: 0.34,
    hitstop: 0.058,
    shake: 11,
    frameDuration: 0.055,
    activeStart: 2,
    activeEnd: 4,
    offsetX: -12,
    offsetY: -158,
    width: 106,
    height: 82,
    lungeVx: 75,
    aerial: true,
    label: 'SERANG ATAS',
  },
  dashatk: {
    sprite: 'dashatk',
    damage: 60,
    knockbackX: 490,
    knockbackY: -260,
    hitstun: 0.4,
    hitstop: 0.068,
    shake: 14,
    frameDuration: 0.056,
    activeStart: 2,
    activeEnd: 4,
    offsetX: 18,
    offsetY: -102,
    width: 108,
    height: 56,
    lungeVx: 480,
    aerial: false,
    label: 'SERANG LARI',
  },
};
