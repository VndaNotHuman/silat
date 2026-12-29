import type { Difficulty, Fighter, InputState } from './types';

interface AiConfig {
  thinkMin: number;
  thinkMax: number;
  aggression: number;
  blockChance: number;
  jumpChance: number;
  kickRatio: number;
  dashAttackChance: number;
  spacingIdeal: number;
  antiAirChance: number;
}

const AI_PROFILES: Record<Difficulty, AiConfig> = {
  easy: {
    thinkMin: 0.36,
    thinkMax: 0.62,
    aggression: 0.38,
    blockChance: 0.14,
    jumpChance: 0.12,
    kickRatio: 0.25,
    dashAttackChance: 0.08,
    spacingIdeal: 120,
    antiAirChance: 0.08,
  },
  normal: {
    thinkMin: 0.2,
    thinkMax: 0.36,
    aggression: 0.62,
    blockChance: 0.38,
    jumpChance: 0.22,
    kickRatio: 0.44,
    dashAttackChance: 0.26,
    spacingIdeal: 108,
    antiAirChance: 0.28,
  },
  hard: {
    thinkMin: 0.09,
    thinkMax: 0.18,
    aggression: 0.84,
    blockChance: 0.64,
    jumpChance: 0.32,
    kickRatio: 0.56,
    dashAttackChance: 0.44,
    spacingIdeal: 100,
    antiAirChance: 0.52,
  },
};

type AiIntent = 'approach' | 'retreat' | 'strafe_hold' | 'block' | 'crouch';

export class BotBrain {
  private decisionTimer = 0.25;
  private intent: AiIntent = 'approach';
  private moveDir = -1;
  private blockHoldTimer = 0;

  public reset(): void {
    this.decisionTimer = 0.35;
    this.intent = 'approach';
    this.moveDir = -1;
    this.blockHoldTimer = 0;
  }

  public update(
    dt: number,
    bot: Fighter,
    player: Fighter,
    difficulty: Difficulty
  ): InputState {
    const cfg = AI_PROFILES[difficulty];
    const input: InputState = {
      moveX: 0,
      moveY: 0,
      block: false,
      jumpPressed: false,
      punchPressed: false,
      kickPressed: false,
    };

    if (bot.state === 'tumble' || player.state === 'tumble') {
      return input;
    }

    const dx = player.x - bot.x;
    const absDx = Math.abs(dx);
    const dirToPlayer = dx >= 0 ? 1 : -1;

    // Immediate block reaction if player is swinging close
    const playerAttacking =
      player.activeAttack !== null &&
      absDx < 175 &&
      player.facing !== dirToPlayer;

    if (this.blockHoldTimer > 0) {
      this.blockHoldTimer -= dt;
      input.block = true;
      return input;
    }

    this.decisionTimer -= dt;

    if (this.decisionTimer <= 0) {
      this.decisionTimer =
        cfg.thinkMin + Math.random() * (cfg.thinkMax - cfg.thinkMin);

      // Defensive reaction to incoming attack
      if (playerAttacking && bot.grounded && Math.random() < cfg.blockChance) {
        this.intent = 'block';
        this.blockHoldTimer = 0.26 + Math.random() * 0.22;
        input.block = true;
        return input;
      }

      // Anti-air reaction if player jumps overhead
      if (!player.grounded && absDx < 150 && bot.grounded && Math.random() < cfg.antiAirChance) {
        input.jumpPressed = true;
        input.punchPressed = true;
        this.intent = 'approach';
        this.moveDir = dirToPlayer;
        return input;
      }

      // Close range decisions
      if (absDx <= 132) {
        const roll = Math.random();
        if (roll < cfg.aggression) {
          if (Math.random() < cfg.kickRatio) {
            input.kickPressed = true;
          } else {
            input.punchPressed = true;
          }
          this.intent = 'strafe_hold';
        } else if (roll < cfg.aggression + cfg.blockChance * 0.45) {
          this.intent = 'block';
          this.blockHoldTimer = 0.28;
        } else if (roll < cfg.aggression + cfg.blockChance * 0.45 + 0.14) {
          this.intent = 'retreat';
          this.moveDir = -dirToPlayer;
        } else {
          this.intent = 'crouch';
        }
      }
      // Mid-range decisions (dash attack, jump-in, or approach)
      else if (absDx <= 285) {
        const roll = Math.random();
        if (roll < cfg.dashAttackChance && bot.grounded) {
          this.intent = 'approach';
          this.moveDir = dirToPlayer;
          input.moveX = dirToPlayer;
          input.kickPressed = true;
        } else if (roll < cfg.dashAttackChance + cfg.jumpChance && bot.grounded) {
          this.intent = 'approach';
          this.moveDir = dirToPlayer;
          input.jumpPressed = true;
        } else if (roll < cfg.aggression + 0.18) {
          this.intent = 'approach';
          this.moveDir = dirToPlayer;
        } else if (absDx < cfg.spacingIdeal + 35) {
          this.intent = 'retreat';
          this.moveDir = -dirToPlayer;
        } else {
          this.intent = 'strafe_hold';
        }
      }
      // Far range: close distance
      else {
        this.intent = 'approach';
        this.moveDir = dirToPlayer;
        if (Math.random() < cfg.jumpChance * 0.5 && bot.grounded) {
          input.jumpPressed = true;
        }
      }
    }

    // Aerial follow-up attack when descending near opponent
    if (!bot.grounded && absDx < 130 && bot.vy > -180 && bot.vy < 320 && !bot.activeAttack) {
      if (Math.random() < cfg.aggression * dt * 5.2) {
        input.punchPressed = true;
      }
    }

    // Apply ongoing intent
    switch (this.intent) {
      case 'approach':
        input.moveX = dirToPlayer * (absDx > 165 ? 1 : 0.72);
        break;
      case 'retreat':
        input.moveX = -dirToPlayer * 0.82;
        break;
      case 'block':
        input.block = true;
        break;
      case 'crouch':
        input.moveY = 1;
        break;
      case 'strafe_hold':
        input.moveX = 0;
        break;
    }

    // Use saved direction while retreating slightly
    if (this.intent === 'retreat') {
      input.moveX = this.moveDir * 0.8;
    }

    return input;
  }
}
