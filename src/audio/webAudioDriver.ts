import { AudioHAL, SoundId } from '../game/cthulhuEngine';

interface VoiceSpec {
  text: string;
  pitch?: number;
  rate?: number;
  volume?: number;
}

const VOICE_SCRIPTS: Partial<Record<SoundId, VoiceSpec>> = {
  // 1. Low-Sanity Whispers (0019–0023, 0037–0040)
  [SoundId.WHISPER_STARS]: { text: 'The stars align.', pitch: 0.12, rate: 0.62 },
  [SoundId.WHISPER_FRAGILE]: { text: 'Your mind tastes fragile.', pitch: 0.14, rate: 0.62 },
  [SoundId.WHISPER_WATCHING]: { text: 'I see you through the glass.', pitch: 0.12, rate: 0.6 },
  [SoundId.WHISPER_OBEY]: { text: 'Kneel before the deep one.', pitch: 0.08, rate: 0.58 },
  [SoundId.WHISPER_SLEEP]: { text: 'Phnglui mglwnafh Rlyeh.', pitch: 0.1, rate: 0.56 },
  [SoundId.WHISPER_HUNGRY_DARK]: { text: 'The darkness grows hungry.', pitch: 0.1, rate: 0.6 },
  [SoundId.WHISPER_FEED_GOD]: { text: 'Feed the sleeping god.', pitch: 0.12, rate: 0.64 },
  [SoundId.WHISPER_CRACKING]: { text: 'Can you hear your sanity cracking?', pitch: 0.18, rate: 0.66 },
  [SoundId.WHISPER_DONT_BLINK]: { text: 'Do not look away. Do not blink.', pitch: 0.1, rate: 0.58 },

  // 2. Abyssal Egg & Hatching (0041–0044)
  [SoundId.VOICE_EGG_STIR]: { text: 'Something stirs beneath the shell.', pitch: 0.18, rate: 0.66 },
  [SoundId.VOICE_EGG_CRACK]: { text: 'The ancient shell splits.', pitch: 0.15, rate: 0.68 },
  [SoundId.VOICE_HATCH_BABY]: { text: 'A tiny horror opens its eyes. Tend it well.', pitch: 0.28, rate: 0.74 },
  [SoundId.VOICE_NEW_GEN_EGG]: { text: 'A new cycle begins. Another egg rests upon the altar.', pitch: 0.14, rate: 0.64 },

  // 3. Life-Stage Evolutions & Branching Forms (0045–0052)
  [SoundId.VOICE_EVOLVE_CHILD]: { text: 'Your spawn grows bold. The Deep Cultling awakens.', pitch: 0.24, rate: 0.72 },
  [SoundId.VOICE_EVOLVE_TEEN]: { text: 'Wings unfurl in the dark. The Star-Spawn rises.', pitch: 0.2, rate: 0.7 },
  [SoundId.VOICE_ADULT_DREAMER]: { text: 'Through devotion, the Astral Dreamer opens the cosmos to you.', pitch: 0.22, rate: 0.64 },
  [SoundId.VOICE_ADULT_GREAT_ONE]: { text: 'Behold the Great Old One, sovereign of sunken Rlyeh.', pitch: 0.08, rate: 0.6 },
  [SoundId.VOICE_ADULT_SHOGGOTH]: { text: 'Neglect breeds chaos. The Shoggoth-Lord hungers without end.', pitch: 0.08, rate: 0.68 },
  [SoundId.VOICE_ELDER_SECRET]: { text: 'Impossible devotion. The Cosmic Elder transcends the stars.', pitch: 0.1, rate: 0.58 },
  [SoundId.VOICE_ASCENSION_DEPART]: { text: 'The sunken city calls me home. Guard what I leave behind.', pitch: 0.14, rate: 0.6 },
  [SoundId.VOICE_EVOLVE_OFFLINE]: { text: 'While you walked the waking world, I grew.', pitch: 0.14, rate: 0.64 },

  // 4. Daily Care — Sacrifice Meals & Snacks (0053–0058)
  [SoundId.VOICE_FEED_HEART_1]: { text: 'A fresh mortal heart. Still warm.', pitch: 0.14, rate: 0.66 },
  [SoundId.VOICE_FEED_HEART_2]: { text: 'Beating crimson devotion. Delicious.', pitch: 0.12, rate: 0.66 },
  [SoundId.VOICE_FEED_RELIC]: { text: 'A sweet spark of trapped memory.', pitch: 0.22, rate: 0.68 },
  [SoundId.VOICE_ALREADY_FULL]: { text: 'My hunger is sated. Save the heart for later.', pitch: 0.15, rate: 0.68 },
  [SoundId.VOICE_SNACK_OVERLOAD]: { text: 'Too many cursed trinkets. My essence sours.', pitch: 0.12, rate: 0.62 },
  [SoundId.VOICE_HUNGRY_CALL]: { text: 'The altar is bare. Bring me a heart.', pitch: 0.12, rate: 0.68 },

  // 5. Daily Care — Cleanse, Ectoplasm & IMU Shake (0059–0063)
  [SoundId.VOICE_WASTE_DROP]: { text: 'Abyssal filth stains the stone.', pitch: 0.14, rate: 0.66 },
  [SoundId.VOICE_CLEANSE_DONE]: { text: 'The altar gleams dark and pure once more.', pitch: 0.18, rate: 0.68 },
  [SoundId.VOICE_CLEANSE_ALREADY]: { text: 'No corruption lingers here.', pitch: 0.16, rate: 0.7 },
  [SoundId.VOICE_SHAKE_CLEAN]: { text: 'Enough shaking. The slime is gone!', pitch: 0.22, rate: 0.78 },
  [SoundId.VOICE_SHAKE_UNHEX]: { text: 'Clever mortal. You broke my curse.', pitch: 0.16, rate: 0.68 },

  // 6. Daily Care — Arcane Salve & Eldritch Blight (0064–0066)
  [SoundId.VOICE_BLIGHT_ONSET]: { text: 'Void spores fester within me. Bring the salve.', pitch: 0.12, rate: 0.6 },
  [SoundId.VOICE_SALVE_PARTIAL]: { text: 'The rot retreats, yet one dose more is needed.', pitch: 0.15, rate: 0.66 },
  [SoundId.VOICE_SALVE_CURED]: { text: 'My abyssal form is whole again.', pitch: 0.16, rate: 0.66 },

  // 7. Nighttime Slumber & Real-Time Wall Clock (0067–0071)
  [SoundId.VOICE_NIGHT_SLEEPY]: { text: 'Night falls. Extinguish the altar torches.', pitch: 0.14, rate: 0.58 },
  [SoundId.VOICE_TORCHES_LEFT_ON]: { text: 'The flames burn my eyes. Snuff the torches.', pitch: 0.12, rate: 0.64 },
  [SoundId.VOICE_SLUMBER_START]: { text: 'In Rlyeh, I wait dreaming. Goodnight, keeper.', pitch: 0.16, rate: 0.56 },
  [SoundId.VOICE_DAWN_WAKE]: { text: 'Dawn breaks above the waves. Rise and tend the altar.', pitch: 0.18, rate: 0.68 },
  [SoundId.VOICE_WELCOME_BACK]: { text: 'You return to the glass at last. I kept watch.', pitch: 0.14, rate: 0.64 },

  // 8. Chant Play Mini-Game (0072–0074, 0087)
  [SoundId.VOICE_CHANT_START]: { text: 'Echo my runes, mortal.', pitch: 0.16, rate: 0.68 },
  [SoundId.VOICE_CHANT_WIN]: { text: 'Our minds resonate in harmony.', pitch: 0.2, rate: 0.64 },
  [SoundId.VOICE_CHANT_FAIL]: { text: 'Discord! Your tongue falters. Silence for five minutes.', pitch: 0.1, rate: 0.72 },
  [SoundId.VOICE_CHANT_LOCKED]: { text: 'The runes reject you. Wait in silence.', pitch: 0.1, rate: 0.66 },

  // 9. Hexes, Jumpscare, Defend Your Mind & Insanity (0075–0083)
  [SoundId.VOICE_HEX_INVERT]: { text: 'Let light turn to ash.', pitch: 0.1, rate: 0.64 },
  [SoundId.VOICE_HEX_SWAP]: { text: 'Left is right. Order dissolves.', pitch: 0.22, rate: 0.7 },
  [SoundId.VOICE_HEX_CORRUPT]: { text: 'Your letters bend to my will.', pitch: 0.14, rate: 0.66 },
  [SoundId.VOICE_EYE_DEFEND]: { text: 'Your mind is slipping. Defend your mind!', pitch: 0.08, rate: 0.72, volume: 0.85 },
  [SoundId.VOICE_DOOM_KILL]: { text: 'Strike them down! Hold on!', pitch: 0.14, rate: 0.82, volume: 0.75 },
  [SoundId.VOICE_DOOM_SURVIVE_HIGH]: { text: 'Willpower unbroken. You tore yourself from the abyss.', pitch: 0.14, rate: 0.66 },
  [SoundId.VOICE_DOOM_SURVIVE_LOW]: { text: 'Barely intact. Tend the altar before you fall again.', pitch: 0.12, rate: 0.66 },
  [SoundId.VOICE_JUMPSCARE_TAUNT]: { text: 'Did I startle you?', pitch: 0.18, rate: 0.64 },
  [SoundId.VOICE_GAME_OVER_INSANE]: { text: 'Your mind is mine. Summoning the next keeper.', pitch: 0.08, rate: 0.58, volume: 0.85 },
  [SoundId.VOICE_DOOM_BOSS]: { text: 'The Abyssal Overmind awakens. Break its gaze!', pitch: 0.08, rate: 0.64, volume: 0.86 },
};

export class WebAudioDriver implements AudioHAL {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopAll();
    }
  }

  public stopAll(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech synthesis cancellation errors
      }
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.6;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      this.unlock();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playSound(soundId: SoundId): void {
    if (this.muted) return;

    const voiceSpec = VOICE_SCRIPTS[soundId];
    if (voiceSpec) {
      this.playVoiceLine(voiceSpec);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    switch (soundId) {
      case SoundId.BTN_CLICK:
        this.tone(ctx, 'square', 1480, 1200, 0.032, 0.08, now);
        break;

      case SoundId.MENU_SELECT:
        this.tone(ctx, 'square', 660, 660, 0.045, 0.09, now);
        this.tone(ctx, 'square', 990, 990, 0.06, 0.09, now + 0.05);
        break;

      case SoundId.MENU_BACK:
        this.tone(ctx, 'square', 620, 420, 0.07, 0.08, now);
        break;

      case SoundId.RITUAL_STEP:
        this.tone(ctx, 'triangle', 190, 310, 0.06, 0.14, now);
        break;

      case SoundId.RITUAL_SUCCESS:
        this.tone(ctx, 'triangle', 293.66, 293.66, 0.1, 0.14, now);
        this.tone(ctx, 'triangle', 369.99, 369.99, 0.1, 0.14, now + 0.1);
        this.tone(ctx, 'triangle', 440, 440, 0.22, 0.16, now + 0.2);
        break;

      case SoundId.RITUAL_FAIL:
      case SoundId.ANGRY_ROAR:
        this.playDemonicRoar(ctx, now, 0.55, 0.24);
        break;

      case SoundId.CLEANSE_HIT:
        this.noiseBurst(ctx, 0.08, 0.14, 1800, 'highpass', now);
        this.tone(ctx, 'sawtooth', 780, 260, 0.07, 0.1, now);
        break;

      case SoundId.CLEANSE_DONE:
        this.tone(ctx, 'sine', 523.25, 523.25, 0.09, 0.13, now);
        this.tone(ctx, 'sine', 659.25, 659.25, 0.09, 0.13, now + 0.09);
        this.tone(ctx, 'sine', 1046.5, 1046.5, 0.22, 0.14, now + 0.18);
        break;

      case SoundId.TOME_LOCKED:
        this.tone(ctx, 'sawtooth', 140, 95, 0.09, 0.13, now);
        this.tone(ctx, 'sawtooth', 120, 80, 0.11, 0.13, now + 0.1);
        break;

      case SoundId.TOME_UNLOCK:
        this.tone(ctx, 'sawtooth', 110, 110, 0.25, 0.14, now);
        this.tone(ctx, 'sawtooth', 164.81, 164.81, 0.25, 0.12, now + 0.14);
        this.tone(ctx, 'sawtooth', 220, 220, 0.38, 0.15, now + 0.28);
        break;

      case SoundId.DOOM_SHOOT:
        this.noiseBurst(ctx, 0.22, 0.28, 900, 'lowpass', now);
        this.tone(ctx, 'sawtooth', 160, 38, 0.18, 0.25, now);
        break;

      case SoundId.DOOM_HIT:
        this.tone(ctx, 'sawtooth', 520, 140, 0.14, 0.16, now);
        this.noiseBurst(ctx, 0.1, 0.14, 1400, 'bandpass', now);
        break;

      case SoundId.DOOM_DOOR:
        this.noiseBurst(ctx, 0.28, 0.15, 320, 'lowpass', now);
        this.tone(ctx, 'triangle', 92, 68, 0.26, 0.15, now);
        break;

      case SoundId.HEX_GLITCH:
        for (let i = 0; i < 4; i++) {
          const f = 180 + ((i * 317) % 900);
          this.tone(ctx, 'square', f, f * 0.6, 0.045, 0.1, now + i * 0.05);
        }
        break;

      case SoundId.HEARTBEAT:
        // Classic slow sub-bass lub-dub heartbeat thump
        this.tone(ctx, 'sine', 68, 34, 0.18, 0.38, now);
        this.tone(ctx, 'sine', 58, 28, 0.22, 0.32, now + 0.22);
        break;

      case SoundId.JUMPSCARE_SHRIEK:
        this.playJumpscareShriek(ctx, now);
        break;

      case SoundId.GAME_OVER:
        this.tone(ctx, 'sawtooth', 240, 48, 0.9, 0.22, now);
        this.tone(ctx, 'square', 231, 41, 0.95, 0.15, now + 0.05);
        this.noiseBurst(ctx, 0.6, 0.18, 600, 'bandpass', now);
        break;

      case SoundId.CHANT_TONE_A:
        this.tone(ctx, 'triangle', 220, 220, 0.24, 0.16, now);
        this.tone(ctx, 'sine', 440, 440, 0.22, 0.06, now);
        break;

      case SoundId.CHANT_TONE_B:
        this.tone(ctx, 'triangle', 277.18, 277.18, 0.24, 0.16, now);
        this.tone(ctx, 'sine', 554.37, 554.37, 0.22, 0.06, now);
        break;

      case SoundId.CHANT_TONE_C:
        this.tone(ctx, 'triangle', 329.63, 329.63, 0.24, 0.16, now);
        this.tone(ctx, 'sine', 659.25, 659.25, 0.22, 0.06, now);
        break;

      case SoundId.CHANT_TONE_D:
        this.tone(ctx, 'triangle', 415.3, 415.3, 0.24, 0.16, now);
        this.tone(ctx, 'sine', 830.61, 830.61, 0.22, 0.06, now);
        break;

      case SoundId.CHANT_TONE_E:
        this.tone(ctx, 'triangle', 493.88, 493.88, 0.24, 0.16, now);
        this.tone(ctx, 'sine', 987.77, 987.77, 0.22, 0.06, now);
        break;

      case SoundId.CHANT_TONE_F:
        this.tone(ctx, 'triangle', 587.33, 587.33, 0.24, 0.16, now);
        this.tone(ctx, 'sine', 1174.66, 1174.66, 0.22, 0.06, now);
        break;

      case SoundId.IMU_SHAKE:
        this.noiseBurst(ctx, 0.22, 0.22, 1100, 'bandpass', now);
        this.tone(ctx, 'triangle', 320, 120, 0.16, 0.18, now);
        this.tone(ctx, 'sine', 520, 780, 0.14, 0.12, now + 0.08);
        break;

      case SoundId.DOOM_FIREBALL:
        this.noiseBurst(ctx, 0.18, 0.16, 1500, 'bandpass', now);
        this.tone(ctx, 'sawtooth', 460, 140, 0.18, 0.14, now);
        break;

      case SoundId.DOOM_HURT:
        this.tone(ctx, 'sawtooth', 165, 62, 0.24, 0.26, now);
        this.noiseBurst(ctx, 0.18, 0.22, 520, 'lowpass', now);
        break;

      case SoundId.TOUCH_TAP:
        this.tone(ctx, 'sine', 960, 720, 0.035, 0.08, now);
        break;

      case SoundId.EGG_HATCH:
        this.noiseBurst(ctx, 0.07, 0.16, 2200, 'highpass', now);
        this.tone(ctx, 'triangle', 523.25, 523.25, 0.09, 0.14, now + 0.06);
        this.tone(ctx, 'triangle', 659.25, 659.25, 0.09, 0.14, now + 0.15);
        this.tone(ctx, 'triangle', 783.99, 1046.5, 0.22, 0.16, now + 0.24);
        break;

      case SoundId.EVOLVE:
        this.tone(ctx, 'triangle', 261.63, 261.63, 0.11, 0.14, now);
        this.tone(ctx, 'triangle', 329.63, 329.63, 0.11, 0.14, now + 0.1);
        this.tone(ctx, 'triangle', 392.0, 392.0, 0.11, 0.15, now + 0.2);
        this.tone(ctx, 'triangle', 523.25, 523.25, 0.14, 0.16, now + 0.3);
        this.tone(ctx, 'sine', 783.99, 1046.5, 0.38, 0.15, now + 0.42);
        this.tone(ctx, 'sine', 130.81, 196.0, 0.5, 0.12, now + 0.2);
        break;

      case SoundId.MEDICINE_CURE:
        this.tone(ctx, 'sine', 587.33, 880, 0.14, 0.13, now);
        this.tone(ctx, 'sine', 783.99, 1174.66, 0.2, 0.14, now + 0.12);
        break;

      case SoundId.TORCH_TOGGLE:
        this.noiseBurst(ctx, 0.16, 0.12, 750, 'bandpass', now);
        this.tone(ctx, 'triangle', 340, 180, 0.09, 0.1, now);
        break;

      case SoundId.ASCENSION:
        this.tone(ctx, 'sine', 220, 440, 0.8, 0.14, now);
        this.tone(ctx, 'triangle', 329.63, 659.25, 0.85, 0.12, now + 0.12);
        this.tone(ctx, 'sine', 440, 880, 1.0, 0.14, now + 0.28);
        this.tone(ctx, 'sine', 659.25, 1318.5, 1.1, 0.1, now + 0.45);
        break;

      case SoundId.EYE_TAKEOVER:
        this.tone(ctx, 'sawtooth', 88, 36, 1.2, 0.3, now);
        this.tone(ctx, 'sawtooth', 233, 466, 0.65, 0.18, now + 0.08);
        this.tone(ctx, 'square', 247, 124, 0.9, 0.14, now + 0.15);
        this.noiseBurst(ctx, 0.9, 0.22, 920, 'bandpass', now);
        break;

      case SoundId.DOOM_PLASMA:
        this.tone(ctx, 'sawtooth', 1240, 290, 0.13, 0.18, now);
        this.tone(ctx, 'sine', 1880, 620, 0.1, 0.12, now);
        this.noiseBurst(ctx, 0.07, 0.1, 2400, 'highpass', now);
        break;

      case SoundId.DOOM_PICKUP:
        this.tone(ctx, 'triangle', 523.25, 523.25, 0.07, 0.14, now);
        this.tone(ctx, 'triangle', 659.25, 659.25, 0.07, 0.14, now + 0.06);
        this.tone(ctx, 'sine', 1046.5, 1318.5, 0.16, 0.16, now + 0.12);
        break;

      case SoundId.DOOM_SWAP:
        this.tone(ctx, 'square', 380, 740, 0.055, 0.1, now);
        this.tone(ctx, 'triangle', 620, 880, 0.06, 0.09, now + 0.045);
        break;

      case SoundId.DOOM_BOSS_ROAR:
        this.playDemonicRoar(ctx, now, 0.95, 0.34);
        this.tone(ctx, 'sawtooth', 76, 32, 1.0, 0.3, now + 0.05);
        break;

      case SoundId.DOOM_WAVE_CLEAR:
        this.tone(ctx, 'triangle', 293.66, 293.66, 0.1, 0.14, now);
        this.tone(ctx, 'triangle', 392.0, 392.0, 0.1, 0.15, now + 0.09);
        this.tone(ctx, 'triangle', 587.33, 587.33, 0.26, 0.16, now + 0.18);
        break;

      case SoundId.POWER_ON:
        this.tone(ctx, 'sine', 196.0, 293.66, 0.16, 0.12, now);
        this.tone(ctx, 'triangle', 293.66, 440.0, 0.18, 0.12, now + 0.09);
        this.tone(ctx, 'sine', 587.33, 587.33, 0.24, 0.11, now + 0.18);
        break;

      case SoundId.POWER_OFF:
        this.tone(ctx, 'triangle', 440.0, 220.0, 0.18, 0.11, now);
        this.tone(ctx, 'sine', 220.0, 110.0, 0.24, 0.1, now + 0.12);
        break;

      case SoundId.USB_CONNECT:
        this.tone(ctx, 'sine', 523.25, 659.25, 0.08, 0.11, now);
        this.tone(ctx, 'sine', 783.99, 1046.5, 0.12, 0.11, now + 0.07);
        break;

      case SoundId.USB_DISCONNECT:
        this.tone(ctx, 'sine', 659.25, 440.0, 0.09, 0.09, now);
        break;

      case SoundId.BATTERY_LOW:
        this.tone(ctx, 'square', 520.0, 460.0, 0.08, 0.09, now);
        this.tone(ctx, 'square', 420.0, 360.0, 0.1, 0.09, now + 0.13);
        break;

      case SoundId.SMILE_CHIME:
        this.tone(ctx, 'sine', 523.25, 523.25, 0.14, 0.09, now);
        this.tone(ctx, 'triangle', 659.25, 659.25, 0.16, 0.09, now + 0.08);
        this.tone(ctx, 'sine', 783.99, 783.99, 0.2, 0.09, now + 0.16);
        this.tone(ctx, 'sine', 1046.5, 1046.5, 0.34, 0.1, now + 0.24);
        break;
    }
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    startTime: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private noiseBurst(
    ctx: AudioContext,
    duration: number,
    volume: number,
    filterFreq: number,
    filterType: BiquadFilterType,
    startTime: number,
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  private playDemonicRoar(ctx: AudioContext, now: number, duration: number, volume: number): void {
    this.tone(ctx, 'sawtooth', 128, 46, duration, volume, now);
    this.tone(ctx, 'sawtooth', 135, 42, duration, volume * 0.85, now);
    this.noiseBurst(ctx, duration, volume * 0.75, 420, 'bandpass', now);
  }

  private playJumpscareShriek(ctx: AudioContext, now: number): void {
    // Harsh dissonant frequency-sweep shriek + demonic sub-roar
    this.tone(ctx, 'sawtooth', 320, 2240, 0.35, 0.32, now);
    this.tone(ctx, 'sawtooth', 339, 1680, 0.55, 0.28, now);
    this.tone(ctx, 'square', 1120, 290, 1.1, 0.22, now + 0.12);
    this.tone(ctx, 'sawtooth', 92, 34, 1.35, 0.35, now);
    this.noiseBurst(ctx, 1.25, 0.34, 1750, 'bandpass', now);
    this.noiseBurst(ctx, 1.1, 0.24, 480, 'lowpass', now + 0.08);
  }

  private playVoiceLine(spec: VoiceSpec): void {
    const ctx = this.ensureContext();
    if (ctx) {
      // Dark eerie breath undertone
      const now = ctx.currentTime;
      this.tone(ctx, 'sine', 64, 52, 1.1, 0.06, now);
      this.noiseBurst(ctx, 0.9, 0.035, 650, 'bandpass', now);
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(spec.text);
        utter.pitch = spec.pitch ?? 0.14;
        utter.rate = spec.rate ?? 0.66;
        utter.volume = spec.volume ?? 0.72;
        window.speechSynthesis.speak(utter);
      } catch {
        // Fallback already covered by dark undertone synth
      }
    }
  }
}
