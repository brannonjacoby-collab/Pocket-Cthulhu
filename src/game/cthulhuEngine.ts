// ============================================================================
// POCKET CTHULHU — TAMAGOTCHI ELDRITCH VIRTUAL PET ENGINE (ZERO-DOM)
// Target: Waveshare ESP32-S3-Touch-AMOLED-1.75 (233x233 RGB565 -> 466x466)
// Lifecycle: Egg -> Baby -> Child -> Teen -> 3 Branching Adults -> Cosmic Elder
// Daily Care: Sacrifice (Meal/Snack), Cleanse (Ectoplasm), Medicine (Blight),
//             Torches (Night Slumber), Chant (Play/Training)
// Last-Chance Sanity Saver: Giant Eldritch Eye -> Full-Color E1M1: THE ABYSS
// ============================================================================

import {
  COL,
  ColorSprite,
  CTHULHU_IDLE_1,
  CTHULHU_IDLE_2,
  CTHULHU_SLEEP,
  CTHULHU_STARE_1,
  CTHULHU_STARE_2,
  ELDRITCH_EYE_64X64,
  ELDRITCH_EYE_PALETTE,
  FONT_3X5,
  FONT_5X7,
  ICON_DAYS,
  ICON_HUNGER_EMPTY,
  ICON_HUNGER_FULL,
  ICON_SANITY,
  invert565,
  JUMPSCARE_MAW_64X64,
  JUMPSCARE_PALETTE,
  MENU_ICON_CHANT,
  MENU_ICON_CLEANSE,
  MENU_ICON_MEDICINE,
  MENU_ICON_SACRIFICE,
  MENU_ICON_TORCH,
  MonoBitmap,
  rgb565,
  RUNE_A,
  RUNE_B,
  RUNE_C,
  RUNE_D,
  RUNE_E,
  RUNE_F,
  scale565,
  SPRITE_ADULT_DREAMER_1,
  SPRITE_ADULT_DREAMER_2,
  SPRITE_ADULT_DREAMER_SLEEP,
  SPRITE_ADULT_SHOGGOTH_1,
  SPRITE_ADULT_SHOGGOTH_2,
  SPRITE_ADULT_SHOGGOTH_SLEEP,
  SPRITE_BABY_1,
  SPRITE_BABY_2,
  SPRITE_BABY_SLEEP,
  SPRITE_BLIGHT,
  SPRITE_CHILD_1,
  SPRITE_CHILD_2,
  SPRITE_CHILD_SLEEP,
  SPRITE_DOOM_BOSS,
  SPRITE_DOOM_DEMON,
  SPRITE_DOOM_GUN_COLOR,
  SPRITE_DOOM_PLASMA_GUN,
  SPRITE_DOOM_STALKER,
  SPRITE_DOOM_WRAITH,
  SPRITE_ECTOPLASM,
  SPRITE_EGG_1,
  SPRITE_EGG_CRACK,
  SPRITE_ELDER_1,
  SPRITE_ELDER_2,
  SPRITE_ELDER_SLEEP,
  SPRITE_FIREBALL,
  SPRITE_HUMAN_HEART,
  SPRITE_HUD_FACE_HURT,
  SPRITE_HUD_FACE_OK,
  SPRITE_HUD_FACE_OVERCHARGE,
  SPRITE_PICKUP_CELLS,
  SPRITE_PICKUP_MEDKIT,
  SPRITE_PICKUP_OVERCHARGE,
  SPRITE_PLASMA_BOLT,
  SPRITE_PSYCHIC_BOLT,
  SPRITE_RELIC,
  SPRITE_TEEN_1,
  SPRITE_TEEN_2,
  SPRITE_TEEN_SLEEP,
  TEX_DOOR_565,
  TEX_HELL_565,
  TEX_STONE_565,
} from './sprites';
import {
  AMANDA_PORTRAIT_CALM,
  AMANDA_PORTRAIT_SMILE,
  ICON_HEART_SMALL,
} from './amandaPortrait';

export const AMOLED_WIDTH = 233;
export const AMOLED_HEIGHT = 233;
export const AMOLED_CENTER = 116;
export const AMOLED_RADIUS = 116;
const AMOLED_RADIUS_SQ = 116.5 * 116.5;

export const SCREEN_IDLE_TIMEOUT_MS = 30_000;
export const ALWAYS_ON = false;

export enum ScreenState {
  ON = 0,
  OFF = 1,
}

export enum ButtonId {
  A = 0, // Cycle / Turn Left
  B = 1, // Confirm / Fire
  C = 2, // Cancel / Turn Right
  L = 3, // Move Forward
  R = 4, // Use / Open Door
}

export enum SoundId {
  BTN_CLICK = 1,
  MENU_SELECT = 2,
  MENU_BACK = 3,
  RITUAL_STEP = 4,
  RITUAL_SUCCESS = 5,
  RITUAL_FAIL = 6,
  ANGRY_ROAR = 7,
  CLEANSE_HIT = 8,
  CLEANSE_DONE = 9,
  TOME_LOCKED = 10,
  TOME_UNLOCK = 11,
  DOOM_SHOOT = 12,
  DOOM_HIT = 13,
  DOOM_DOOR = 14,
  HEX_GLITCH = 15,
  HEARTBEAT = 16,
  JUMPSCARE_SHRIEK = 17,
  GAME_OVER = 18,
  WHISPER_STARS = 19,
  WHISPER_FRAGILE = 20,
  WHISPER_WATCHING = 21,
  WHISPER_OBEY = 22,
  WHISPER_SLEEP = 23,
  CHANT_TONE_A = 24,
  CHANT_TONE_B = 25,
  CHANT_TONE_C = 26,
  IMU_SHAKE = 27,
  DOOM_FIREBALL = 28,
  DOOM_HURT = 29,
  TOUCH_TAP = 30,
  EGG_HATCH = 31,
  EVOLVE = 32,
  MEDICINE_CURE = 33,
  TORCH_TOGGLE = 34,
  ASCENSION = 35,
  EYE_TAKEOVER = 36,
  // Expanded Voice Line Tracks (0037.mp3 - 0083.mp3 for ESP32 SD / I2S / DFPlayer)
  WHISPER_HUNGRY_DARK = 37,
  WHISPER_FEED_GOD = 38,
  WHISPER_CRACKING = 39,
  WHISPER_DONT_BLINK = 40,
  VOICE_EGG_STIR = 41,
  VOICE_EGG_CRACK = 42,
  VOICE_HATCH_BABY = 43,
  VOICE_NEW_GEN_EGG = 44,
  VOICE_EVOLVE_CHILD = 45,
  VOICE_EVOLVE_TEEN = 46,
  VOICE_ADULT_DREAMER = 47,
  VOICE_ADULT_GREAT_ONE = 48,
  VOICE_ADULT_SHOGGOTH = 49,
  VOICE_ELDER_SECRET = 50,
  VOICE_ASCENSION_DEPART = 51,
  VOICE_EVOLVE_OFFLINE = 52,
  VOICE_FEED_HEART_1 = 53,
  VOICE_FEED_HEART_2 = 54,
  VOICE_FEED_RELIC = 55,
  VOICE_ALREADY_FULL = 56,
  VOICE_SNACK_OVERLOAD = 57,
  VOICE_HUNGRY_CALL = 58,
  VOICE_WASTE_DROP = 59,
  VOICE_CLEANSE_DONE = 60,
  VOICE_CLEANSE_ALREADY = 61,
  VOICE_SHAKE_CLEAN = 62,
  VOICE_SHAKE_UNHEX = 63,
  VOICE_BLIGHT_ONSET = 64,
  VOICE_SALVE_PARTIAL = 65,
  VOICE_SALVE_CURED = 66,
  VOICE_NIGHT_SLEEPY = 67,
  VOICE_TORCHES_LEFT_ON = 68,
  VOICE_SLUMBER_START = 69,
  VOICE_DAWN_WAKE = 70,
  VOICE_WELCOME_BACK = 71,
  VOICE_CHANT_START = 72,
  VOICE_CHANT_WIN = 73,
  VOICE_CHANT_FAIL = 74,
  VOICE_HEX_INVERT = 75,
  VOICE_HEX_SWAP = 76,
  VOICE_HEX_CORRUPT = 77,
  VOICE_EYE_DEFEND = 78,
  VOICE_DOOM_KILL = 79,
  VOICE_DOOM_SURVIVE_HIGH = 80,
  VOICE_DOOM_SURVIVE_LOW = 81,
  VOICE_JUMPSCARE_TAUNT = 82,
  VOICE_GAME_OVER_INSANE = 83,
  CHANT_TONE_D = 84,
  CHANT_TONE_E = 85,
  CHANT_TONE_F = 86,
  VOICE_CHANT_LOCKED = 87,
  DOOM_PLASMA = 88,
  DOOM_PICKUP = 89,
  DOOM_SWAP = 90,
  DOOM_BOSS_ROAR = 91,
  DOOM_WAVE_CLEAR = 92,
  VOICE_DOOM_BOSS = 93,
  POWER_ON = 94,
  POWER_OFF = 95,
  USB_CONNECT = 96,
  USB_DISCONNECT = 97,
  BATTERY_LOW = 98,
  SMILE_CHIME = 99,
}

export enum LifeStage {
  EGG = 0,
  BABY = 1,
  CHILD = 2,
  TEEN = 3,
  ADULT = 4,
  ELDER = 5,
}

export enum AdultForm {
  NONE = 0,
  ASTRAL_DREAMER = 1, // High care branch
  GREAT_OLD_ONE = 2,  // Average care branch
  SHOGGOTH_LORD = 3,  // Neglected branch
  COSMIC_ELDER = 4,   // Secret Elder Ascension branch
}

export enum PacingMode {
  TEST_FAST = 0, // Minutes per stage for rapid playtesting
  REALTIME = 1,  // Authentic Tamagotchi hours & days
}

export enum GameMode {
  HOME = 0,
  SACRIFICE_MENU = 1,
  FEED_ANIM = 2,
  CHANT = 3,
  LEDGER = 4,
  EYE_TAKEOVER = 5, // Giant Eldritch Eye "DEFEND YOUR MIND"
  DOOM_TOME = 6,    // Last-chance full-color E1M1 survival sanity saver
  JUMPSCARE = 7,
  GAME_OVER = 8,    // "YOU WENT INSANE"
  ASCENSION = 9,    // Secret Elder returns to R'lyeh & leaves Gen N+1 Egg
  POWERED_OFF = 10, // Device powered off / deep-sleep stasis
  BOOTING = 11,     // Initial power-up wake sequence
  START_SCREEN = 12,// Initial title screen with NEW EGG option (when no pet in progress)
  POWERING_OFF = 13,// Graceful shutdown & NVS flush sequence
  INTRO_SPLASH = 14,// Custom 3-slide dedication splash + Amanda smiling pixel portrait
}

export enum ActiveHex {
  NONE = 0,
  INVERT_DISPLAY = 1,
  CORRUPT_TEXT = 2,
  SWAP_AC = 3,
}

export interface AudioHAL {
  playSound(soundId: SoundId): void;
  stopAll?(): void;
}

export interface PetSaveData {
  version: number;
  savedAtMs: number;
  savedWallClockMinutes?: number;
  stage: LifeStage;
  adultForm: AdultForm;
  generation: number;
  cultistNumber: number;
  pacingMode: PacingMode;
  sanity: number;
  hunger: number;
  careMisses: number;
  chantTraining: number;
  snackStreak: number;
  blightLevel: number;
  ectoplasmCount: number;
  tentacleLevel: number;
  isNight: boolean;
  torchesOff: boolean;
  stageElapsedMs: number;
  totalAgeMs: number;
  dayNightElapsedMs: number;
  chantLockoutMs?: number;
  hasInProgressPet?: boolean;
  poweredOff?: boolean;
  batteryPct?: number;
  isCharging?: boolean;
}

export interface EngineSnapshot {
  mode: GameMode;
  stage: LifeStage;
  stageLabel: string;
  formName: string;
  adultForm: AdultForm;
  generation: number;
  cultistNumber: number;
  pacingMode: PacingMode;
  sanity: number;
  hunger: number;
  careMisses: number;
  chantTraining: number;
  chantLockoutSec: number;
  blightLevel: number;
  ectoplasmCount: number;
  tentacleLevel: number;
  isNight: boolean;
  torchesOff: boolean;
  isSleeping: boolean;
  stageProgressPct: number;
  wallClockText: string;
  nextStageRemainingText: string;
  scheduleLabel: string;
  activeHex: ActiveHex;
  controlsSwapped: boolean;
  displayInverted: boolean;
  displayContrast: number;
  displayFlashWhite: boolean;
  vibrateIntensity: number;
  defenseSurvivedSec: number;
  doomKills: number;
  batteryPct: number;
  batteryVoltageText: string;
  isCharging: boolean;
  isPoweredOff: boolean;
  hasInProgressPet: boolean;
}

interface PacingConfig {
  eggMs: number;
  babyMs: number;
  childMs: number;
  teenMs: number;
  adultToElderMs: number;
  elderToAscendMs: number;
  hungerDrainPerSec: number;
  sanityDrainBasePerSec: number;
  hungerEmptySanityDrainPerSec: number;
  ectoSanityDrainPerSec: number;
  blightSanityDrainPerSec: number;
  lightsOnNightSanityDrainPerSec: number;
  wasteIntervalMs: number;
  dayLengthMs: number;
  nightLengthMs: number;
  careMissIntervalMs: number;
}

const SLEEP_START_MIN = 21 * 60; // 21:00 (9:00 PM)
const WAKE_MIN = 7 * 60;         // 07:00 (7:00 AM)

const PACING_PROFILES: Record<PacingMode, PacingConfig> = {
  // Testing mode: full Egg -> Elder lifecycle playable in minutes!
  [PacingMode.TEST_FAST]: {
    eggMs: 15_000,
    babyMs: 90_000,
    childMs: 180_000,
    teenMs: 240_000,
    adultToElderMs: 360_000,
    elderToAscendMs: 300_000,
    hungerDrainPerSec: 0.42,      // ~4 min full-to-empty
    sanityDrainBasePerSec: 0.12,  // gentle passive drift
    hungerEmptySanityDrainPerSec: 0.75,
    ectoSanityDrainPerSec: 0.22,
    blightSanityDrainPerSec: 0.65,
    lightsOnNightSanityDrainPerSec: 0.45,
    wasteIntervalMs: 42_000,
    dayLengthMs: 105_000,
    nightLengthMs: 45_000,
    careMissIntervalMs: 28_000,
  },
  // Real-Time Tamagotchi brisk weekend cadence (local 21:00-07:00 wall-clock sleep)
  [PacingMode.REALTIME]: {
    eggMs: 5 * 60_000,            // 5 minutes
    babyMs: 60 * 60_000,          // 1 hour
    childMs: 12 * 60 * 60_000,    // 12 hours
    teenMs: 24 * 60 * 60_000,     // 24 hours
    adultToElderMs: 48 * 60 * 60_000, // 48 hours
    elderToAscendMs: 24 * 60 * 60_000,// 24 hours
    hungerDrainPerSec: 100 / (16 * 3600),
    sanityDrainBasePerSec: 100 / (40 * 3600),
    hungerEmptySanityDrainPerSec: 100 / (20 * 3600),
    ectoSanityDrainPerSec: 1.5 / 3600,
    blightSanityDrainPerSec: 4 / 3600,
    lightsOnNightSanityDrainPerSec: 6 / 3600,
    wasteIntervalMs: 5 * 3600_000,
    dayLengthMs: 14 * 3600_000,           // 07:00 - 20:59
    nightLengthMs: 10 * 3600_000,         // 21:00 - 06:59
    careMissIntervalMs: 60 * 60_000,
  },
};

type DoomEnemyType = 'STALKER' | 'IMP' | 'WRAITH' | 'BOSS';
type DoomWeaponKind = 'SCATTER' | 'PLASMA';
type DoomProjectileKind = 'FIREBALL' | 'PSYCHIC' | 'BOSS_ORB' | 'PLAYER_PLASMA';
type DoomPickupKind = 'MEDKIT' | 'CELLS' | 'OVERCHARGE';

interface DoomEnemy {
  type: DoomEnemyType;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hurtTimer: number;
  fireCooldown: number;
  telegraphMs: number;
  chargeMs: number;
  attackCycle: number;
}

interface DoomProjectile {
  kind: DoomProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  fromPlayer: boolean;
  alive: boolean;
}

interface DoomPickup {
  kind: DoomPickupKind;
  x: number;
  y: number;
  active: boolean;
}

interface DoomHitIndicator {
  relAngle: number;
  timerMs: number;
  maxMs: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface SlashPoint {
  x: number;
  y: number;
  lifeMs: number;
}

interface RadialTentacle {
  angle: number;
  reach: number;
  phase: number;
}

interface EctoplasmSpot {
  x: number;
  y: number;
}

const WHISPER_LINES: ReadonlyArray<{ text: string; sound: SoundId }> = [
  { text: 'THE STARS ALIGN...', sound: SoundId.WHISPER_STARS },
  { text: 'YOUR MIND TASTES FRAGILE', sound: SoundId.WHISPER_FRAGILE },
  { text: 'I SEE YOU THROUGH THE GLASS', sound: SoundId.WHISPER_WATCHING },
  { text: 'KNEEL BEFORE THE DEEP ONE', sound: SoundId.WHISPER_OBEY },
  { text: "PH'NGLUI MGLW'NAFH R'LYEH", sound: SoundId.WHISPER_SLEEP },
  { text: 'THE DARKNESS GROWS HUNGRY', sound: SoundId.WHISPER_HUNGRY_DARK },
  { text: 'FEED THE SLEEPING GOD', sound: SoundId.WHISPER_FEED_GOD },
  { text: 'SANITY IS CRACKING...', sound: SoundId.WHISPER_CRACKING },
  { text: 'DO NOT LOOK AWAY...', sound: SoundId.WHISPER_DONT_BLINK },
];

const CARE_MENU_ITEMS = ['SACRIFICE', 'CLEANSE', 'SALVE', 'TORCHES', 'CHANT'] as const;

// 5 Curved bottom care medallions comfortably inside the 233x233 circle
const CARE_ARC_POSITIONS: ReadonlyArray<{ x: number; y: number; r: number }> = [
  { x: 46, y: 164, r: 15 },  // 0: SACRIFICE (Meal/Snack)
  { x: 78, y: 189, r: 15 },  // 1: CLEANSE (Waste/Tentacles)
  { x: 116, y: 199, r: 15 }, // 2: SALVE (Medicine)
  { x: 154, y: 189, r: 15 }, // 3: TORCHES (Lights/Sleep)
  { x: 186, y: 164, r: 15 }, // 4: CHANT (Play/Training)
];

const ECTOPLASM_SLOTS: ReadonlyArray<EctoplasmSpot> = [
  { x: 56, y: 126 },
  { x: 162, y: 126 },
  { x: 72, y: 138 },
  { x: 146, y: 138 },
];

// Compact 12x12 arena footprint (144 bytes in RAM on ESP32-S3)
const DOOM_MAP_SIZE = 12;

export class CthulhuEngine {
  /** 233x233 16-bit RGB565 circular framebuffer (0x0000 = true AMOLED pitch black) */
  public readonly framebuffer: Uint16Array = new Uint16Array(AMOLED_WIDTH * AMOLED_HEIGHT);

  // Hardware output registers
  public displayInverted = false;
  public displayContrast = 1.0;
  public displayFlashWhite = false;
  public vibrateIntensity = 0.0;

  // Tamagotchi Lifecycle State
  private stage: LifeStage = LifeStage.EGG;
  private adultForm: AdultForm = AdultForm.NONE;
  private generation = 1;
  private cultistNumber = 1;
  private pacingMode: PacingMode = PacingMode.REALTIME;
  private stageElapsedMs = 0;
  private totalAgeMs = 0;

  // Core Care Meters & Conditions
  private sanity = 95;       // Replaces Happiness (0..100%)
  private hunger = 80;       // Appeasement (0..100%)
  private careMisses = 0;
  private chantTraining = 0;
  private snackStreak = 0;
  private blightLevel = 0;   // 0 = healthy, 1 = mild blight, 2 = severe blight
  private ectoplasmCount = 0;// 0..4 coiled altar puddles
  private tentacleLevel = 0; // 0..100 perimeter creep

  // Day/Night Slumber Cycle & Zero-DOM Wall-Clock Injection (0..1439 min of day)
  private isNight = false;
  private torchesOff = false;
  private dayNightElapsedMs = 0;
  private wallClockMinutes = 12 * 60;
  private nightOverride: boolean | null = null;
  private lastWallClockIsNight: boolean | null = null;

  // Timers
  private wasteTimerMs = 0;
  private neglectAccumMs = 0;
  private cleanseWaveMs = 0;
  private evolveFlashMs = 0;
  private pokeFlashMs = 0;
  private shakeFeedbackMs = 0;
  private feedAnimTimerMs = 0;
  private feedItemType: 'MEAL' | 'SNACK' = 'MEAL';
  private feedHeartToggle = false;
  private eggStirVoiced = false;
  private eggCrackVoiced = false;
  private hungryCallVoiced = false;
  private torchesWarnVoiced = false;
  private doomKillVoiceCooldownMs = 0;

  // Radial perimeter tentacles
  private tentacles: RadialTentacle[] = [];

  // UI & State Machine
  private mode: GameMode = GameMode.BOOTING;
  private screenState: ScreenState = ScreenState.ON;
  private screenIdleMs = 0;
  private alwaysOn: boolean = ALWAYS_ON;
  private elapsedMs = 0;
  private idleMs = 0;
  private menuIndex = 0;
  private sacrificeChoice = 0; // 0 = Meal (Human Heart), 1 = Snack (Relic)

  // Device Power, Battery Charge & Stasis State (mirrors ESP32-S3 PMIC + NVS)
  private batteryPct = 88;
  private isCharging = false;
  private poweredOff = false;
  private hasInProgressPet = false;
  private lowBatteryWarned = false;
  private bootTimerMs = 0;
  private bootFromStasis = false;
  private shutdownTimerMs = 0;
  private shutdownReason: 'MANUAL' | 'LOW_BATTERY' = 'MANUAL';
  private offScreenPeekMs = 0;
  private offScreenPeekMode: 'NONE' | 'CHARGING' | 'EMPTY' = 'NONE';
  private persistRequested = false;

  // Custom 3-Slide Dedication Intro ("Custom Pocket CTHULHU" -> Amanda message -> Smiling Portrait)
  private introSlide = 0;
  private introSlideElapsedMs = 0;
  private introSmileChimePlayed = false;
  private introReturnToHome = false;

  // Feedback Banner
  private bannerText = '';
  private bannerColor: number = COL.ABYSS_MINT;
  private bannerTimerMs = 0;

  // Physical Button Tracking
  private readonly physicalHeld: boolean[] = [false, false, false, false, false];
  private readonly logicalHeld: boolean[] = [false, false, false, false, false];
  private readonly justPressed: boolean[] = [false, false, false, false, false];
  private exitComboLock = false;

  // Capacitive Touch Tracking (includes 1-thumb virtual analog stick in DOOM_TOME)
  private touchActive = false;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchLastX = 0;
  private touchLastY = 0;
  private touchMovedDist = 0;
  private touchDownTimeMs = 0;
  private touchStartedInDoomViewport = false;

  // Particles & Touch Slash Trails
  private particles: Particle[] = [];
  private slashTrail: SlashPoint[] = [];

  // Chant Simon-Says Push-Your-Luck Ritual State
  private chantSeq: number[] = [];
  private chantPhase: 'SHOWING' | 'INPUT' | 'DECISION' = 'SHOWING';
  private chantRuneCount = 3;
  private chantRound = 1;
  private chantBankedSanity = 0;
  private chantLockoutMs = 0;
  private chantShowIndex = 0;
  private chantShowTimerMs = 0;
  private chantInputIndex = 0;
  private chantLitRune: number | null = null;
  private chantLitTimerMs = 0;

  // Low-Sanity Whispers & Hexes
  private whisperScrollX = 205;
  private whisperIndex = 0;
  private whisperVoiceCooldownMs = 4500;
  private activeHex: ActiveHex = ActiveHex.NONE;
  private hexTimerMs = 0;
  private hexCooldownMs = 9000;
  private hexWarningMs = 0;

  // Last-Chance Sanity Saver ("DEFEND YOUR MIND" Eye + Full-Color 3D Doom)
  private eyeIntroTimerMs = 0;
  private defenseCooldownMs = 0;
  private defenseElapsedMs = 0;
  private defenseHp = 100;
  private doomMap: number[][] = [];
  private playerX = 1.5;
  private playerY = 5.5;
  private playerAngle = 0;
  private playerWalkPhase = 0;
  private doomEnemies: DoomEnemy[] = [];
  private doomProjectiles: DoomProjectile[] = [];
  private doomPickups: DoomPickup[] = [];
  private doomHitIndicators: DoomHitIndicator[] = [];
  private doomWave = 1;
  private doomWavePauseMs = 0;
  private doomWeapon: DoomWeaponKind = 'SCATTER';
  private doomPlasmaCells = 12;
  private doomOverchargeMs = 0;
  private doomPickupFlashMs = 0;
  private doomPickupFlashCol: number = COL.ABYSS_MINT;
  private doomPsychicGlitchMs = 0;
  private doomKills = 0;
  private doomRecoilMs = 0;
  private doomMuzzleMs = 0;
  private doomMuzzleWeapon: DoomWeaponKind = 'SCATTER';
  private doomHurtFlashMs = 0;
  private readonly zBuffer: Float32Array = new Float32Array(AMOLED_WIDTH);

  // Jumpscare, Ascension & Game Over timers
  private jumpscareTimerMs = 0;
  private jumpscareHeartbeatsPlayed = 0;
  private jumpscareShriekPlayed = false;
  private gameOverTimerMs = 0;
  private ascensionTimerMs = 0;

  // Portable xorshift32 PRNG
  private rngState: number;
  private readonly audio: AudioHAL;

  constructor(audio: AudioHAL, seed = 0x5f3759df, initialWallClockMinutes = 12 * 60) {
    this.audio = audio;
    this.rngState = seed >>> 0 || 0x12345678;
    this.wallClockMinutes = this.normalizeWallClock(initialWallClockMinutes);
    this.lastWallClockIsNight = this.isWallClockSleepMinute(this.wallClockMinutes);
    this.isNight = this.lastWallClockIsNight;
    this.initTentacles();
    this.resetDoomWorld(true);
    this.clearBanner();
    this.bootTimerMs = 0;
    this.mode = GameMode.BOOTING;
    this.render();
  }

  private normalizeWallClock(mins: number): number {
    return ((Math.floor(mins) % 1440) + 1440) % 1440;
  }

  private isWallClockSleepMinute(minuteOfDay: number): boolean {
    const m = this.normalizeWallClock(minuteOfDay);
    return m >= SLEEP_START_MIN || m < WAKE_MIN;
  }

  private splitAwakeSleepMinutes(
    startMinuteOfDay: number,
    elapsedMinutes: number,
  ): { awakeMin: number; sleepMin: number } {
    if (elapsedMinutes <= 0) return { awakeMin: 0, sleepMin: 0 };
    const fullDays = Math.floor(elapsedMinutes / 1440);
    const remMin = elapsedMinutes - fullDays * 1440;
    const s = this.normalizeWallClock(startMinuteOfDay);
    const e = s + remMin;

    const overlap = (a: number, b: number, c: number, d: number) =>
      Math.max(0, Math.min(b, d) - Math.max(a, c));

    // Awake window is [07:00..21:00) = [420..1260) repeating every 1440m
    const remAwake =
      overlap(s, e, WAKE_MIN, SLEEP_START_MIN) +
      overlap(s, e, WAKE_MIN + 1440, SLEEP_START_MIN + 1440);
    const remSleep = Math.max(0, remMin - remAwake);

    return {
      awakeMin: fullDays * (SLEEP_START_MIN - WAKE_MIN) + remAwake,
      sleepMin: fullDays * (1440 - (SLEEP_START_MIN - WAKE_MIN)) + remSleep,
    };
  }

  private initTentacles(): void {
    const angles = [-2.65, -0.5, 0.05, 0.55, 1.15, 2.0, 2.58, 3.08];
    this.tentacles = angles.map((angle, idx) => ({
      angle,
      reach: 0,
      phase: idx * 1.1,
    }));
  }

  private randFloat(): number {
    let x = this.rngState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rngState = x >>> 0;
    return (this.rngState & 0x7fffffff) / 0x80000000;
  }

  private randInt(maxExclusive: number): number {
    return Math.floor(this.randFloat() * maxExclusive);
  }

  // --------------------------------------------------------------------------
  // NVS / LOCALSTORAGE PERSISTENCE API
  // --------------------------------------------------------------------------
  public exportSaveState(nowMs: number): PetSaveData {
    return {
      version: 2,
      savedAtMs: nowMs,
      savedWallClockMinutes: this.wallClockMinutes,
      stage: this.stage,
      adultForm: this.adultForm,
      generation: this.generation,
      cultistNumber: this.cultistNumber,
      pacingMode: this.pacingMode,
      sanity: this.sanity,
      hunger: this.hunger,
      careMisses: this.careMisses,
      chantTraining: this.chantTraining,
      snackStreak: this.snackStreak,
      blightLevel: this.blightLevel,
      ectoplasmCount: this.ectoplasmCount,
      tentacleLevel: this.tentacleLevel,
      isNight: this.isNight,
      torchesOff: this.torchesOff,
      stageElapsedMs: this.stageElapsedMs,
      totalAgeMs: this.totalAgeMs,
      dayNightElapsedMs: this.dayNightElapsedMs,
      chantLockoutMs: this.chantLockoutMs,
      hasInProgressPet: this.hasInProgressPet,
      poweredOff:
        this.poweredOff ||
        this.mode === GameMode.POWERED_OFF ||
        this.mode === GameMode.POWERING_OFF,
      batteryPct: Math.round(this.batteryPct * 10) / 10,
      isCharging: this.isCharging,
    };
  }

  public importSaveState(data: PetSaveData, nowMs: number, nowWallClockMinutes?: number): void {
    if (!data || data.version !== 2) return;
    this.stage = data.stage;
    this.adultForm = data.adultForm;
    this.generation = Math.max(1, data.generation || 1);
    this.cultistNumber = Math.max(1, data.cultistNumber || 1);
    this.pacingMode = data.pacingMode === PacingMode.TEST_FAST ? PacingMode.TEST_FAST : PacingMode.REALTIME;
    this.sanity = Math.max(15, Math.min(100, data.sanity ?? 90));
    this.hunger = Math.max(10, Math.min(100, data.hunger ?? 75));
    this.careMisses = Math.max(0, data.careMisses || 0);
    this.chantTraining = Math.max(0, data.chantTraining || 0);
    this.snackStreak = Math.max(0, data.snackStreak || 0);
    this.blightLevel = Math.max(0, Math.min(2, data.blightLevel || 0));
    this.ectoplasmCount = Math.max(0, Math.min(4, data.ectoplasmCount || 0));
    this.tentacleLevel = Math.max(0, Math.min(100, data.tentacleLevel || 0));
    this.isNight = Boolean(data.isNight);
    this.torchesOff = Boolean(data.torchesOff);
    this.stageElapsedMs = Math.max(0, data.stageElapsedMs || 0);
    this.totalAgeMs = Math.max(0, data.totalAgeMs || 0);
    this.dayNightElapsedMs = Math.max(0, data.dayNightElapsedMs || 0);
    this.chantLockoutMs = Math.max(0, data.chantLockoutMs || 0);
    this.nightOverride = null;

    // Device charge, power-off stasis & active pet tracking (backward-compatible with legacy v2 saves)
    this.batteryPct =
      typeof data.batteryPct === 'number'
        ? Math.max(0, Math.min(100, data.batteryPct))
        : 88;
    this.isCharging = Boolean(data.isCharging);
    this.lowBatteryWarned = this.batteryPct <= 20;
    this.hasInProgressPet =
      data.hasInProgressPet !== undefined ? Boolean(data.hasInProgressPet) : true;
    this.poweredOff = Boolean(data.poweredOff);
    this.screenState = ScreenState.ON;
    this.screenIdleMs = 0;

    if (nowWallClockMinutes !== undefined) {
      this.wallClockMinutes = this.normalizeWallClock(nowWallClockMinutes);
      this.lastWallClockIsNight = this.isWallClockSleepMinute(this.wallClockMinutes);
    }

    const rawOfflineMs = Math.max(0, nowMs - (data.savedAtMs || nowMs));
    if (this.isCharging && rawOfflineMs > 1000) {
      // Allow USB-C charging to progress while page/device was sleeping
      this.batteryPct = Math.min(100, this.batteryPct + (rawOfflineMs / 1000) * 2.8);
    }

    // If device was explicitly powered off (or auto-shutdown at 0%), pet stays in exact stasis
    if (this.poweredOff) {
      this.syncTentacleReach();
      this.mode = GameMode.POWERED_OFF;
      this.displayInverted = false;
      this.displayFlashWhite = false;
      this.vibrateIntensity = 0;
      if (this.isCharging) {
        this.offScreenPeekMode = 'CHARGING';
        this.offScreenPeekMs = 1800;
        this.displayContrast = 1.0;
      } else {
        this.offScreenPeekMode = 'NONE';
        this.offScreenPeekMs = 0;
        this.displayContrast = 0;
      }
      this.render();
      return;
    }

    // Powered on with no in-progress pet: show the Start Screen with NEW EGG option
    if (!this.hasInProgressPet) {
      if (this.pacingMode === PacingMode.REALTIME) {
        this.isNight = this.isWallClockSleepMinute(this.wallClockMinutes);
        if (!this.isNight) this.torchesOff = false;
      }
      this.displayContrast = 1.0;
      this.displayInverted = false;
      this.bootTimerMs = 0;
      this.mode = GameMode.BOOTING;
      this.render();
      return;
    }

    if (this.chantLockoutMs > 0) {
      this.chantLockoutMs = Math.max(0, this.chantLockoutMs - rawOfflineMs);
    }
    const startClockMin =
      data.savedWallClockMinutes !== undefined
        ? this.normalizeWallClock(data.savedWallClockMinutes)
        : this.normalizeWallClock(this.wallClockMinutes - Math.floor(rawOfflineMs / 60_000));

    this.applyOfflineCatchUp(rawOfflineMs, startClockMin, this.wallClockMinutes, true);
    this.syncTentacleReach();
    this.displayContrast = 1.0;
    this.mode = GameMode.HOME;
    this.render();
  }

  private applyOfflineCatchUp(
    rawOfflineMs: number,
    startWallClockMin: number,
    endWallClockMin: number,
    syncEndClock: boolean,
  ): void {
    if (rawOfflineMs <= 5000) {
      if (syncEndClock && this.pacingMode === PacingMode.REALTIME) {
        this.isNight = this.isWallClockSleepMinute(endWallClockMin);
        if (!this.isNight) this.torchesOff = false;
      }
      return;
    }

    const cfg = PACING_PROFILES[this.pacingMode];

    if (this.pacingMode === PacingMode.REALTIME) {
      // Full age advance (guarded at 14 days max against clock glitches), sleep-aware decay pause & capped floors
      const offlineMs = Math.min(14 * 24 * 3600_000, rawOfflineMs);
      const elapsedMin = offlineMs / 60_000;
      const { awakeMin, sleepMin } = this.splitAwakeSleepMinutes(startWallClockMin, elapsedMin);

      this.totalAgeMs += offlineMs;
      this.stageElapsedMs += offlineMs;

      if (this.stage !== LifeStage.EGG) {
        // Slumber hours pause decay and gently restore Sanity when torches were extinguished
        if (sleepMin > 0 && this.torchesOff) {
          this.sanity = Math.min(100, this.sanity + (sleepMin / 60) * 4.0);
        }

        // Awake hours apply realistic drain with safety floors (Hunger >= 15%, Sanity >= 18%, max 2 waste drops)
        if (awakeMin > 0) {
          const awakeSec = awakeMin * 60;
          const babyMult = this.stage === LifeStage.BABY ? 1.33 : 1.0;
          this.hunger = Math.max(15, this.hunger - cfg.hungerDrainPerSec * babyMult * awakeSec);
          this.sanity = Math.max(18, this.sanity - cfg.sanityDrainBasePerSec * awakeSec);

          const wasteDrops = Math.min(2, Math.floor((awakeMin * 60_000) / cfg.wasteIntervalMs));
          if (wasteDrops > 0) {
            this.ectoplasmCount = Math.min(4, this.ectoplasmCount + wasteDrops);
            this.tentacleLevel = Math.min(100, this.tentacleLevel + wasteDrops * 20);
          }
        }
      }

      // Sync wake-up local wall clock (07:00 dawn auto-relights torches)
      if (syncEndClock) {
        const wakeIsNight = this.isWallClockSleepMinute(endWallClockMin);
        this.isNight = wakeIsNight;
        if (!wakeIsNight) {
          this.torchesOff = false;
        }
      }

      // Process any evolution thresholds crossed while away (never auto-ascends into empty egg unseen)
      let evolvedCount = 0;
      while (this.stage < LifeStage.ELDER && this.stageElapsedMs >= this.getCurrentStageDurationMs()) {
        const excess = this.stageElapsedMs - this.getCurrentStageDurationMs();
        this.evolveToNextStage();
        if (this.mode === GameMode.ASCENSION) {
          this.mode = GameMode.HOME;
          break;
        }
        this.stageElapsedMs = Math.min(excess, this.getCurrentStageDurationMs() - 1000);
        evolvedCount += 1;
        if (evolvedCount >= 4) break;
      }

      if (evolvedCount > 0) {
        this.audio.playSound(SoundId.VOICE_EVOLVE_OFFLINE);
      } else if (offlineMs >= 15 * 60_000) {
        const hrs = Math.round((offlineMs / 3600_000) * 10) / 10;
        this.audio.playSound(SoundId.VOICE_WELCOME_BACK);
        if (this.hunger <= 30) {
          this.showBanner(`BACK +${hrs}H! HUNGRY ALTAR`, COL.GOLD, 2200);
        } else {
          this.showBanner(`WELCOME BACK! +${hrs}H AGED`, COL.ABYSS_MINT, 2000);
        }
      }
    } else {
      // Test Speed mode: soft 30m cap so closing the browser doesn't blow through all minute-scale stages
      const offlineMs = Math.min(30 * 60_000, rawOfflineMs);
      if (this.stage !== LifeStage.EGG) {
        const offlineSec = offlineMs / 1000;
        this.hunger = Math.max(15, this.hunger - cfg.hungerDrainPerSec * offlineSec * 0.35);
        this.stageElapsedMs += offlineMs * 0.25;
        this.totalAgeMs += offlineMs;
      }
    }
  }

  // --------------------------------------------------------------------------
  // PHYSICAL BUTTON & TOUCH INPUT API
  // --------------------------------------------------------------------------
  public isScreenOff(): boolean {
    return this.screenState === ScreenState.OFF;
  }

  public setAlwaysOn(enabled: boolean): void {
    this.alwaysOn = enabled;
    if (enabled && this.screenState === ScreenState.OFF) {
      this.wakeScreen();
    }
  }

  public wakeScreen(): void {
    this.screenIdleMs = 0;
    if (this.screenState === ScreenState.OFF) {
      this.screenState = ScreenState.ON;
      if (this.mode !== GameMode.POWERED_OFF && this.mode !== GameMode.POWERING_OFF) {
        this.displayContrast = 1.0;
        this.render();
      }
    }
  }

  public needsAttention(): boolean {
    if (
      this.mode === GameMode.POWERED_OFF ||
      this.mode === GameMode.POWERING_OFF ||
      !this.hasInProgressPet ||
      this.stage === LifeStage.EGG
    ) {
      return false;
    }
    const cfg = PACING_PROFILES[this.pacingMode];
    const hungerLow = this.hunger <= 25;
    const careMissNear = this.neglectAccumMs >= cfg.careMissIntervalMs * 0.5;
    const wasteOrBlight = this.ectoplasmCount > 0 || this.blightLevel > 0;
    const sanityLow = this.sanity < 30;
    return hungerLow || careMissNear || wasteOrBlight || sanityLow;
  }

  private canScreenSleepInCurrentMode(): boolean {
    if (this.alwaysOn) return false;
    switch (this.mode) {
      case GameMode.BOOTING:
      case GameMode.INTRO_SPLASH:
      case GameMode.JUMPSCARE:
      case GameMode.EYE_TAKEOVER:
      case GameMode.DOOM_TOME:
      case GameMode.POWERED_OFF:
      case GameMode.POWERING_OFF:
        return false;
      default:
        return true;
    }
  }

  private sleepScreen(): void {
    if (this.screenState === ScreenState.OFF) return;
    this.screenState = ScreenState.OFF;
    this.displayContrast = 0;
    this.touchActive = false;
    this.touchStartedInDoomViewport = false;
    this.persistRequested = true;
  }

  private updateScreenSleep(dtMs: number): void {
    if (!this.canScreenSleepInCurrentMode()) {
      this.screenIdleMs = 0;
      return;
    }
    if (this.screenState === ScreenState.ON) {
      this.screenIdleMs += dtMs;
      if (this.screenIdleMs >= SCREEN_IDLE_TIMEOUT_MS) {
        this.sleepScreen();
      }
    }
  }

  public setButtonState(physicalBtn: ButtonId, isDown: boolean): void {
    const prevPhysical = this.physicalHeld[physicalBtn];
    this.physicalHeld[physicalBtn] = isDown;
    const logicalBtn = this.mapLogicalButton(physicalBtn);

    if (isDown && !prevPhysical) {
      if (
        this.mode !== GameMode.POWERED_OFF &&
        this.mode !== GameMode.POWERING_OFF &&
        this.mode !== GameMode.BOOTING &&
        this.screenState === ScreenState.OFF
      ) {
        // Wake press is consumed and does not trigger a game action
        this.wakeScreen();
        return;
      }
      this.justPressed[logicalBtn] = true;
      this.idleMs = 0;
      this.screenIdleMs = 0;
    }
    this.logicalHeld[logicalBtn] = isDown;
    if (!isDown) this.logicalHeld[physicalBtn] = false;
  }

  private mapLogicalButton(btn: ButtonId): ButtonId {
    if (this.activeHex === ActiveHex.SWAP_AC) {
      if (btn === ButtonId.A) return ButtonId.C;
      if (btn === ButtonId.C) return ButtonId.A;
    }
    return btn;
  }

  public onTouchDown(x: number, y: number): void {
    const dx = x - AMOLED_CENTER;
    const dy = y - AMOLED_CENTER;
    if (dx * dx + dy * dy > AMOLED_RADIUS_SQ) return;

    if (this.mode === GameMode.POWERED_OFF) {
      // Tapping dark screen while plugged in wakes a brief charging status peek
      if (this.isCharging) {
        this.offScreenPeekMode = 'CHARGING';
        this.offScreenPeekMs = 2200;
        this.displayContrast = 1.0;
        this.render();
      } else if (this.batteryPct <= 0.5) {
        this.offScreenPeekMode = 'EMPTY';
        this.offScreenPeekMs = 1200;
        this.displayContrast = 1.0;
        this.audio.playSound(SoundId.BATTERY_LOW);
        this.render();
      }
      return;
    }

    if (this.mode === GameMode.BOOTING || this.mode === GameMode.POWERING_OFF) {
      return;
    }

    if (this.screenState === ScreenState.OFF) {
      // Wake touch is consumed and does not trigger a game action
      this.wakeScreen();
      return;
    }

    this.idleMs = 0;
    this.screenIdleMs = 0;
    this.touchActive = true;
    this.touchStartX = x;
    this.touchStartY = y;
    this.touchLastX = x;
    this.touchLastY = y;
    this.touchMovedDist = 0;
    this.touchDownTimeMs = this.elapsedMs;
    this.touchStartedInDoomViewport = false;
    if (this.mode !== GameMode.DOOM_TOME) {
      this.slashTrail.push({ x, y, lifeMs: 180 });
    }

    if (this.mode === GameMode.INTRO_SPLASH) {
      if (this.introSlideElapsedMs >= 260) {
        this.audio.playSound(SoundId.TOUCH_TAP);
        this.advanceIntroSlide();
      }
      return;
    }

    if (this.mode === GameMode.START_SCREEN) {
      this.handleStartScreenTouch(x, y);
      return;
    }

    if (this.mode === GameMode.JUMPSCARE || this.mode === GameMode.EYE_TAKEOVER || this.mode === GameMode.ASCENSION) {
      return;
    }

    if (this.mode === GameMode.GAME_OVER) {
      if (this.gameOverTimerMs > 1200) this.resetAfterInsanity();
      return;
    }

    if (this.mode === GameMode.LEDGER) {
      this.mode = GameMode.HOME;
      this.audio.playSound(SoundId.MENU_BACK);
      return;
    }

    if (this.mode === GameMode.FEED_ANIM) return;

    if (this.mode === GameMode.HOME) {
      this.handleHomeTouch(x, y);
      return;
    }

    if (this.mode === GameMode.SACRIFICE_MENU) {
      this.handleSacrificeTouch(x, y);
      return;
    }

    if (this.mode === GameMode.CHANT) {
      this.handleChantTouch(x, y);
      return;
    }

    if (this.mode === GameMode.DOOM_TOME) {
      this.handleDoomTouchDown(x, y);
    }
  }

  private handleStartScreenTouch(x: number, y: number): void {
    // Tapping the NEW EGG primary button or the showcased Abyssal Egg starts Generation 1
    if ((x >= 44 && x <= 188 && y >= 142 && y <= 188) || Math.hypot(x - AMOLED_CENTER, y - 106) <= 36) {
      this.startNewPetFromStartScreen();
    }
  }

  private startNewPetFromStartScreen(): void {
    this.generation = 1;
    this.cultistNumber = 1;
    this.defenseCooldownMs = 0;
    this.startFreshEgg(true);
    this.audio.playSound(SoundId.EVOLVE);
    this.showBanner('TAP EGG TO WAKE', COL.PURPLE_GLOW, 2200);
    this.render();
  }

  public onTouchMove(x: number, y: number): void {
    if (!this.touchActive) return;
    this.idleMs = 0;
    this.screenIdleMs = 0;

    const moveDist = Math.hypot(x - this.touchLastX, y - this.touchLastY);
    this.touchLastX = x;
    this.touchLastY = y;
    this.touchMovedDist += moveDist;

    if (this.mode !== GameMode.DOOM_TOME && moveDist > 2) {
      this.slashTrail.push({ x, y, lifeMs: 180 });
      if (this.slashTrail.length > 24) this.slashTrail.shift();
    }

    // Swiping across ectoplasm puddles or tentacles on Home cleanses them!
    if (this.mode === GameMode.HOME && moveDist > 3) {
      this.tryCleanseAtPoint(x, y, 22);
    }
  }

  public onTouchUp(x: number, _y: number): void {
    if (!this.touchActive) return;
    this.screenIdleMs = 0;
    const wasDoomViewport = this.touchStartedInDoomViewport;
    const movedDist = this.touchMovedDist;
    const tapDurationMs = this.elapsedMs - this.touchDownTimeMs;

    this.touchActive = false;
    this.touchStartedInDoomViewport = false;
    this.touchMovedDist = 0;

    if (this.mode === GameMode.DOOM_TOME) {
      if (wasDoomViewport && movedDist < 10 && tapDurationMs < 600 && this.doomRecoilMs <= 0) {
        this.fireDoomWeapon();
      }
      return;
    }

    if (this.mode === GameMode.SACRIFICE_MENU) {
      const swipeDx = x - this.touchStartX;
      if (Math.abs(swipeDx) > 26) {
        this.sacrificeChoice = this.sacrificeChoice === 0 ? 1 : 0;
        this.audio.playSound(SoundId.BTN_CLICK);
      }
    }
  }

  private handleHomeTouch(x: number, y: number): void {
    // 1. Tap top curved status arc -> Open Keeper's Ledger profile
    if (y < 44) {
      this.mode = GameMode.LEDGER;
      this.audio.playSound(SoundId.TOUCH_TAP);
      return;
    }

    // 2. Egg stage: tapping egg warms & speeds up hatching!
    if (this.stage === LifeStage.EGG) {
      this.nudgeEgg(x, y);
      return;
    }

    // 3. Check 5 curved bottom care medallions (mirrored left/right under SWAP_AC hex)
    for (let i = 0; i < CARE_ARC_POSITIONS.length; i++) {
      const m = CARE_ARC_POSITIONS[i];
      if (Math.hypot(x - m.x, y - m.y) <= m.r + 5) {
        const targetIdx =
          this.activeHex === ActiveHex.SWAP_AC
            ? CARE_ARC_POSITIONS.length - 1 - i
            : i;
        this.menuIndex = targetIdx;
        this.audio.playSound(SoundId.TOUCH_TAP);
        this.activateCareMenu(targetIdx);
        return;
      }
    }

    // 4. Tap directly on ectoplasm puddles or creeping tentacles to clean!
    if (this.tryCleanseAtPoint(x, y, 24)) return;

    // 5. Pet / poke Cthulhu in center
    if (Math.hypot(x - AMOLED_CENTER, y - 104) <= 42) {
      if (this.isSleeping()) {
        this.showBanner('SHH... SLUMBERING', COL.PURPLE_GLOW, 1100);
        this.audio.playSound(SoundId.TOUCH_TAP);
        return;
      }
      this.pokeFlashMs = 260;
      const mad = this.sanity < 45;
      this.spawnBurst(x, y, mad ? COL.CRIMSON_HOT : COL.ABYSS_MINT, 9);
      if (!mad) {
        this.sanity = Math.min(100, this.sanity + 1.5);
        this.audio.playSound(SoundId.TOUCH_TAP);
        this.showBanner(`${this.getShortStageName()} PURRS...`, COL.ABYSS_MINT, 1000);
      } else {
        this.audio.playSound(SoundId.ANGRY_ROAR);
        this.showBanner('IT STARES BACK!', COL.CRIMSON_HOT, 1100);
      }
    }
  }

  private handleSacrificeTouch(x: number, y: number): void {
    if (y >= 186 && Math.abs(x - AMOLED_CENTER) <= 40) {
      this.mode = GameMode.HOME;
      this.audio.playSound(SoundId.MENU_BACK);
      return;
    }
    // Left medallion: MEAL (Human Leg), Right medallion: SNACK (Relic)
    if (Math.hypot(x - 76, y - 108) <= 28) {
      this.sacrificeChoice = 0;
      this.performSacrificeFeed();
      return;
    }
    if (Math.hypot(x - 156, y - 108) <= 28) {
      this.sacrificeChoice = 1;
      this.performSacrificeFeed();
      return;
    }
    if (y >= 156 && y <= 178 && Math.abs(x - AMOLED_CENTER) <= 48) {
      this.performSacrificeFeed();
    }
  }

  private handleChantTouch(x: number, y: number): void {
    if (this.chantPhase === 'DECISION') {
      // Left touch button: Claim banked Sanity & leave safely
      if (x >= 28 && x <= 113 && y >= 96 && y <= 152) {
        this.claimChantAndLeave();
        return;
      }
      // Right touch button: Continue to next harder, faster round
      if (x >= 119 && x <= 204 && y >= 96 && y <= 152) {
        this.continueChantNextRound();
        return;
      }
      return;
    }

    if (y >= 198 && Math.abs(x - AMOLED_CENTER) <= 44) {
      this.mode = GameMode.HOME;
      this.audio.playSound(SoundId.MENU_BACK);
      if (this.chantBankedSanity > 0) {
        this.showBanner('RITUAL ABANDONED', COL.SLATE_LIGHT, 1200);
      }
      this.chantBankedSanity = 0;
      return;
    }

    if (this.chantPhase !== 'INPUT') return;
    const slots = this.getChantRuneLayout(this.chantRuneCount);
    for (const s of slots) {
      if (Math.hypot(x - s.x, y - s.y) <= s.r + 5) {
        this.submitChantRune(s.idx);
        return;
      }
    }
  }

  private handleDoomTouchDown(x: number, y: number): void {
    if (y >= 182) {
      // Right HUD panel: tap to swap between Scattergun and Eldritch Plasma Lance
      if (x >= 138) {
        this.swapDoomWeapon();
        return;
      }
      // Center HUD column: lower FLEE button (Wave 2+) or enlarged Cultist Mugshot fire trigger
      if (x >= 94 && x <= 138) {
        if (y >= 216) {
          this.tryBailOutDoomDefense();
          return;
        }
        if (this.doomRecoilMs <= 0) this.fireDoomWeapon();
        return;
      }
      return;
    }

    // Anywhere in the 3D viewport (y < 182): start 1-thumb virtual analog stick (quick-tap fires on release)
    this.touchStartedInDoomViewport = true;
  }

  // --------------------------------------------------------------------------
  // QMI8658 IMU SHAKE GESTURE
  // --------------------------------------------------------------------------
  public triggerImuShake(): void {
    if (
      this.mode === GameMode.POWERED_OFF ||
      this.mode === GameMode.POWERING_OFF ||
      this.mode === GameMode.BOOTING
    ) {
      return;
    }

    if (this.screenState === ScreenState.OFF) {
      // Wake shake is consumed and does not trigger a game action
      this.wakeScreen();
      return;
    }

    if (this.mode === GameMode.INTRO_SPLASH || this.mode === GameMode.START_SCREEN) {
      return;
    }

    this.idleMs = 0;
    this.screenIdleMs = 0;
    this.shakeFeedbackMs = 340;
    this.audio.playSound(SoundId.IMU_SHAKE);

    if (this.mode === GameMode.JUMPSCARE || this.mode === GameMode.GAME_OVER || this.mode === GameMode.EYE_TAKEOVER) {
      return;
    }

    // During Defend Your Mind, shaking the puck swaps between Scattergun and Eldritch Plasma Lance
    if (this.mode === GameMode.DOOM_TOME) {
      this.swapDoomWeapon();
      this.render();
      return;
    }

    if (this.stage === LifeStage.EGG) {
      this.nudgeEgg(AMOLED_CENTER, 108, 18000);
      return;
    }

    let brokeCurse = false;
    let clearedWaste = false;

    if (this.activeHex !== ActiveHex.NONE || this.displayInverted) {
      this.activeHex = ActiveHex.NONE;
      this.displayInverted = false;
      this.hexTimerMs = 0;
      this.hexCooldownMs = 12000;
      brokeCurse = true;
    }

    if (this.ectoplasmCount > 0 || this.tentacleLevel > 3) {
      this.ectoplasmCount = 0;
      this.tentacleLevel = 0;
      for (const t of this.tentacles) t.reach = 0;
      this.cleanseWaveMs = 520;
      this.spawnBurst(AMOLED_CENTER, 120, COL.SLIME_GREEN, 16);
      this.sanity = Math.min(100, this.sanity + 4);
      clearedWaste = true;
    }

    if (brokeCurse && clearedWaste) {
      this.audio.playSound(SoundId.VOICE_SHAKE_UNHEX);
      this.showBanner('SHAKEN! CURSE & WASTE OFF', COL.ABYSS_MINT, 1700);
    } else if (brokeCurse) {
      this.audio.playSound(SoundId.VOICE_SHAKE_UNHEX);
      this.showBanner('CURSE SHAKEN OFF!', COL.PURPLE_GLOW, 1600);
    } else if (clearedWaste) {
      this.audio.playSound(SoundId.VOICE_SHAKE_CLEAN);
      this.showBanner('ALTAR SHAKEN CLEAN!', COL.SLIME_GREEN, 1500);
    } else {
      this.spawnBurst(AMOLED_CENTER, 110, COL.PURPLE_GLOW, 8);
      this.showBanner('IMU SHAKE DETECTED', COL.GOLD, 1000);
    }

    this.render();
  }

  // --------------------------------------------------------------------------
  // DEBUG / DEV PANEL API
  // --------------------------------------------------------------------------
  public setPacingMode(mode: PacingMode, wallClockMinutes?: number): void {
    this.pacingMode = mode;
    this.nightOverride = null;
    this.dayNightElapsedMs = 0;
    if (wallClockMinutes !== undefined) {
      this.wallClockMinutes = this.normalizeWallClock(wallClockMinutes);
      this.lastWallClockIsNight = this.isWallClockSleepMinute(this.wallClockMinutes);
    }
    if (mode === PacingMode.REALTIME) {
      this.isNight = this.isWallClockSleepMinute(this.wallClockMinutes);
      if (!this.isNight) this.torchesOff = false;
    }
    this.audio.playSound(SoundId.BTN_CLICK);
    this.showBanner(
      mode === PacingMode.TEST_FAST ? 'PACING: TEST SPEED' : 'REAL-TIME (21:00-07:00)',
      COL.GOLD,
      1600,
    );
    this.render();
  }

  public debugAdvanceStage(): void {
    if (this.mode !== GameMode.HOME && this.mode !== GameMode.LEDGER) {
      this.mode = GameMode.HOME;
    }
    this.evolveToNextStage();
    this.render();
  }

  public debugFastForwardHours(hours = 4): void {
    if (this.mode !== GameMode.HOME && this.mode !== GameMode.LEDGER) {
      this.mode = GameMode.HOME;
    }
    const skipMs = hours * 3600_000;
    const prevMode = this.pacingMode;
    this.pacingMode = PacingMode.REALTIME;
    const endClock = this.normalizeWallClock(this.wallClockMinutes + hours * 60);
    this.applyOfflineCatchUp(skipMs, this.wallClockMinutes, endClock, false);
    this.pacingMode = prevMode;
    this.syncTentacleReach();
    this.audio.playSound(SoundId.BTN_CLICK);
    if (this.bannerTimerMs <= 0) {
      this.showBanner(`SKIPPED +${hours}H REAL-TIME`, COL.GOLD, 1500);
    }
    this.render();
  }

  public debugToggleNight(): void {
    const nextNight = !this.isNight;
    this.isNight = nextNight;
    this.dayNightElapsedMs = 0;
    this.torchesWarnVoiced = false;
    if (this.pacingMode === PacingMode.REALTIME) {
      this.nightOverride = nextNight;
    }
    if (!this.isNight) this.torchesOff = false;
    this.audio.playSound(SoundId.TORCH_TOGGLE);
    this.audio.playSound(this.isNight ? SoundId.VOICE_NIGHT_SLEEPY : SoundId.VOICE_DAWN_WAKE);
    this.showBanner(this.isNight ? 'NIGHT FALLS: EXTINGUISH!' : 'DAWN BREAKS', COL.PURPLE_GLOW, 1500);
    this.render();
  }

  public debugInflictBlight(): void {
    if (this.stage === LifeStage.EGG) return;
    this.blightLevel = Math.min(2, this.blightLevel + 1);
    this.audio.playSound(SoundId.HEX_GLITCH);
    this.audio.playSound(SoundId.VOICE_BLIGHT_ONSET);
    this.showBanner('ELDRITCH BLIGHT! USE SALVE', COL.PURPLE_GLOW, 1600);
    this.render();
  }

  public debugDropWaste(): void {
    if (this.stage === LifeStage.EGG) return;
    this.ectoplasmCount = Math.min(4, this.ectoplasmCount + 2);
    this.tentacleLevel = Math.min(100, Math.max(55, this.tentacleLevel + 35));
    this.syncTentacleReach();
    this.audio.playSound(SoundId.HEX_GLITCH);
    this.audio.playSound(SoundId.VOICE_WASTE_DROP);
    this.showBanner('ECTOPLASM ON ALTAR!', COL.SLIME_GREEN, 1400);
    this.render();
  }

  public debugTriggerDefendMind(): void {
    if (this.stage === LifeStage.EGG) {
      this.evolveToNextStage();
    }
    this.sanity = 8;
    this.defenseCooldownMs = 0;
    this.startEyeTakeover();
    this.render();
  }

  public debugTriggerJumpscare(): void {
    if (this.mode === GameMode.JUMPSCARE) return;
    this.startJumpscare();
    this.render();
  }

  public debugDrainSanity(amount = 25): void {
    this.sanity = Math.max(12, this.sanity - amount);
    this.audio.playSound(SoundId.HEX_GLITCH);
    this.showBanner(`SANITY -${amount}%`, COL.CRIMSON_HOT, 1200);
    if (this.sanity <= 25 && this.activeHex === ActiveHex.NONE) {
      this.triggerRandomHex();
    }
    this.render();
  }

  public debugResetNewEgg(): void {
    this.poweredOff = false;
    this.displayContrast = 1.0;
    this.generation = 1;
    this.cultistNumber = 1;
    this.startFreshEgg(true);
    this.render();
  }

  public debugFreshBoot(): void {
    this.poweredOff = false;
    this.hasInProgressPet = false;
    this.activeHex = ActiveHex.NONE;
    this.displayInverted = false;
    this.displayFlashWhite = false;
    this.displayContrast = 1.0;
    this.vibrateIntensity = 0;
    this.clearBanner();
    this.bootTimerMs = 0;
    this.bootFromStasis = false;
    this.mode = GameMode.BOOTING;
    this.audio.playSound(SoundId.POWER_ON);
    this.persistRequested = true;
    this.render();
  }

  public replayIntroSplash(): void {
    this.poweredOff = false;
    this.activeHex = ActiveHex.NONE;
    this.displayInverted = false;
    this.displayFlashWhite = false;
    this.vibrateIntensity = 0;
    this.clearBanner();
    this.startIntroSplash(this.hasInProgressPet);
    this.audio.playSound(SoundId.POWER_ON);
    this.render();
  }

  private startIntroSplash(returnToHome: boolean): void {
    this.mode = GameMode.INTRO_SPLASH;
    this.introSlide = 0;
    this.introSlideElapsedMs = 0;
    this.introSmileChimePlayed = false;
    this.introReturnToHome = returnToHome;
    this.clearBanner();
    this.displayContrast = 0.05;
    this.particles = [];
  }

  private advanceIntroSlide(): void {
    if (this.introSlide < 2) {
      this.introSlide += 1;
      this.introSlideElapsedMs = 0;
      this.introSmileChimePlayed = false;
      this.displayContrast = 0.08;
      this.particles = [];
      return;
    }
    this.displayContrast = 1.0;
    this.particles = [];
    this.clearBanner();
    this.mode = this.introReturnToHome && this.hasInProgressPet ? GameMode.HOME : GameMode.START_SCREEN;
    this.introReturnToHome = false;
  }

  public debugDrainBattery(amount = 25): void {
    this.setBatteryLevel(this.batteryPct - amount);
    if (this.mode !== GameMode.POWERED_OFF && this.mode !== GameMode.POWERING_OFF) {
      if (this.batteryPct > 0) {
        this.audio.playSound(SoundId.BATTERY_LOW);
        if (this.batteryPct <= 20 && !this.lowBatteryWarned) {
          this.lowBatteryWarned = true;
          this.showBanner('LOW BATTERY · PLUG USB-C', COL.CRIMSON_HOT, 2000);
        } else {
          this.showBanner(`BATTERY ${Math.round(this.batteryPct)}%`, COL.ORANGE, 1200);
        }
      }
    }
    this.persistRequested = true;
    this.render();
  }

  public debugChargeFull(): void {
    const wasDeadOff = this.mode === GameMode.POWERED_OFF && this.batteryPct <= 0.5;
    this.batteryPct = 100;
    this.lowBatteryWarned = false;

    if (wasDeadOff) {
      this.pressPowerButton();
      return;
    }

    this.audio.playSound(SoundId.USB_CONNECT);
    if (this.mode === GameMode.POWERED_OFF) {
      this.offScreenPeekMode = 'CHARGING';
      this.offScreenPeekMs = 2000;
      this.displayContrast = 1.0;
    } else if (this.mode !== GameMode.POWERING_OFF && this.mode !== GameMode.BOOTING) {
      this.showBanner('BATTERY 100%', COL.ABYSS_MINT, 1400);
    }
    this.persistRequested = true;
    this.render();
  }

  // --------------------------------------------------------------------------
  // HARDWARE POWER SWITCH & USB-C BATTERY HAL
  // --------------------------------------------------------------------------
  public consumePersistRequest(): boolean {
    if (!this.persistRequested) return false;
    this.persistRequested = false;
    return true;
  }

  public getBatteryVoltage(): number {
    // Realistic 1S LiPo curve: 3.30V (0%) -> 3.75V (50%) -> 4.20V (100%)
    const frac = Math.max(0, Math.min(1, this.batteryPct / 100));
    const baseV = 3.3 + frac * 0.88 + Math.sin(frac * Math.PI) * 0.04;
    const chgLift = this.isCharging && this.batteryPct < 99.5 ? 0.06 : 0;
    return Math.min(4.2, Math.max(3.3, baseV + chgLift));
  }

  public setBatteryLevel(pct: number): void {
    this.batteryPct = Math.max(0, Math.min(100, pct));
    if (this.batteryPct > 25) this.lowBatteryWarned = false;
    if (
      this.batteryPct <= 0 &&
      !this.isCharging &&
      this.mode !== GameMode.POWERED_OFF &&
      this.mode !== GameMode.POWERING_OFF
    ) {
      this.beginPowerOff('LOW_BATTERY');
    }
  }

  public setCharging(charging: boolean): void {
    if (this.isCharging === charging) return;
    this.isCharging = charging;
    this.audio.playSound(charging ? SoundId.USB_CONNECT : SoundId.USB_DISCONNECT);
    if (this.mode === GameMode.POWERED_OFF) {
      if (charging) {
        this.offScreenPeekMode = 'CHARGING';
        this.offScreenPeekMs = 2400;
        this.displayContrast = 1.0;
      } else {
        this.offScreenPeekMode = 'NONE';
        this.offScreenPeekMs = 0;
        this.displayContrast = 0;
      }
    } else if (this.mode !== GameMode.POWERING_OFF && this.mode !== GameMode.BOOTING) {
      this.showBanner(
        charging
          ? `USB-C CHARGING (${Math.round(this.batteryPct)}%)`
          : `USB-C UNPLUGGED (${Math.round(this.batteryPct)}%)`,
        charging ? COL.CYAN_GLOW : COL.SLATE_LIGHT,
        1350,
      );
    }
    this.persistRequested = true;
    this.render();
  }

  public toggleCharging(): void {
    this.setCharging(!this.isCharging);
  }

  public pressPowerButton(): void {
    if (this.mode === GameMode.POWERING_OFF || this.mode === GameMode.BOOTING) return;

    if (this.mode === GameMode.POWERED_OFF) {
      if (this.batteryPct <= 0.5 && !this.isCharging) {
        // Dead battery unplugged: flash empty-charge prompt and remain powered off
        this.offScreenPeekMode = 'EMPTY';
        this.offScreenPeekMs = 1400;
        this.displayContrast = 1.0;
        this.audio.playSound(SoundId.BATTERY_LOW);
        this.render();
        return;
      }

      this.poweredOff = false;
      this.screenState = ScreenState.ON;
      this.screenIdleMs = 0;
      this.offScreenPeekMode = 'NONE';
      this.offScreenPeekMs = 0;
      this.bootTimerMs = 0;
      this.bootFromStasis = this.hasInProgressPet;
      this.displayContrast = 1.0;
      this.displayInverted = false;
      this.displayFlashWhite = false;
      this.vibrateIntensity = 0;
      this.mode = GameMode.BOOTING;
      this.audio.playSound(SoundId.POWER_ON);
      this.persistRequested = true;
      this.render();
      return;
    }

    this.beginPowerOff('MANUAL');
  }

  private beginPowerOff(reason: 'MANUAL' | 'LOW_BATTERY'): void {
    this.shutdownReason = reason;
    this.shutdownTimerMs = 0;
    this.poweredOff = true;
    this.screenState = ScreenState.ON;
    this.screenIdleMs = 0;
    this.touchActive = false;
    this.touchStartedInDoomViewport = false;
    this.vibrateIntensity = 0;
    this.displayFlashWhite = false;
    this.displayInverted = false;
    this.displayContrast = 1.0;
    this.mode = GameMode.POWERING_OFF;
    this.audio.stopAll?.();
    this.audio.playSound(reason === 'LOW_BATTERY' ? SoundId.BATTERY_LOW : SoundId.POWER_OFF);
    // Flush full pet + battery + stasis status immediately on power-down trigger
    this.persistRequested = true;
    this.render();
  }

  public exitDoomTome(): void {
    if (this.mode === GameMode.DOOM_TOME) {
      this.tryBailOutDoomDefense();
    }
  }

  public swapDoomWeapon(): void {
    if (this.mode !== GameMode.DOOM_TOME) return;
    if (this.doomWeapon === 'SCATTER') {
      if (this.doomPlasmaCells <= 0) {
        this.audio.playSound(SoundId.TOME_LOCKED);
        this.showBanner('NO PLASMA CELLS!', COL.ORANGE, 1000);
        return;
      }
      this.doomWeapon = 'PLASMA';
      this.audio.playSound(SoundId.DOOM_SWAP);
      this.showBanner(`PLASMA LANCE (${this.doomPlasmaCells})`, COL.CYAN_GLOW, 950);
    } else {
      this.doomWeapon = 'SCATTER';
      this.audio.playSound(SoundId.DOOM_SWAP);
      this.showBanner('ABYSSAL SCATTERGUN', COL.GOLD, 950);
    }
  }

  // --------------------------------------------------------------------------
  // SNAPSHOT / METADATA HELPERS
  // --------------------------------------------------------------------------
  public isSleeping(): boolean {
    return this.stage !== LifeStage.EGG && this.isNight && this.torchesOff;
  }

  private getShortStageName(): string {
    switch (this.stage) {
      case LifeStage.EGG: return 'EGG';
      case LifeStage.BABY: return 'BABY';
      case LifeStage.CHILD: return 'CHLD';
      case LifeStage.TEEN: return 'TEEN';
      case LifeStage.ADULT: return 'ADLT';
      case LifeStage.ELDER: return 'ELDR';
    }
  }

  private getFormDisplayName(): string {
    switch (this.stage) {
      case LifeStage.EGG: return 'Abyssal Egg';
      case LifeStage.BABY: return "R'lyeh Spawn";
      case LifeStage.CHILD: return 'Deep Cultling';
      case LifeStage.TEEN: return 'Star-Spawn';
      case LifeStage.ADULT:
        if (this.adultForm === AdultForm.ASTRAL_DREAMER) return 'Astral Dreamer';
        if (this.adultForm === AdultForm.SHOGGOTH_LORD) return 'Shoggoth-Lord';
        return 'Great Old One';
      case LifeStage.ELDER: return 'Cosmic Elder';
    }
  }

  private getCurrentStageDurationMs(): number {
    const cfg = PACING_PROFILES[this.pacingMode];
    switch (this.stage) {
      case LifeStage.EGG: return cfg.eggMs;
      case LifeStage.BABY: return cfg.babyMs;
      case LifeStage.CHILD: return cfg.childMs;
      case LifeStage.TEEN: return cfg.teenMs;
      case LifeStage.ADULT: return cfg.adultToElderMs;
      case LifeStage.ELDER: return cfg.elderToAscendMs;
    }
  }

  private formatWallClock(): string {
    const h = Math.floor(this.wallClockMinutes / 60);
    const m = this.wallClockMinutes % 60;
    return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}`;
  }

  private formatDurationShort(ms: number): string {
    const clamped = Math.max(0, Math.floor(ms / 1000));
    const days = Math.floor(clamped / 86400);
    const hrs = Math.floor((clamped % 86400) / 3600);
    const mins = Math.floor((clamped % 3600) / 60);
    const secs = clamped % 60;
    if (days > 0) return `${days}D ${hrs}H`;
    if (hrs > 0) return `${hrs}H ${mins}M`;
    if (mins > 0) return `${mins}M ${secs}S`;
    return `${secs}S`;
  }

  public getSnapshot(): EngineSnapshot {
    const dur = Math.max(1, this.getCurrentStageDurationMs());
    const remMs = Math.max(0, dur - this.stageElapsedMs);
    const scheduleLabel =
      this.pacingMode === PacingMode.REALTIME && this.nightOverride !== null
        ? this.isNight
          ? 'NIGHT OVERRIDE'
          : 'DAY OVERRIDE'
        : this.isNight
          ? 'SLUMBER 21-07'
          : 'AWAKE 07-21';

    return {
      mode: this.mode,
      stage: this.stage,
      stageLabel: this.getShortStageName(),
      formName: this.getFormDisplayName(),
      adultForm: this.adultForm,
      generation: this.generation,
      cultistNumber: this.cultistNumber,
      pacingMode: this.pacingMode,
      sanity: Math.round(this.sanity),
      hunger: Math.round(this.hunger),
      careMisses: this.careMisses,
      chantTraining: this.chantTraining,
      chantLockoutSec: Math.ceil(this.chantLockoutMs / 1000),
      blightLevel: this.blightLevel,
      ectoplasmCount: this.ectoplasmCount,
      tentacleLevel: Math.round(this.tentacleLevel),
      isNight: this.isNight,
      torchesOff: this.torchesOff,
      isSleeping: this.isSleeping(),
      stageProgressPct: Math.min(100, Math.round((this.stageElapsedMs / dur) * 100)),
      wallClockText: this.formatWallClock(),
      nextStageRemainingText: this.formatDurationShort(remMs),
      scheduleLabel,
      activeHex: this.activeHex,
      controlsSwapped: this.activeHex === ActiveHex.SWAP_AC,
      displayInverted: this.displayInverted,
      displayContrast: this.displayContrast,
      displayFlashWhite: this.displayFlashWhite,
      vibrateIntensity: Math.max(this.vibrateIntensity, this.shakeFeedbackMs > 0 ? 0.65 : 0),
      defenseSurvivedSec: Math.floor(this.defenseElapsedMs / 1000),
      doomKills: this.doomKills,
      batteryPct: Math.round(this.batteryPct),
      batteryVoltageText: `${this.getBatteryVoltage().toFixed(2)}V`,
      isCharging: this.isCharging,
      isPoweredOff: this.mode === GameMode.POWERED_OFF || this.mode === GameMode.POWERING_OFF,
      hasInProgressPet: this.hasInProgressPet,
    };
  }

  // --------------------------------------------------------------------------
  // MAIN SIMULATION TICK
  // --------------------------------------------------------------------------
  private updatePowerAndBattery(dtMs: number): void {
    const dtSec = dtMs / 1000;

    if (this.isCharging) {
      if (this.batteryPct < 100) {
        this.batteryPct = Math.min(100, this.batteryPct + 2.8 * dtSec);
      }
      if (this.batteryPct > 22) {
        this.lowBatteryWarned = false;
      }
      return;
    }

    // Simulator holds battery steady unless explicitly drained via debugDrainBattery()
    // or updated by real ESP32-S3 ADC voltage readings via setBatteryLevel().
  }

  public tick(rawDtMs: number, wallClockMinutes?: number): void {
    this.stepTick(rawDtMs, wallClockMinutes, true);
  }

  public catchUp(elapsedMs: number, wallClockMinutes?: number): void {
    if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) {
      if (wallClockMinutes !== undefined) {
        this.wallClockMinutes = this.normalizeWallClock(wallClockMinutes);
      }
      return;
    }

    const totalMs = elapsedMs;
    const startWallClock =
      wallClockMinutes !== undefined
        ? this.normalizeWallClock(wallClockMinutes - Math.floor(totalMs / 60_000))
        : this.wallClockMinutes;

    let progressedMs = 0;
    let remainingMs = totalMs;
    while (remainingMs > 0) {
      const stepMs = Math.min(100, remainingMs);
      remainingMs -= stepMs;
      progressedMs += stepMs;
      const stepWallClock = this.normalizeWallClock(
        startWallClock + Math.floor(progressedMs / 60_000),
      );
      this.stepTick(stepMs, stepWallClock, false);
    }
  }

  private finishTickStep(dtMs: number, shouldRender: boolean): void {
    if (shouldRender) {
      this.updateScreenSleep(dtMs);
    }
    this.clearJustPressed();
    if (this.screenState === ScreenState.OFF) {
      this.displayContrast = 0;
      return;
    }
    if (shouldRender) {
      this.render();
    }
  }

  private stepTick(rawDtMs: number, wallClockMinutes: number | undefined, shouldRender: boolean): void {
    const dtMs = Math.min(100, Math.max(0, rawDtMs));
    this.elapsedMs += dtMs;
    if (wallClockMinutes !== undefined) {
      this.wallClockMinutes = this.normalizeWallClock(wallClockMinutes);
    }

    // Track battery charge & discharge across all states (including charging while powered off)
    this.updatePowerAndBattery(dtMs);

    // 1. Powered Off (Full Pet Stasis — zero decay, zero aging)
    if (this.mode === GameMode.POWERED_OFF) {
      if (this.offScreenPeekMs > 0) {
        this.offScreenPeekMs = Math.max(0, this.offScreenPeekMs - dtMs);
        this.displayContrast = this.offScreenPeekMs < 260 ? this.offScreenPeekMs / 260 : 1.0;
        if (this.offScreenPeekMs <= 0) {
          this.offScreenPeekMode = 'NONE';
          this.displayContrast = 0;
        }
      } else {
        this.displayContrast = 0;
      }
      this.clearJustPressed();
      if (shouldRender) this.render();
      return;
    }

    // 2. Graceful Power-Off Sequence (Flush status & fade display to black)
    if (this.mode === GameMode.POWERING_OFF) {
      this.shutdownTimerMs += dtMs;
      this.displayContrast =
        this.shutdownTimerMs > 320 ? Math.max(0, 1 - (this.shutdownTimerMs - 320) / 260) : 1.0;
      if (this.shutdownTimerMs >= 580) {
        this.mode = GameMode.POWERED_OFF;
        this.poweredOff = true;
        this.offScreenPeekMode = 'NONE';
        this.offScreenPeekMs = 0;
        this.displayContrast = 0;
        this.persistRequested = true;
      }
      this.clearJustPressed();
      if (shouldRender) this.render();
      return;
    }

    // 3. Initial Power-Up Boot Sequence (Auto-restores in-progress pet, or plays Custom Dedication Intro)
    if (this.mode === GameMode.BOOTING) {
      this.bootTimerMs += dtMs;
      this.displayContrast = Math.min(1, this.bootTimerMs / 260);
      if (this.bootTimerMs >= 650) {
        this.displayContrast = 1.0;
        if (this.hasInProgressPet) {
          this.mode = GameMode.HOME;
          if (this.bootFromStasis) {
            this.bootFromStasis = false;
            this.showBanner('PET AWAKENED · RESTORED', COL.ABYSS_MINT, 1700);
          }
        } else {
          this.startIntroSplash(false);
        }
        this.persistRequested = true;
      }
      this.clearJustPressed();
      if (shouldRender) this.render();
      return;
    }

    // 3b. Custom 3-Slide Dedication Intro (Tap or press button to advance each screen)
    if (this.mode === GameMode.INTRO_SPLASH) {
      this.introSlideElapsedMs += dtMs;
      this.updateParticles(dtMs);

      this.displayContrast = Math.min(1, this.introSlideElapsedMs / 220);

      // Slide 2 smile trigger: warm chime + golden & crimson sparkle burst as Amanda smiles!
      if (this.introSlide === 2 && this.introSlideElapsedMs >= 950 && !this.introSmileChimePlayed) {
        this.introSmileChimePlayed = true;
        this.audio.playSound(SoundId.SMILE_CHIME);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          const px = AMOLED_CENTER + Math.cos(a) * 66;
          const py = 102 + Math.sin(a) * 66;
          this.particles.push({
            x: px,
            y: py,
            vx: Math.cos(a) * (14 + (i % 3) * 7),
            vy: Math.sin(a) * (14 + (i % 3) * 7) - 6,
            lifeMs: 650 + (i % 4) * 140,
            maxLifeMs: 950,
            color: i % 2 === 0 ? COL.GOLD : COL.CRIMSON_HOT,
          });
        }
      }

      if (
        this.introSlideElapsedMs >= 260 &&
        (this.justPressed[ButtonId.A] ||
          this.justPressed[ButtonId.B] ||
          this.justPressed[ButtonId.C] ||
          this.justPressed[ButtonId.R])
      ) {
        this.audio.playSound(SoundId.TOUCH_TAP);
        this.advanceIntroSlide();
      }
      this.finishTickStep(dtMs, shouldRender);
      return;
    }

    // 4. Initial Start Screen (Only reached when no in-progress pet exists)
    if (this.mode === GameMode.START_SCREEN) {
      if (this.bannerTimerMs > 0) this.bannerTimerMs = Math.max(0, this.bannerTimerMs - dtMs);
      this.updateParticles(dtMs);
      if (this.justPressed[ButtonId.B] || this.justPressed[ButtonId.R]) {
        this.startNewPetFromStartScreen();
      }
      this.finishTickStep(dtMs, shouldRender);
      return;
    }

    if (this.bannerTimerMs > 0) this.bannerTimerMs = Math.max(0, this.bannerTimerMs - dtMs);
    if (this.hexWarningMs > 0) this.hexWarningMs = Math.max(0, this.hexWarningMs - dtMs);
    if (this.pokeFlashMs > 0) this.pokeFlashMs = Math.max(0, this.pokeFlashMs - dtMs);
    if (this.shakeFeedbackMs > 0) this.shakeFeedbackMs = Math.max(0, this.shakeFeedbackMs - dtMs);
    if (this.evolveFlashMs > 0) this.evolveFlashMs = Math.max(0, this.evolveFlashMs - dtMs);
    if (this.cleanseWaveMs > 0) this.cleanseWaveMs = Math.max(0, this.cleanseWaveMs - dtMs);
    if (this.defenseCooldownMs > 0) this.defenseCooldownMs = Math.max(0, this.defenseCooldownMs - dtMs);
    if (this.chantLockoutMs > 0) this.chantLockoutMs = Math.max(0, this.chantLockoutMs - dtMs);

    this.updateParticles(dtMs);

    // Exclusive Interrupt Modes
    if (this.mode === GameMode.JUMPSCARE) {
      this.updateJumpscare(dtMs);
      this.finishTickStep(dtMs, shouldRender);
      return;
    }

    if (this.mode === GameMode.EYE_TAKEOVER) {
      this.updateEyeTakeover(dtMs);
      this.finishTickStep(dtMs, shouldRender);
      return;
    }

    if (this.mode === GameMode.DOOM_TOME) {
      this.updateDoomDefense(dtMs);
      this.finishTickStep(dtMs, shouldRender);
      return;
    }

    if (this.mode === GameMode.GAME_OVER) {
      this.updateGameOver(dtMs);
      this.finishTickStep(dtMs, shouldRender);
      return;
    }

    if (this.mode === GameMode.ASCENSION) {
      this.updateAscension(dtMs);
      this.finishTickStep(dtMs, shouldRender);
      return;
    }

    // Lifecycle & Daily Care Simulation
    this.updateLifecycleAndNeeds(dtMs);

    // Mode-specific input & logic
    switch (this.mode) {
      case GameMode.HOME:
        this.updateHome();
        break;
      case GameMode.SACRIFICE_MENU:
        this.updateSacrificeMenu();
        break;
      case GameMode.FEED_ANIM:
        this.feedAnimTimerMs -= dtMs;
        if (this.feedAnimTimerMs <= 0) this.mode = GameMode.HOME;
        break;
      case GameMode.CHANT:
        this.updateChant(dtMs);
        break;
      case GameMode.LEDGER:
        if (this.justPressed[ButtonId.C] || this.justPressed[ButtonId.B] || this.justPressed[ButtonId.A]) {
          this.mode = GameMode.HOME;
          this.audio.playSound(SoundId.MENU_BACK);
        }
        break;
    }

    // Trigger Last-Chance "DEFEND YOUR MIND" when Sanity is about to run out!
    if (this.stage !== LifeStage.EGG && this.sanity <= 10) {
      if (this.defenseCooldownMs <= 0) {
        this.startEyeTakeover();
      } else if (this.sanity <= 0) {
        this.triggerInsanityGameOver();
      }
    }

    this.finishTickStep(dtMs, shouldRender);
  }

  private updateLifecycleAndNeeds(dtMs: number): void {
    const cfg = PACING_PROFILES[this.pacingMode];
    const dtSec = dtMs / 1000;

    this.stageElapsedMs += dtMs;
    this.totalAgeMs += dtMs;
    this.idleMs += dtMs;

    // 1. Egg Stage: waits to hatch (no hunger/waste yet)
    if (this.stage === LifeStage.EGG) {
      if (this.stageElapsedMs >= cfg.eggMs) {
        this.evolveToNextStage();
      }
      return;
    }

    // 2. Day / Night Slumber Cycle
    if (this.pacingMode === PacingMode.REALTIME) {
      const wallIsNight = this.isWallClockSleepMinute(this.wallClockMinutes);
      if (this.lastWallClockIsNight !== null && wallIsNight !== this.lastWallClockIsNight) {
        // Real 07:00 dawn or 21:00 bedtime crossed -> clear any manual debug override
        this.nightOverride = null;
      }
      this.lastWallClockIsNight = wallIsNight;

      const targetNight = this.nightOverride !== null ? this.nightOverride : wallIsNight;
      if (targetNight !== this.isNight) {
        this.isNight = targetNight;
        this.torchesWarnVoiced = false;
        if (!this.isNight) {
          this.torchesOff = false;
          this.audio.playSound(SoundId.VOICE_DAWN_WAKE);
          this.showBanner('DAWN 07:00! AWAKE', COL.GOLD, 1600);
        } else {
          this.audio.playSound(SoundId.BTN_CLICK);
          this.audio.playSound(SoundId.VOICE_NIGHT_SLEEPY);
          this.showBanner('21:00 SLUMBER: TORCHES OFF', COL.PURPLE_GLOW, 1700);
        }
      }
    } else {
      this.dayNightElapsedMs += dtMs;
      const targetPhaseMs = this.isNight ? cfg.nightLengthMs : cfg.dayLengthMs;
      if (this.dayNightElapsedMs >= targetPhaseMs) {
        this.dayNightElapsedMs = 0;
        this.isNight = !this.isNight;
        this.torchesWarnVoiced = false;
        if (!this.isNight) {
          this.torchesOff = false;
          this.audio.playSound(SoundId.VOICE_DAWN_WAKE);
          this.showBanner('DAWN BREAKS', COL.GOLD, 1400);
        } else {
          this.audio.playSound(SoundId.BTN_CLICK);
          this.audio.playSound(SoundId.VOICE_NIGHT_SLEEPY);
          this.showBanner('SLEEPY! TORCHES OFF', COL.PURPLE_GLOW, 1700);
        }
      }
    }

    const sleeping = this.isSleeping();

    // 3. Hunger & Sanity Drift
    if (sleeping) {
      // Peaceful slumber pauses hunger/waste decay and restores Sanity (+4%/hr real-time)
      const sleepRegenPerSec = this.pacingMode === PacingMode.REALTIME ? 4.0 / 3600 : 0.65;
      this.sanity = Math.min(100, this.sanity + sleepRegenPerSec * dtSec);
    } else {
      const babyMult = this.stage === LifeStage.BABY ? 1.33 : 1.0;
      this.hunger = Math.max(0, this.hunger - cfg.hungerDrainPerSec * babyMult * dtSec);
      if (this.hunger < 20 && !this.hungryCallVoiced) {
        this.hungryCallVoiced = true;
        this.audio.playSound(SoundId.VOICE_HUNGRY_CALL);
      } else if (this.hunger >= 35) {
        this.hungryCallVoiced = false;
      }

      let sanityDrain = cfg.sanityDrainBasePerSec;
      if (this.hunger <= 0) sanityDrain += cfg.hungerEmptySanityDrainPerSec;
      if (this.ectoplasmCount > 0) sanityDrain += this.ectoplasmCount * cfg.ectoSanityDrainPerSec;
      if (this.blightLevel > 0) sanityDrain += this.blightLevel * cfg.blightSanityDrainPerSec;
      if (this.isNight && !this.torchesOff) sanityDrain += cfg.lightsOnNightSanityDrainPerSec; // Lights left on at bedtime!
      this.sanity = Math.max(0, this.sanity - sanityDrain * dtSec);

      // Periodic Ectoplasm Waste & Perimeter Tentacles
      this.wasteTimerMs += dtMs;
      const wasteCadence = this.stage === LifeStage.BABY ? cfg.wasteIntervalMs * 0.75 : cfg.wasteIntervalMs;
      if (this.wasteTimerMs >= wasteCadence) {
        this.wasteTimerMs = 0;
        let spawnedWaste = false;
        if (this.ectoplasmCount < 4) {
          this.ectoplasmCount += 1;
          spawnedWaste = true;
          this.audio.playSound(SoundId.BTN_CLICK);
        }
        this.tentacleLevel = Math.min(100, this.tentacleLevel + 24);
        this.syncTentacleReach();
        // Lingering waste can trigger Eldritch Blight sickness!
        if (this.ectoplasmCount >= 3 && this.blightLevel < 2 && this.randFloat() < 0.55) {
          this.blightLevel += 1;
          this.audio.playSound(SoundId.HEX_GLITCH);
          this.audio.playSound(SoundId.VOICE_BLIGHT_ONSET);
          this.showBanner('BLIGHT SPORES! USE SALVE', COL.PURPLE_GLOW, 1600);
        } else if (spawnedWaste) {
          this.audio.playSound(SoundId.VOICE_WASTE_DROP);
        }
      }
    }

    // 4. Track Care Misses for Branching Evolutions
    const neglectedNow =
      this.hunger <= 0 ||
      this.blightLevel > 0 ||
      this.ectoplasmCount >= 3 ||
      (this.isNight && !this.torchesOff);

    if (neglectedNow) {
      this.neglectAccumMs += dtMs;
      if (this.neglectAccumMs >= cfg.careMissIntervalMs) {
        this.neglectAccumMs = 0;
        this.careMisses += 1;
        if (this.isNight && !this.torchesOff && !this.torchesWarnVoiced) {
          this.torchesWarnVoiced = true;
          this.audio.playSound(SoundId.VOICE_TORCHES_LEFT_ON);
        }
      }
    } else {
      this.neglectAccumMs = Math.max(0, this.neglectAccumMs - dtMs * 0.5);
    }

    // 5. Low-Sanity Horror Atmosphere (Whispers < 50%, Hexes < 25%, Jumpscare < 20% idle)
    this.updateWhispers(dtMs);
    this.updateHexes(dtMs);
    if (this.sanity < 20 && this.sanity > 10 && this.idleMs >= 25_000 && !sleeping) {
      this.startJumpscare();
      return;
    }

    // 6. Stage Evolution Check
    const stageDur = this.getCurrentStageDurationMs();
    if (this.stageElapsedMs >= stageDur) {
      this.evolveToNextStage();
    }
  }

  private evolveToNextStage(): void {
    this.stageElapsedMs = 0;
    this.evolveFlashMs = 900;
    this.spawnBurst(AMOLED_CENTER, 102, COL.GOLD, 22);
    this.spawnBurst(AMOLED_CENTER, 102, COL.ABYSS_MINT, 14);

    if (this.stage === LifeStage.EGG) {
      this.stage = LifeStage.BABY;
      this.hunger = 75;
      this.sanity = 92;
      this.audio.playSound(SoundId.EGG_HATCH);
      this.audio.playSound(SoundId.VOICE_HATCH_BABY);
      this.showBanner("HATCHED: R'LYEH SPAWN!", COL.ABYSS_MINT, 2000);
    } else if (this.stage === LifeStage.BABY) {
      this.stage = LifeStage.CHILD;
      this.audio.playSound(SoundId.EVOLVE);
      this.audio.playSound(SoundId.VOICE_EVOLVE_CHILD);
      this.showBanner('EVOLVED: DEEP CULTLING', COL.ABYSS_MINT, 2000);
    } else if (this.stage === LifeStage.CHILD) {
      this.stage = LifeStage.TEEN;
      this.audio.playSound(SoundId.EVOLVE);
      this.audio.playSound(SoundId.VOICE_EVOLVE_TEEN);
      this.showBanner('EVOLVED: STAR-SPAWN', COL.PURPLE_GLOW, 2000);
    } else if (this.stage === LifeStage.TEEN) {
      this.stage = LifeStage.ADULT;
      this.audio.playSound(SoundId.EVOLVE);
      if (this.careMisses <= 1 && this.sanity >= 55 && this.chantTraining >= 1) {
        this.adultForm = AdultForm.ASTRAL_DREAMER;
        this.audio.playSound(SoundId.VOICE_ADULT_DREAMER);
        this.showBanner('ADULT: ASTRAL DREAMER!', COL.GOLD, 2200);
      } else if (this.careMisses >= 5) {
        this.adultForm = AdultForm.SHOGGOTH_LORD;
        this.audio.playSound(SoundId.VOICE_ADULT_SHOGGOTH);
        this.showBanner('ADULT: SHOGGOTH-LORD!', COL.CRIMSON_HOT, 2200);
      } else {
        this.adultForm = AdultForm.GREAT_OLD_ONE;
        this.audio.playSound(SoundId.VOICE_ADULT_GREAT_ONE);
        this.showBanner('ADULT: GREAT OLD ONE!', COL.ABYSS_MINT, 2200);
      }
    } else if (this.stage === LifeStage.ADULT) {
      // Secret Elder Ascension unlock for devoted keepers (or Dev Advance)
      if (this.careMisses <= 2 && this.sanity >= 50) {
        this.stage = LifeStage.ELDER;
        this.adultForm = AdultForm.COSMIC_ELDER;
        this.audio.playSound(SoundId.ASCENSION);
        this.audio.playSound(SoundId.VOICE_ELDER_SECRET);
        this.showBanner('SECRET: COSMIC ELDER!', COL.GOLD, 2400);
      } else {
        // Depart to R'lyeh & leave next generation egg
        this.startAscensionDeparture();
      }
    } else if (this.stage === LifeStage.ELDER) {
      this.startAscensionDeparture();
    }
  }

  private startAscensionDeparture(): void {
    this.mode = GameMode.ASCENSION;
    this.ascensionTimerMs = 0;
    this.audio.playSound(SoundId.ASCENSION);
    this.audio.playSound(SoundId.VOICE_ASCENSION_DEPART);
  }

  private updateAscension(dtMs: number): void {
    this.ascensionTimerMs += dtMs;
    if (this.ascensionTimerMs >= 3600) {
      this.generation += 1;
      this.startFreshEgg(false);
      this.audio.playSound(SoundId.VOICE_NEW_GEN_EGG);
      this.showBanner(`GEN #${this.generation} EGG LEFT`, COL.GOLD, 2200);
    }
  }

  private startFreshEgg(resetAll: boolean): void {
    this.stage = LifeStage.EGG;
    this.adultForm = AdultForm.NONE;
    this.stageElapsedMs = 0;
    if (resetAll) this.totalAgeMs = 0;
    this.sanity = 95;
    this.hunger = 80;
    this.careMisses = 0;
    this.chantTraining = 0;
    this.chantLockoutMs = 0;
    this.chantBankedSanity = 0;
    this.snackStreak = 0;
    this.blightLevel = 0;
    this.ectoplasmCount = 0;
    this.tentacleLevel = 0;
    this.initTentacles();
    this.isNight = false;
    this.torchesOff = false;
    this.dayNightElapsedMs = 0;
    this.wasteTimerMs = 0;
    this.neglectAccumMs = 0;
    this.eggStirVoiced = false;
    this.eggCrackVoiced = false;
    this.hungryCallVoiced = false;
    this.torchesWarnVoiced = false;
    this.activeHex = ActiveHex.NONE;
    this.displayInverted = false;
    this.displayContrast = 1.0;
    this.displayFlashWhite = false;
    this.vibrateIntensity = 0;
    this.hasInProgressPet = true;
    this.poweredOff = false;
    this.persistRequested = true;
    this.mode = GameMode.HOME;
  }

  private nudgeEgg(fxX: number, fxY: number, boostMs = 10400): void {
    this.stageElapsedMs += boostMs;
    this.pokeFlashMs = 220;
    this.spawnBurst(fxX, fxY, COL.PURPLE_GLOW, 8);
    this.audio.playSound(SoundId.TOUCH_TAP);
    const dur = this.getCurrentStageDurationMs();
    if (this.stageElapsedMs >= dur) {
      this.evolveToNextStage();
    } else if (this.stageElapsedMs >= dur * 0.6 && !this.eggCrackVoiced) {
      this.eggCrackVoiced = true;
      this.audio.playSound(SoundId.VOICE_EGG_CRACK);
    } else if (!this.eggStirVoiced) {
      this.eggStirVoiced = true;
      this.audio.playSound(SoundId.VOICE_EGG_STIR);
    }
  }

  // --------------------------------------------------------------------------
  // CARE ACTIONS (HOME MENU & SUBMENUS)
  // --------------------------------------------------------------------------
  private updateHome(): void {
    if (this.stage === LifeStage.EGG) {
      if (this.justPressed[ButtonId.A] || this.justPressed[ButtonId.B] || this.justPressed[ButtonId.C]) {
        this.nudgeEgg(AMOLED_CENTER, 108);
      }
      return;
    }

    if (this.justPressed[ButtonId.A]) {
      this.menuIndex = (this.menuIndex + 1) % CARE_MENU_ITEMS.length;
      this.audio.playSound(SoundId.BTN_CLICK);
    } else if (this.justPressed[ButtonId.C]) {
      this.menuIndex = (this.menuIndex + CARE_MENU_ITEMS.length - 1) % CARE_MENU_ITEMS.length;
      this.audio.playSound(SoundId.BTN_CLICK);
    } else if (this.justPressed[ButtonId.B]) {
      this.activateCareMenu(this.menuIndex);
    } else if (this.justPressed[ButtonId.R]) {
      this.mode = GameMode.LEDGER;
      this.audio.playSound(SoundId.BTN_CLICK);
    }
  }

  private activateCareMenu(idx: number): void {
    // Allow Torches toggle anytime, even while sleeping!
    if (idx === 3) {
      this.toggleTorches();
      return;
    }

    if (this.isSleeping()) {
      this.showBanner('WAKE WITH TORCHES!', COL.PURPLE_GLOW, 1300);
      this.audio.playSound(SoundId.MENU_BACK);
      return;
    }

    switch (idx) {
      case 0: // SACRIFICE (Feed Meal / Snack)
        this.sacrificeChoice = 0;
        this.mode = GameMode.SACRIFICE_MENU;
        this.audio.playSound(SoundId.MENU_SELECT);
        break;
      case 1: // CLEANSE (Sweep Ectoplasm & Tentacles)
        this.performCleanseSweep();
        break;
      case 2: // SALVE (Medicine for Eldritch Blight)
        this.performMedicineSalve();
        break;
      case 4: // CHANT (Stage-Scaled Endless Push-Your-Luck Ritual)
        if (this.chantLockoutMs > 0) {
          this.audio.playSound(SoundId.TOME_LOCKED);
          this.audio.playSound(SoundId.VOICE_CHANT_LOCKED);
          this.showBanner(`LOCKED ${this.formatLockoutMMSS(this.chantLockoutMs)}`, COL.CRIMSON_HOT, 1600);
          return;
        }
        this.startChant();
        break;
    }
  }

  private updateSacrificeMenu(): void {
    if (this.justPressed[ButtonId.A] || this.justPressed[ButtonId.R]) {
      this.sacrificeChoice = this.sacrificeChoice === 0 ? 1 : 0;
      this.audio.playSound(SoundId.BTN_CLICK);
    } else if (this.justPressed[ButtonId.C]) {
      this.mode = GameMode.HOME;
      this.audio.playSound(SoundId.MENU_BACK);
    } else if (this.justPressed[ButtonId.B]) {
      this.performSacrificeFeed();
    }
  }

  private performSacrificeFeed(): void {
    if (this.sacrificeChoice === 0) {
      // MEAL: Human Heart (+40% Hunger)
      if (this.hunger >= 98) {
        this.audio.playSound(SoundId.MENU_BACK);
        this.audio.playSound(SoundId.VOICE_ALREADY_FULL);
        this.showBanner('ALREADY APPEASED!', COL.GOLD, 1200);
        this.mode = GameMode.HOME;
        return;
      }
      this.hunger = Math.min(100, this.hunger + 40);
      this.snackStreak = 0;
      this.feedItemType = 'MEAL';
      this.feedAnimTimerMs = 1150;
      this.mode = GameMode.FEED_ANIM;
      this.spawnBurst(AMOLED_CENTER, 108, COL.CRIMSON_HOT, 12);
      this.audio.playSound(SoundId.RITUAL_SUCCESS);
      this.feedHeartToggle = !this.feedHeartToggle;
      this.audio.playSound(this.feedHeartToggle ? SoundId.VOICE_FEED_HEART_1 : SoundId.VOICE_FEED_HEART_2);
      this.showBanner('HEART DEVOURED! +40 HNG', COL.CRIMSON_HOT, 1300);
    } else {
      // SNACK: Soul Relic (+15% Hunger, +12% Sanity, snack overload risk)
      this.hunger = Math.min(100, this.hunger + 15);
      this.sanity = Math.min(100, this.sanity + 12);
      this.snackStreak += 1;
      this.feedItemType = 'SNACK';
      this.feedAnimTimerMs = 1150;
      this.mode = GameMode.FEED_ANIM;
      this.spawnBurst(AMOLED_CENTER, 108, COL.GOLD, 12);
      this.audio.playSound(SoundId.RITUAL_SUCCESS);
      if (this.snackStreak >= 4 && this.blightLevel < 2) {
        this.blightLevel += 1;
        this.snackStreak = 0;
        this.audio.playSound(SoundId.VOICE_SNACK_OVERLOAD);
        this.showBanner('TOO MANY SNACKS! BLIGHT', COL.PURPLE_GLOW, 1700);
      } else {
        this.audio.playSound(SoundId.VOICE_FEED_RELIC);
        this.showBanner('SOUL RELIC! +12 SAN', COL.GOLD, 1300);
      }
    }
  }

  private performCleanseSweep(): void {
    if (this.ectoplasmCount <= 0 && this.tentacleLevel <= 3) {
      this.audio.playSound(SoundId.BTN_CLICK);
      this.audio.playSound(SoundId.VOICE_CLEANSE_ALREADY);
      this.showBanner('ALTAR ALREADY PURE', COL.ABYSS_MINT, 1100);
      return;
    }
    this.ectoplasmCount = 0;
    this.tentacleLevel = 0;
    for (const t of this.tentacles) t.reach = 0;
    this.cleanseWaveMs = 600;
    this.sanity = Math.min(100, this.sanity + 5);
    this.spawnBurst(AMOLED_CENTER, 124, COL.ABYSS_MINT, 14);
    this.audio.playSound(SoundId.CLEANSE_DONE);
    this.audio.playSound(SoundId.VOICE_CLEANSE_DONE);
    this.showBanner('ALTAR CLEANSED! +5 SAN', COL.ABYSS_MINT, 1400);
  }

  private tryCleanseAtPoint(x: number, y: number, radius: number): boolean {
    // Check floor ectoplasm puddles
    for (let i = 0; i < this.ectoplasmCount; i++) {
      const spot = ECTOPLASM_SLOTS[i];
      if (Math.hypot(x - spot.x, y - spot.y) <= radius) {
        this.ectoplasmCount = Math.max(0, this.ectoplasmCount - 1);
        this.spawnBurst(spot.x, spot.y, COL.SLIME_GREEN, 10);
        this.audio.playSound(SoundId.CLEANSE_HIT);
        if (this.ectoplasmCount === 0 && this.tentacleLevel <= 5) {
          this.sanity = Math.min(100, this.sanity + 4);
          this.audio.playSound(SoundId.CLEANSE_DONE);
          this.audio.playSound(SoundId.VOICE_CLEANSE_DONE);
          this.showBanner('ECTOPLASM PURGED!', COL.ABYSS_MINT, 1200);
        }
        return true;
      }
    }

    // Check radial perimeter tentacles
    for (const t of this.tentacles) {
      if (t.reach <= 0.06) continue;
      for (const frac of [0.55, 0.95]) {
        const r = AMOLED_RADIUS - t.reach * 48 * frac;
        const tx = AMOLED_CENTER + Math.cos(t.angle) * r;
        const ty = AMOLED_CENTER + Math.sin(t.angle) * r;
        if (Math.hypot(x - tx, y - ty) <= radius) {
          t.reach = Math.max(0, t.reach - 0.6);
          this.tentacleLevel = Math.max(0, this.tentacleLevel - 18);
          this.spawnBurst(tx, ty, COL.SLIME_GREEN, 7);
          this.audio.playSound(SoundId.CLEANSE_HIT);
          return true;
        }
      }
    }
    return false;
  }

  private performMedicineSalve(): void {
    if (this.blightLevel <= 0) {
      this.audio.playSound(SoundId.MENU_BACK);
      this.showBanner('NO BLIGHT TO CURE', COL.CYAN_GLOW, 1100);
      return;
    }
    this.blightLevel = Math.max(0, this.blightLevel - 1);
    this.spawnBurst(AMOLED_CENTER, 98, COL.CYAN_GLOW, 16);
    this.audio.playSound(SoundId.MEDICINE_CURE);
    if (this.blightLevel === 0) {
      this.sanity = Math.min(100, this.sanity + 8);
      this.audio.playSound(SoundId.VOICE_SALVE_CURED);
      this.showBanner('BLIGHT CURED! +8 SAN', COL.CYAN_GLOW, 1500);
    } else {
      this.audio.playSound(SoundId.VOICE_SALVE_PARTIAL);
      this.showBanner('DOSE 1 GIVEN! 1 MORE', COL.CYAN_GLOW, 1400);
    }
  }

  private toggleTorches(): void {
    this.torchesOff = !this.torchesOff;
    this.audio.playSound(SoundId.TORCH_TOGGLE);
    if (this.torchesOff) {
      if (this.isNight) {
        this.audio.playSound(SoundId.VOICE_SLUMBER_START);
      }
      this.showBanner(this.isNight ? 'TORCHES OFF · SLUMBER' : 'TORCHES DIMMED', COL.PURPLE_GLOW, 1300);
    } else {
      this.showBanner('TORCHES LIT', COL.GOLD, 1100);
    }
  }

  // --- CHANT PUSH-YOUR-LUCK RITUAL (Stage-Scaled 3..6 Runes, Endless +6 SAN/Round, 5m Lockout on Fail) ---
  private getStageChantRuneCount(): number {
    if (this.stage === LifeStage.BABY) return 3;
    if (this.stage === LifeStage.CHILD) return 4;
    if (this.stage === LifeStage.TEEN) return 5;
    return 6; // Adult & Cosmic Elder
  }

  private getChantRuneLayout(count: number): Array<{
    idx: number;
    x: number;
    y: number;
    r: number;
    rune: MonoBitmap;
    col: number;
    dark: number;
  }> {
    const defs = [
      { rune: RUNE_A, col: COL.ABYSS_MINT, dark: COL.ABYSS_DARK },
      { rune: RUNE_B, col: COL.PURPLE_GLOW, dark: COL.PURPLE_DARK },
      { rune: RUNE_C, col: COL.CRIMSON_HOT, dark: COL.CRIMSON_DARK },
      { rune: RUNE_D, col: COL.GOLD, dark: COL.GOLD_DARK },
      { rune: RUNE_E, col: COL.CYAN_GLOW, dark: COL.NIGHT_SKY },
      { rune: RUNE_F, col: COL.ORANGE, dark: COL.CRIMSON_DARK },
    ];
    const cy = 132;
    const orbitR = count === 3 ? 36 : count === 4 ? 38 : count === 5 ? 42 : 45;
    const r = count <= 4 ? 19 : 17;
    const startAngle = count === 4 ? -Math.PI * 0.75 : -Math.PI * 0.5;
    const step = (Math.PI * 2) / count;

    const slots: Array<{
      idx: number;
      x: number;
      y: number;
      r: number;
      rune: MonoBitmap;
      col: number;
      dark: number;
    }> = [];
    for (let i = 0; i < count; i++) {
      const a = startAngle + i * step;
      slots.push({
        idx: i,
        x: Math.round(AMOLED_CENTER + Math.cos(a) * orbitR),
        y: Math.round(cy + Math.sin(a) * orbitR),
        r,
        rune: defs[i].rune,
        col: defs[i].col,
        dark: defs[i].dark,
      });
    }
    return slots;
  }

  private getChantTempoMs(): { litMs: number; stepMs: number } {
    // Tightens every consecutive round down to a crisp playable floor
    const speedFactor = Math.max(0.46, Math.pow(0.91, this.chantRound - 1));
    const litMs = Math.max(190, Math.round(410 * speedFactor));
    const gapMs = Math.max(95, Math.round(190 * speedFactor));
    return { litMs, stepMs: litMs + gapMs };
  }

  private formatLockoutMMSS(ms: number): string {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  private startChant(): void {
    this.chantRuneCount = this.getStageChantRuneCount();
    this.chantRound = 1;
    this.chantBankedSanity = 0;
    const startLen = this.stage === LifeStage.BABY ? 2 : 3;
    this.chantSeq = [];
    for (let i = 0; i < startLen; i++) {
      this.chantSeq.push(this.randInt(this.chantRuneCount));
    }
    this.chantPhase = 'SHOWING';
    this.chantShowIndex = 0;
    this.chantShowTimerMs = 460;
    this.chantInputIndex = 0;
    this.chantLitRune = null;
    this.chantLitTimerMs = 0;
    this.mode = GameMode.CHANT;
    this.audio.playSound(SoundId.MENU_SELECT);
    this.audio.playSound(SoundId.VOICE_CHANT_START);
  }

  private continueChantNextRound(): void {
    this.chantRound += 1;
    // Append +1 new rune step onto the pattern (classic escalating Simon-Says)
    this.chantSeq.push(this.randInt(this.chantRuneCount));
    this.chantPhase = 'SHOWING';
    this.chantShowIndex = 0;
    this.chantShowTimerMs = 420;
    this.chantInputIndex = 0;
    this.chantLitRune = null;
    this.chantLitTimerMs = 0;
    this.audio.playSound(SoundId.MENU_SELECT);
  }

  private claimChantAndLeave(): void {
    const gained = this.chantBankedSanity;
    this.sanity = Math.min(100, this.sanity + gained);
    this.chantTraining += Math.max(1, this.chantRound);
    this.chantBankedSanity = 0;
    this.spawnBurst(AMOLED_CENTER, 110, COL.PURPLE_GLOW, 20);
    this.audio.playSound(SoundId.RITUAL_SUCCESS);
    this.audio.playSound(SoundId.VOICE_CHANT_WIN);
    this.showBanner(`MIND CALMED! +${gained} SAN`, COL.ABYSS_MINT, 1700);
    this.mode = GameMode.HOME;
  }

  private playChantTone(runeIdx: number): void {
    switch (runeIdx) {
      case 0: this.audio.playSound(SoundId.CHANT_TONE_A); break;
      case 1: this.audio.playSound(SoundId.CHANT_TONE_B); break;
      case 2: this.audio.playSound(SoundId.CHANT_TONE_C); break;
      case 3: this.audio.playSound(SoundId.CHANT_TONE_D); break;
      case 4: this.audio.playSound(SoundId.CHANT_TONE_E); break;
      default: this.audio.playSound(SoundId.CHANT_TONE_F); break;
    }
  }

  private submitChantRune(pressedIdx: number): void {
    if (this.chantPhase !== 'INPUT') return;
    if (pressedIdx < 0 || pressedIdx >= this.chantRuneCount) return;

    const expected = this.chantSeq[this.chantInputIndex];
    if (pressedIdx === expected) {
      this.chantLitRune = pressedIdx;
      this.chantLitTimerMs = 220;
      this.playChantTone(pressedIdx);
      this.chantInputIndex += 1;
      if (this.chantInputIndex >= this.chantSeq.length) {
        // Round cleared! Add +6 SAN to ritual bank and offer Leave/Claim vs Continue
        this.chantBankedSanity += 6;
        this.chantPhase = 'DECISION';
        this.chantLitRune = null;
        this.spawnBurst(AMOLED_CENTER, 116, COL.ABYSS_MINT, 14);
        this.audio.playSound(SoundId.RITUAL_SUCCESS);
      }
    } else {
      // Failure: lose all banked progress, -15 SAN overall, and 5m lockout (30s in Test mode)
      this.chantBankedSanity = 0;
      this.sanity = Math.max(0, this.sanity - 15);
      this.chantLockoutMs = this.pacingMode === PacingMode.REALTIME ? 5 * 60_000 : 30_000;
      this.spawnBurst(AMOLED_CENTER, 110, COL.CRIMSON_HOT, 18);
      this.audio.playSound(SoundId.ANGRY_ROAR);
      this.audio.playSound(SoundId.VOICE_CHANT_FAIL);
      const lockLabel = this.pacingMode === PacingMode.REALTIME ? '5M LOCK' : '30S LOCK';
      this.showBanner(`DISCORD! -15 SAN · ${lockLabel}`, COL.CRIMSON_HOT, 2200);
      this.mode = GameMode.HOME;
    }
  }

  private updateChant(dtMs: number): void {
    if (this.chantLitTimerMs > 0) {
      this.chantLitTimerMs = Math.max(0, this.chantLitTimerMs - dtMs);
      if (this.chantLitTimerMs === 0) this.chantLitRune = null;
    }
    if (this.chantPhase === 'SHOWING') {
      this.chantShowTimerMs -= dtMs;
      if (this.chantShowTimerMs <= 0) {
        if (this.chantShowIndex < this.chantSeq.length) {
          const { litMs, stepMs } = this.getChantTempoMs();
          const runeIdx = this.chantSeq[this.chantShowIndex];
          this.chantLitRune = runeIdx;
          this.chantLitTimerMs = litMs;
          this.playChantTone(runeIdx);
          this.chantShowIndex += 1;
          this.chantShowTimerMs = stepMs;
        } else {
          this.chantPhase = 'INPUT';
          this.chantInputIndex = 0;
        }
      }
      return;
    }

    if (this.chantPhase === 'DECISION') {
      if (this.justPressed[ButtonId.A]) {
        this.claimChantAndLeave();
      } else if (this.justPressed[ButtonId.B] || this.justPressed[ButtonId.C]) {
        this.continueChantNextRound();
      }
      return;
    }

    // Silent keyboard shortcuts for testing (maps A/B/C/L/R to runes 0..4)
    if (this.justPressed[ButtonId.A]) this.submitChantRune(0);
    else if (this.justPressed[ButtonId.B]) this.submitChantRune(1);
    else if (this.justPressed[ButtonId.C]) this.submitChantRune(2);
    else if (this.justPressed[ButtonId.L] && this.chantRuneCount >= 4) this.submitChantRune(3);
    else if (this.justPressed[ButtonId.R] && this.chantRuneCount >= 5) this.submitChantRune(4);
  }

  // --------------------------------------------------------------------------
  // LAST-CHANCE SANITY SAVER: GIANT ELDRITCH EYE -> FULL-COLOR E1M1 DOOM
  // --------------------------------------------------------------------------
  private startEyeTakeover(): void {
    this.mode = GameMode.EYE_TAKEOVER;
    this.eyeIntroTimerMs = 0;
    this.displayInverted = false;
    this.displayContrast = 1.0;
    this.displayFlashWhite = false;
    this.vibrateIntensity = 0.85;
    this.audio.playSound(SoundId.EYE_TAKEOVER);
    this.audio.playSound(SoundId.VOICE_EYE_DEFEND);
  }

  private updateEyeTakeover(dtMs: number): void {
    this.eyeIntroTimerMs += dtMs;
    if (this.eyeIntroTimerMs > 1200) {
      this.vibrateIntensity = 0.25;
    }
    if (this.eyeIntroTimerMs >= 2200) {
      this.vibrateIntensity = 0;
      this.enterDoomDefense();
    }
  }

  private createDoomEnemy(type: DoomEnemyType, x: number, y: number): DoomEnemy {
    const maxHp = type === 'BOSS' ? 18 : type === 'WRAITH' ? 4 : type === 'IMP' ? 3 : 2;
    return {
      type,
      x,
      y,
      hp: maxHp,
      maxHp,
      alive: true,
      hurtTimer: 0,
      fireCooldown: type === 'BOSS' ? 1600 : type === 'STALKER' ? 900 : 1400 + this.randInt(1100),
      telegraphMs: 0,
      chargeMs: 0,
      attackCycle: 0,
    };
  }

  private isOpenFloorCell(mx: number, my: number): boolean {
    if (my < 0 || my >= this.doomMap.length || mx < 0 || mx >= this.doomMap[0].length) return false;
    return this.doomMap[my][mx] === 0;
  }

  private canEnemyOccupy(x: number, y: number): boolean {
    const r = 0.22;
    return (
      !this.isMapSolid(Math.floor(x - r), Math.floor(y - r)) &&
      !this.isMapSolid(Math.floor(x + r), Math.floor(y - r)) &&
      !this.isMapSolid(Math.floor(x - r), Math.floor(y + r)) &&
      !this.isMapSolid(Math.floor(x + r), Math.floor(y + r))
    );
  }

  // --------------------------------------------------------------------------
  // ESP32-FRIENDLY 12x12 PROCEDURAL MULTI-ROOM SANCTUM GENERATOR (144 BYTES)
  // --------------------------------------------------------------------------
  private isValidDoorSite(grid: number[][], x: number, y: number): boolean {
    if (x <= 1 || x >= DOOM_MAP_SIZE - 2 || y <= 1 || y >= DOOM_MAP_SIZE - 2) return false;
    const n = grid[y - 1][x];
    const s = grid[y + 1][x];
    const w = grid[y][x - 1];
    const e = grid[y][x + 1];
    const horizWall = (w === 1 || w === 2) && (e === 1 || e === 2) && n === 0 && s === 0;
    const vertWall = (n === 1 || n === 2) && (s === 1 || s === 2) && w === 0 && e === 0;
    return horizWall || vertWall;
  }

  private carveFramedOpening(grid: number[][], x: number, y: number, preferDoor: boolean): void {
    if (x <= 0 || x >= DOOM_MAP_SIZE - 1 || y <= 0 || y >= DOOM_MAP_SIZE - 1) return;
    if (preferDoor && this.isValidDoorSite(grid, x, y)) {
      grid[y][x] = 3; // Sliding sanctum door
    } else {
      grid[y][x] = 0; // Open archway
    }
  }

  private ensureDoomMapConnected(grid: number[][]): void {
    const N = DOOM_MAP_SIZE;
    const visited = new Uint8Array(N * N);
    const queue = new Uint8Array(N * N);

    for (let pass = 0; pass < 16; pass++) {
      visited.fill(0);
      let startIdx = -1;
      for (let y = 1; y < N - 1 && startIdx < 0; y++) {
        for (let x = 1; x < N - 1; x++) {
          if (grid[y][x] === 0) {
            startIdx = y * N + x;
            break;
          }
        }
      }
      if (startIdx < 0) return;

      let head = 0;
      let tail = 0;
      visited[startIdx] = 1;
      queue[tail++] = startIdx;

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % N;
        const cy = (cur / N) | 0;
        const dirs: ReadonlyArray<[number, number]> = [
          [cx + 1, cy],
          [cx - 1, cy],
          [cx, cy + 1],
          [cx, cy - 1],
        ];
        for (const [nx, ny] of dirs) {
          if (nx <= 0 || nx >= N - 1 || ny <= 0 || ny >= N - 1) continue;
          const nIdx = ny * N + nx;
          if (visited[nIdx]) continue;
          const cell = grid[ny][nx];
          if (cell === 0 || cell === 3) {
            visited[nIdx] = 1;
            queue[tail++] = nIdx;
          }
        }
      }

      // Check for any unvisited floor tile
      let hasUnvisited = false;
      for (let y = 1; y < N - 1 && !hasUnvisited; y++) {
        for (let x = 1; x < N - 1; x++) {
          if (grid[y][x] === 0 && !visited[y * N + x]) {
            hasUnvisited = true;
            break;
          }
        }
      }
      if (!hasUnvisited) return;

      // Punch a clean doorway in a wall separating visited & unvisited floor regions
      let punched = false;
      for (let y = 1; y < N - 1 && !punched; y++) {
        for (let x = 1; x < N - 1 && !punched; x++) {
          if (grid[y][x] !== 1 && grid[y][x] !== 2) continue;
          const nsBridge =
            grid[y - 1][x] === 0 &&
            grid[y + 1][x] === 0 &&
            visited[(y - 1) * N + x] !== visited[(y + 1) * N + x];
          const ewBridge =
            grid[y][x - 1] === 0 &&
            grid[y][x + 1] === 0 &&
            visited[y * N + (x - 1)] !== visited[y * N + (x + 1)];
          if (nsBridge || ewBridge) {
            this.carveFramedOpening(grid, x, y, true);
            punched = true;
          }
        }
      }

      // Fallback: clear an interior wall neighbor of an unvisited floor tile
      if (!punched) {
        for (let y = 2; y < N - 2 && !punched; y++) {
          for (let x = 2; x < N - 2 && !punched; x++) {
            if (grid[y][x] === 0 && !visited[y * N + x]) {
              const stepX = x < N / 2 ? x + 1 : x - 1;
              if (grid[y][stepX] === 1 || grid[y][stepX] === 2) {
                grid[y][stepX] = 0;
                punched = true;
              }
            }
          }
        }
      }
    }
  }

  private generateProceduralDoomMap(): number[][] {
    const N = DOOM_MAP_SIZE;
    let grid: number[][] = Array.from({ length: N }, (_, y) =>
      Array.from({ length: N }, (_, x) => {
        if (x === 0 || x === N - 1 || y === 0 || y === N - 1) {
          return (x + y * 3 + this.randInt(4)) % 4 === 0 ? 2 : 1;
        }
        return 0;
      }),
    );

    const archetype = this.randInt(4);

    if (archetype === 0) {
      // Archetype 0: Grand Central Hall + 4 Walled Side Chambers with Sanctum Doors
      const topWallY = 3 + this.randInt(2); // 3 or 4
      const botWallY = 7 + this.randInt(2); // 7 or 8
      const northDivX = 4 + this.randInt(4); // 4..7
      const southDivX = 4 + this.randInt(4); // 4..7

      for (let x = 1; x < N - 1; x++) {
        grid[topWallY][x] = 1;
        grid[botWallY][x] = 1;
      }
      for (let y = 1; y < topWallY; y++) grid[y][northDivX] = 1;
      for (let y = botWallY + 1; y < N - 1; y++) grid[y][southDivX] = 1;

      // Doors into all 4 side chambers + optional inter-chamber side doors
      this.carveFramedOpening(grid, Math.max(2, Math.min(northDivX - 1, 1 + this.randInt(northDivX - 1))), topWallY, true);
      this.carveFramedOpening(grid, Math.min(N - 3, northDivX + 1 + this.randInt(Math.max(1, N - 2 - northDivX))), topWallY, true);
      this.carveFramedOpening(grid, Math.max(2, Math.min(southDivX - 1, 1 + this.randInt(southDivX - 1))), botWallY, true);
      this.carveFramedOpening(grid, Math.min(N - 3, southDivX + 1 + this.randInt(Math.max(1, N - 2 - southDivX))), botWallY, true);
      if (topWallY >= 3) this.carveFramedOpening(grid, northDivX, 1 + this.randInt(topWallY - 1), this.randFloat() < 0.7);
      if (N - 2 - botWallY >= 2) this.carveFramedOpening(grid, southDivX, botWallY + 1 + this.randInt(N - 2 - botWallY), this.randFloat() < 0.7);
    } else if (archetype === 1) {
      // Archetype 1: Quad-Vault Crossroads (4 distinct vaults linked by a central plaza & doors)
      const vx = 5 + this.randInt(2); // 5 or 6
      const hy = 5 + this.randInt(2); // 5 or 6
      for (let i = 1; i < N - 1; i++) {
        grid[hy][i] = 1;
        grid[i][vx] = 1;
      }
      // Open a central crossroads plaza or door hub
      if (this.randFloat() < 0.65) {
        grid[hy][vx] = 0;
        grid[hy - 1][vx] = 0;
        grid[hy + 1][vx] = 0;
        grid[hy][vx - 1] = 0;
        grid[hy][vx + 1] = 0;
      }
      // Framed sanctum doors connecting each vault arm
      this.carveFramedOpening(grid, 2 + this.randInt(Math.max(1, vx - 3)), hy, true);
      this.carveFramedOpening(grid, vx + 2 + this.randInt(Math.max(1, N - vx - 4)), hy, true);
      this.carveFramedOpening(grid, vx, 2 + this.randInt(Math.max(1, hy - 3)), true);
      this.carveFramedOpening(grid, vx, hy + 2 + this.randInt(Math.max(1, N - hy - 4)), true);
    } else if (archetype === 2) {
      // Archetype 2: Twin Longitudinal Galleries + Flanking Sanctum Alcoves
      const wx = 3 + this.randInt(2); // 3 or 4
      const ex = 7 + this.randInt(2); // 7 or 8
      const westSplitY = 4 + this.randInt(4); // 4..7
      const eastSplitY = 4 + this.randInt(4); // 4..7

      for (let y = 1; y < N - 1; y++) {
        grid[y][wx] = 1;
        grid[y][ex] = 1;
      }
      for (let x = 1; x < wx; x++) grid[westSplitY][x] = 1;
      for (let x = ex + 1; x < N - 1; x++) grid[eastSplitY][x] = 1;

      // Doors from each alcove into the central nave
      this.carveFramedOpening(grid, wx, 1 + this.randInt(Math.max(1, westSplitY - 1)), true);
      this.carveFramedOpening(grid, wx, westSplitY + 1 + this.randInt(Math.max(1, N - 2 - westSplitY)), true);
      this.carveFramedOpening(grid, ex, 1 + this.randInt(Math.max(1, eastSplitY - 1)), true);
      this.carveFramedOpening(grid, ex, eastSplitY + 1 + this.randInt(Math.max(1, N - 2 - eastSplitY)), true);
      // Optional doorway between north/south alcoves
      if (wx >= 3) this.carveFramedOpening(grid, 1 + this.randInt(wx - 1), westSplitY, this.randFloat() < 0.65);
      if (N - 2 - ex >= 2) this.carveFramedOpening(grid, ex + 1 + this.randInt(N - 2 - ex), eastSplitY, this.randFloat() < 0.65);
    } else {
      // Archetype 3: Walled Inner Shrine surrounded by a Perimeter Cloister
      const x0 = 3 + this.randInt(2); // 3 or 4
      const x1 = 7 + this.randInt(2); // 7 or 8
      const y0 = 3 + this.randInt(2); // 3 or 4
      const y1 = 7 + this.randInt(2); // 7 or 8

      for (let x = x0; x <= x1; x++) {
        grid[y0][x] = 1;
        grid[y1][x] = 1;
      }
      for (let y = y0; y <= y1; y++) {
        grid[y][x0] = 1;
        grid[y][x1] = 1;
      }

      // Carve 3-4 framed sanctum doors into the inner shrine
      const midX = x0 + 1 + this.randInt(Math.max(1, x1 - x0 - 1));
      const midX2 = x0 + 1 + this.randInt(Math.max(1, x1 - x0 - 1));
      const midY = y0 + 1 + this.randInt(Math.max(1, y1 - y0 - 1));
      const midY2 = y0 + 1 + this.randInt(Math.max(1, y1 - y0 - 1));
      this.carveFramedOpening(grid, midX, y0, true);
      this.carveFramedOpening(grid, midX2, y1, true);
      this.carveFramedOpening(grid, x0, midY, true);
      this.carveFramedOpening(grid, x1, midY2, this.randFloat() < 0.7);

      // Add 1-2 perimeter cloister baffle walls with doors for flanking variety
      if (this.randFloat() < 0.75) {
        const bx = this.randFloat() < 0.5 ? 2 : N - 3;
        const by = 5 + this.randInt(2);
        grid[by][bx] = 1;
        grid[by][bx === 2 ? 1 : N - 2] = 3;
      }
    }

    // Random transpose + horizontal/vertical mirroring for huge layout variety
    if (this.randFloat() < 0.5) {
      grid = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => grid[x][y]));
    }
    if (this.randFloat() < 0.5) {
      for (let y = 0; y < N; y++) grid[y].reverse();
    }
    if (this.randFloat() < 0.5) {
      grid.reverse();
    }

    // Add runic wall accents (2) on interior masonry walls for 3D visual landmarks
    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        if (grid[y][x] === 1 && this.randFloat() < 0.24) {
          grid[y][x] = 2;
        }
      }
    }

    // Place 2-4 runic cover pillars strictly inside 3x3 open floor buffers (never blocking doors)
    const pillarSpots: Array<[number, number]> = [];
    for (let y = 2; y < N - 2; y++) {
      for (let x = 2; x < N - 2; x++) {
        let clear3x3 = true;
        for (let dy = -1; dy <= 1 && clear3x3; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (grid[y + dy][x + dx] !== 0) {
              clear3x3 = false;
              break;
            }
          }
        }
        if (clear3x3) pillarSpots.push([x, y]);
      }
    }
    // Fisher-Yates shuffle with portable PRNG
    for (let i = pillarSpots.length - 1; i > 0; i--) {
      const j = this.randInt(i + 1);
      const tmp = pillarSpots[i];
      pillarSpots[i] = pillarSpots[j];
      pillarSpots[j] = tmp;
    }
    const targetPillars = 2 + this.randInt(3); // 2..4 cover pillars
    const placedPillars: Array<[number, number]> = [];
    for (const [px, py] of pillarSpots) {
      if (placedPillars.length >= targetPillars) break;
      const tooClose = placedPillars.some(([ox, oy]) => Math.hypot(px - ox, py - oy) < 2.6);
      if (tooClose) continue;
      grid[py][px] = 2;
      placedPillars.push([px, py]);
    }

    // Verify every single open floor tile is reachable via 144-byte BFS
    this.ensureDoomMapConnected(grid);

    // Strip any stray door tile that lost its opposing wall framing after BFS bridging
    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        if (grid[y][x] === 3 && !this.isValidDoorSite(grid, x, y)) {
          grid[y][x] = 0;
        }
      }
    }

    return grid;
  }

  private chooseProceduralPlayerSpawn(): { x: number; y: number; angle: number } {
    const N = DOOM_MAP_SIZE;
    const dirs: ReadonlyArray<[number, number, number]> = [
      [1, 0, 0],
      [0, 1, Math.PI * 0.5],
      [-1, 0, Math.PI],
      [0, -1, -Math.PI * 0.5],
    ];
    const candidates: Array<{ x: number; y: number; angle: number; score: number }> = [];

    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        if (!this.isOpenFloorCell(x, y)) continue;
        let openAdj = 0;
        let bestSight = 0;
        let bestAngle = 0;
        for (const [dx, dy, ang] of dirs) {
          if (this.isOpenFloorCell(x + dx, y + dy)) openAdj++;
          let dist = 0;
          let tx = x + dx;
          let ty = y + dy;
          while (tx > 0 && tx < N - 1 && ty > 0 && ty < N - 1 && this.isOpenFloorCell(tx, ty)) {
            dist++;
            tx += dx;
            ty += dy;
          }
          if (dist > bestSight) {
            bestSight = dist;
            bestAngle = ang;
          }
        }
        if (openAdj >= 2 && bestSight >= 2) {
          // Slightly favor spacious starting alcoves with long forward sightlines
          const score = bestSight * 3 + openAdj * 2 + this.randFloat() * 2.5;
          candidates.push({ x: x + 0.5, y: y + 0.5, angle: bestAngle, score });
        }
      }
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => b.score - a.score);
      const pickPool = Math.min(6, candidates.length);
      const chosen = candidates[this.randInt(pickPool)];
      return { x: chosen.x, y: chosen.y, angle: chosen.angle };
    }

    // Guaranteed fallback on any open floor cell
    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        if (this.isOpenFloorCell(x, y)) {
          return { x: x + 0.5, y: y + 0.5, angle: 0 };
        }
      }
    }
    return { x: 1.5, y: 5.5, angle: 0 };
  }

  private pickProceduralFloorCell(
    quadrantPref: number,
    avoid: ReadonlyArray<[number, number]>,
    minDistAvoid: number,
    minDistPlayer: number,
  ): [number, number] {
    const N = DOOM_MAP_SIZE;
    const half = N * 0.5;
    const matchesQuad = (mx: number, my: number): boolean => {
      if (quadrantPref < 0) return true;
      const east = mx + 0.5 >= half;
      const south = my + 0.5 >= half;
      const q = (south ? 2 : 0) + (east ? 1 : 0);
      return q === quadrantPref;
    };

    const collect = (strictQuad: boolean, minP: number, minA: number): Array<[number, number]> => {
      const out: Array<[number, number]> = [];
      for (let my = 1; my < N - 1; my++) {
        for (let mx = 1; mx < N - 1; mx++) {
          if (!this.isOpenFloorCell(mx, my)) continue;
          if (strictQuad && !matchesQuad(mx, my)) continue;
          const cx = mx + 0.5;
          const cy = my + 0.5;
          if (Math.hypot(cx - this.playerX, cy - this.playerY) < minP) continue;
          let clash = false;
          for (const [ax, ay] of avoid) {
            if (Math.hypot(cx - ax, cy - ay) < minA) {
              clash = true;
              break;
            }
          }
          if (!clash) out.push([cx, cy]);
        }
      }
      return out;
    };

    const tiers: ReadonlyArray<[boolean, number, number]> = [
      [true, minDistPlayer, minDistAvoid],
      [false, minDistPlayer, minDistAvoid],
      [false, Math.max(1.5, minDistPlayer * 0.6), Math.max(0.9, minDistAvoid * 0.6)],
      [false, 0.8, 0.0],
    ];

    for (const [sq, mp, ma] of tiers) {
      const pool = collect(sq, mp, ma);
      if (pool.length > 0) {
        return pool[this.randInt(pool.length)];
      }
    }
    return [this.playerX, this.playerY];
  }

  private pickSafeDoomSpawn(quadrantPref: number, used: Array<[number, number]>): [number, number] {
    const chosen = this.pickProceduralFloorCell(quadrantPref, used, 1.35, 3.0);
    used.push(chosen);
    return chosen;
  }

  private ensureDoomPickup(kind: DoomPickupKind, preferredQuad: number): void {
    const existing = this.doomPickups.find((p) => p.active && p.kind === kind);
    if (existing) return;
    const avoid: Array<[number, number]> = this.doomPickups
      .filter((p) => p.active)
      .map((p) => [p.x, p.y]);
    const [x, y] = this.pickProceduralFloorCell(preferredQuad, avoid, 2.2, 2.0);
    this.doomPickups.push({ kind, x, y, active: true });
  }

  private spawnDoomWave(wave: number, silent = false): void {
    this.doomEnemies = [];
    const used: Array<[number, number]> = [];
    const spawn = (type: DoomEnemyType, quadrantPref = -1) => {
      const [sx, sy] = this.pickSafeDoomSpawn(quadrantPref, used);
      this.doomEnemies.push(this.createDoomEnemy(type, sx, sy));
    };

    // Spread enemies across opposite quadrants of the current procedural sanctum
    const playerQuad = (this.playerY >= DOOM_MAP_SIZE * 0.5 ? 2 : 0) + (this.playerX >= DOOM_MAP_SIZE * 0.5 ? 1 : 0);
    const farQuad = playerQuad ^ 3;
    const flankA = playerQuad ^ 1;
    const flankB = playerQuad ^ 2;

    if (wave === 1) {
      spawn('STALKER', flankA);
      spawn('STALKER', flankB);
      spawn('IMP', farQuad);
      spawn('IMP', -1);
      if (!silent) {
        this.showBanner('WAVE 1/4 · WHISPERS', COL.CRIMSON_HOT, 1600);
      }
    } else if (wave === 2) {
      spawn('STALKER', flankA);
      spawn('STALKER', farQuad);
      spawn('IMP', flankB);
      spawn('IMP', farQuad);
      spawn('WRAITH', -1);
      this.ensureDoomPickup('MEDKIT', flankA);
      this.ensureDoomPickup('CELLS', farQuad);
      if (!silent) {
        this.showBanner('WAVE 2/4 · BREACH!', COL.ORANGE, 1700);
      }
    } else if (wave === 3) {
      spawn('STALKER', flankA);
      spawn('STALKER', flankB);
      spawn('IMP', farQuad);
      spawn('IMP', -1);
      spawn('WRAITH', farQuad);
      spawn('WRAITH', flankB);
      this.ensureDoomPickup('MEDKIT', flankB);
      this.ensureDoomPickup('CELLS', flankA);
      this.ensureDoomPickup('OVERCHARGE', farQuad);
      if (!silent) {
        this.showBanner('WAVE 3/4 · TIDE OF MADNESS', COL.PURPLE_GLOW, 1700);
      }
    } else {
      // Wave 4: Nightmare Boss — The Abyssal Overmind + 2 Void Stalker escorts
      spawn('BOSS', farQuad);
      spawn('STALKER', flankA);
      spawn('STALKER', flankB);
      this.ensureDoomPickup('MEDKIT', flankA);
      this.ensureDoomPickup('CELLS', flankB);
      this.ensureDoomPickup('OVERCHARGE', farQuad);
      if (!silent) {
        this.audio.playSound(SoundId.DOOM_BOSS_ROAR);
        this.audio.playSound(SoundId.VOICE_DOOM_BOSS);
        this.showBanner('BOSS: ABYSSAL OVERMIND!', COL.CRIMSON_HOT, 2200);
      }
    }
  }

  private resetDoomWorld(silent = false): void {
    this.doomMap = this.generateProceduralDoomMap();
    const spawnPose = this.chooseProceduralPlayerSpawn();
    this.playerX = spawnPose.x;
    this.playerY = spawnPose.y;
    this.playerAngle = spawnPose.angle;
    this.playerWalkPhase = 0;
    this.doomKills = 0;
    this.doomWave = 1;
    this.doomWavePauseMs = 0;
    this.doomWeapon = 'SCATTER';
    this.doomPlasmaCells = 12;
    this.doomOverchargeMs = 0;
    this.doomPickupFlashMs = 0;
    this.doomPsychicGlitchMs = 0;
    this.doomRecoilMs = 0;
    this.doomMuzzleMs = 0;
    this.doomMuzzleWeapon = 'SCATTER';
    this.doomHurtFlashMs = 0;
    this.doomKillVoiceCooldownMs = 0;
    this.defenseElapsedMs = 0;
    this.defenseHp = 100;
    this.doomProjectiles = [];
    this.doomHitIndicators = [];
    this.doomPickups = [];

    // Distribute 4 pickups dynamically across the 4 quadrants of the new procedural sanctum
    const pickupPlan: ReadonlyArray<[DoomPickupKind, number]> = [
      ['MEDKIT', 0],
      ['CELLS', 1],
      ['CELLS', 2],
      ['OVERCHARGE', 3],
    ];
    const pickupUsed: Array<[number, number]> = [];
    for (const [kind, quad] of pickupPlan) {
      const [px, py] = this.pickProceduralFloorCell(quad, pickupUsed, 2.4, 2.0);
      pickupUsed.push([px, py]);
      this.doomPickups.push({ kind, x: px, y: py, active: true });
    }

    this.touchStartedInDoomViewport = false;
    this.spawnDoomWave(1, silent);
  }

  private enterDoomDefense(): void {
    // Mix runtime entropy into portable xorshift32 so every run generates a fresh sanctum
    this.rngState =
      ((this.rngState ^ Math.floor(this.elapsedMs * 31) ^ (this.cultistNumber * 0x9e3779b9)) >>> 0) ||
      0x5f3759df;
    this.resetDoomWorld(true);
    this.mode = GameMode.DOOM_TOME;
    this.audio.playSound(SoundId.TOME_UNLOCK);
    this.showBanner('WAVE 1/4 · DEFEND MIND!', COL.CRIMSON_HOT, 1800);
  }

  private tryBailOutDoomDefense(): void {
    if (this.doomWave < 2) {
      this.showBanner('CLEAR WAVE 1 TO FLEE!', COL.ORANGE, 1200);
      this.audio.playSound(SoundId.TOME_LOCKED);
      return;
    }
    this.completeDoomDefense('FLEE_ESCAPE');
  }

  private completeDoomDefense(outcome: 'BOSS_VICTORY' | 'FLEE_ESCAPE' | 'COMBAT_DEFEAT'): void {
    this.activeHex = ActiveHex.NONE;
    this.displayInverted = false;
    this.defenseCooldownMs = 45_000;
    this.touchStartedInDoomViewport = false;
    this.mode = GameMode.HOME;

    if (outcome === 'BOSS_VICTORY') {
      this.sanity = Math.min(100, Math.max(50, this.sanity + 70));
      this.blightLevel = Math.max(0, this.blightLevel - 1);
      this.audio.playSound(SoundId.RITUAL_SUCCESS);
      this.audio.playSound(SoundId.VOICE_DOOM_SURVIVE_HIGH);
      this.showBanner('OVERMIND SLAIN! +70% SAN', COL.ABYSS_MINT, 2600);
      return;
    }

    if (outcome === 'COMBAT_DEFEAT') {
      // Combat defeat shakes Sanity (-15% with 5% minimum floor) instead of automatic pet loss
      this.sanity = Math.max(5, this.sanity - 15);
      this.audio.playSound(SoundId.RITUAL_FAIL);
      this.audio.playSound(SoundId.VOICE_DOOM_SURVIVE_LOW);
      this.showBanner('MIND SHAKEN! -15% SAN', COL.CRIMSON_HOT, 2500);
      return;
    }

    const wavesCleared = Math.max(1, this.doomWave - 1);
    const recovery = Math.min(45, 16 + wavesCleared * 8 + Math.min(12, this.doomKills));
    this.sanity = Math.min(100, Math.max(25, this.sanity + recovery));
    this.audio.playSound(SoundId.RITUAL_SUCCESS);
    this.audio.playSound(
      wavesCleared >= 3 ? SoundId.VOICE_DOOM_SURVIVE_HIGH : SoundId.VOICE_DOOM_SURVIVE_LOW,
    );
    this.showBanner(`ESCAPED W${wavesCleared}! +${recovery}% SAN`, COL.ABYSS_MINT, 2400);
  }

  private isMapSolid(mx: number, my: number): boolean {
    if (my < 0 || my >= this.doomMap.length || mx < 0 || mx >= this.doomMap[0].length) return true;
    const cell = this.doomMap[my][mx];
    return cell === 1 || cell === 2 || cell === 3;
  }

  private autoOpenNearbyDoomDoors(): void {
    const px = Math.floor(this.playerX);
    const py = Math.floor(this.playerY);
    for (let my = py - 2; my <= py + 2; my++) {
      if (my < 0 || my >= this.doomMap.length) continue;
      for (let mx = px - 2; mx <= px + 2; mx++) {
        if (mx < 0 || mx >= this.doomMap[0].length) continue;
        if (this.doomMap[my][mx] !== 3) continue;
        const dist = Math.hypot(mx + 0.5 - this.playerX, my + 0.5 - this.playerY);
        if (dist <= 1.05) {
          this.doomMap[my][mx] = 4;
          this.audio.playSound(SoundId.DOOM_DOOR);
          this.showBanner('SANCTUM DOOR OPENED', COL.PURPLE_GLOW, 900);
        }
      }
    }
  }

  private findDoomAimAssistTarget(maxDist = 8.2): { enemy: DoomEnemy; angleDiff: number; dist: number } | null {
    let best: { enemy: DoomEnemy; angleDiff: number; dist: number } | null = null;
    let bestScore = Infinity;

    for (const enemy of this.doomEnemies) {
      if (!enemy.alive) continue;
      const dx = enemy.x - this.playerX;
      const dy = enemy.y - this.playerY;
      const dist = Math.hypot(dx, dy);
      if (dist > maxDist || dist < 0.15) continue;

      let angleDiff = Math.atan2(dy, dx) - this.playerAngle;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;

      const assistCone = enemy.type === 'BOSS' ? 0.34 : 0.28;
      if (Math.abs(angleDiff) < assistCone && this.hasLineOfSight(this.playerX, this.playerY, enemy.x, enemy.y)) {
        const score = Math.abs(angleDiff) * 3.0 + dist * 0.12;
        if (score < bestScore) {
          bestScore = score;
          best = { enemy, angleDiff, dist };
        }
      }
    }
    return best;
  }

  private handleEnemyKilled(enemy: DoomEnemy): void {
    enemy.alive = false;
    this.doomKills += 1;

    if (enemy.type === 'BOSS') {
      for (const other of this.doomEnemies) {
        other.alive = false;
      }
      this.doomProjectiles = [];
      this.completeDoomDefense('BOSS_VICTORY');
      return;
    }

    if (this.doomKillVoiceCooldownMs <= 0) {
      this.doomKillVoiceCooldownMs = 4500;
      this.audio.playSound(SoundId.VOICE_DOOM_KILL);
    }

    // Tactical enemy loot drops (Medkit or Eldritch Cells)
    const roll = this.randInt(100);
    if (enemy.type === 'WRAITH' && roll < 55) {
      this.doomPickups.push({
        kind: this.defenseHp < 70 && roll < 30 ? 'MEDKIT' : 'CELLS',
        x: enemy.x,
        y: enemy.y,
        active: true,
      });
    } else if (enemy.type === 'IMP' && this.doomPlasmaCells < 18 && roll < 38) {
      this.doomPickups.push({ kind: 'CELLS', x: enemy.x, y: enemy.y, active: true });
    } else if (enemy.type === 'STALKER' && this.defenseHp < 65 && roll < 28) {
      this.doomPickups.push({ kind: 'MEDKIT', x: enemy.x, y: enemy.y, active: true });
    }
  }

  private updateDoomDefense(dtMs: number): void {
    const dtSec = dtMs / 1000;
    this.defenseElapsedMs += dtMs;

    if (this.doomRecoilMs > 0) this.doomRecoilMs = Math.max(0, this.doomRecoilMs - dtMs);
    if (this.doomMuzzleMs > 0) this.doomMuzzleMs = Math.max(0, this.doomMuzzleMs - dtMs);
    if (this.doomHurtFlashMs > 0) this.doomHurtFlashMs = Math.max(0, this.doomHurtFlashMs - dtMs);
    if (this.doomOverchargeMs > 0) this.doomOverchargeMs = Math.max(0, this.doomOverchargeMs - dtMs);
    if (this.doomPickupFlashMs > 0) this.doomPickupFlashMs = Math.max(0, this.doomPickupFlashMs - dtMs);
    if (this.doomPsychicGlitchMs > 0) this.doomPsychicGlitchMs = Math.max(0, this.doomPsychicGlitchMs - dtMs);
    if (this.doomKillVoiceCooldownMs > 0) {
      this.doomKillVoiceCooldownMs = Math.max(0, this.doomKillVoiceCooldownMs - dtMs);
    }

    for (let i = this.doomHitIndicators.length - 1; i >= 0; i--) {
      this.doomHitIndicators[i].timerMs -= dtMs;
      if (this.doomHitIndicators[i].timerMs <= 0) {
        this.doomHitIndicators.splice(i, 1);
      }
    }

    if (this.logicalHeld[ButtonId.A] && this.logicalHeld[ButtonId.C]) {
      if (!this.exitComboLock) {
        this.exitComboLock = true;
        this.tryBailOutDoomDefense();
        return;
      }
    } else {
      this.exitComboLock = false;
    }

    // Keyboard / optional physical button turning
    const rotSpeed = 2.45;
    if (this.logicalHeld[ButtonId.A]) this.playerAngle -= rotSpeed * dtSec;
    if (this.logicalHeld[ButtonId.C]) this.playerAngle += rotSpeed * dtSec;

    // 1-Thumb Virtual Analog Steering & Forward/Backward Movement (anywhere in y < 182)
    let moveStep = 0;
    if (this.touchActive && this.touchStartedInDoomViewport) {
      const dragDx = this.touchLastX - this.touchStartX;
      const dragDy = this.touchLastY - this.touchStartY;

      // Proportional horizontal turn velocity: gentle fine-aiming with controlled wider turns
      if (Math.abs(dragDx) >= 4) {
        const clampedX = Math.max(-1.65, Math.min(1.65, dragDx / 32));
        this.playerAngle += clampedX * 2.65 * dtSec;
      }

      // Gentle Smart Crosshair Assist magnetism during slow fine-aiming drags
      if (Math.abs(dragDx) < 18) {
        const locked = this.findDoomAimAssistTarget(8.2);
        if (locked && Math.abs(locked.angleDiff) > 0.015) {
          const pull = Math.min(Math.abs(locked.angleDiff), 1.05 * dtSec);
          this.playerAngle += Math.sign(locked.angleDiff) * pull;
        }
      }

      // Vertical drag: push up (dy < -10) walks forward; pull down (dy > 14) steps backward
      if (dragDy < -10) {
        const fwdStrength = Math.min(1.0, (-dragDy - 10) / 30);
        moveStep = fwdStrength * 2.85 * dtSec;
      } else if (dragDy > 14) {
        const backStrength = Math.min(1.0, (dragDy - 14) / 30);
        moveStep = -backStrength * 2.1 * dtSec;
      }
    }

    if (this.logicalHeld[ButtonId.L]) {
      moveStep = 2.75 * dtSec;
    }

    if (moveStep !== 0) {
      const dx = Math.cos(this.playerAngle) * moveStep;
      const dy = Math.sin(this.playerAngle) * moveStep;
      const margin = 0.24;
      const sidePad = 0.14;
      const nextX = this.playerX + dx;
      const nextY = this.playerY + dy;
      if (
        !this.isMapSolid(Math.floor(nextX + Math.sign(dx) * margin), Math.floor(this.playerY - sidePad)) &&
        !this.isMapSolid(Math.floor(nextX + Math.sign(dx) * margin), Math.floor(this.playerY + sidePad))
      ) {
        this.playerX = nextX;
      }
      if (
        !this.isMapSolid(Math.floor(this.playerX - sidePad), Math.floor(nextY + Math.sign(dy) * margin)) &&
        !this.isMapSolid(Math.floor(this.playerX + sidePad), Math.floor(nextY + Math.sign(dy) * margin))
      ) {
        this.playerY = nextY;
      }
      this.playerWalkPhase += Math.abs(moveStep) * 3.3;
    }

    // Automatically slide open closed sanctum doors when approaching within 1.05 tiles
    this.autoOpenNearbyDoomDoors();

    // Keep ButtonId.B (Enter/ArrowDown) and Spacebar (ButtonId.R) firing intact
    if ((this.justPressed[ButtonId.B] || this.justPressed[ButtonId.R]) && this.doomRecoilMs <= 0) {
      this.fireDoomWeapon();
    }

    // Auto-collect arena pickups on walkover
    for (const p of this.doomPickups) {
      if (!p.active) continue;
      if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < 0.62) {
        if (p.kind === 'MEDKIT') {
          if (this.defenseHp >= 100) continue;
          this.defenseHp = Math.min(100, this.defenseHp + 30);
          p.active = false;
          this.doomPickupFlashCol = COL.ABYSS_MINT;
          this.doomPickupFlashMs = 300;
          this.audio.playSound(SoundId.DOOM_PICKUP);
          this.showBanner('MIND MEDKIT +30 HP', COL.ABYSS_MINT, 1100);
        } else if (p.kind === 'CELLS') {
          if (this.doomPlasmaCells >= 30) continue;
          this.doomPlasmaCells = Math.min(30, this.doomPlasmaCells + 8);
          p.active = false;
          this.doomPickupFlashCol = COL.CYAN_GLOW;
          this.doomPickupFlashMs = 300;
          this.audio.playSound(SoundId.DOOM_PICKUP);
          this.showBanner('ELDRITCH CELLS +8', COL.CYAN_GLOW, 1100);
        } else {
          this.doomOverchargeMs = 8000;
          p.active = false;
          this.doomPickupFlashCol = COL.GOLD;
          this.doomPickupFlashMs = 380;
          this.audio.playSound(SoundId.DOOM_PICKUP);
          this.showBanner('OVERCHARGE! 2X DMG', COL.GOLD, 1300);
        }
      }
    }

    // Inter-wave breather before next wave spawns
    if (this.doomWavePauseMs > 0) {
      this.doomWavePauseMs = Math.max(0, this.doomWavePauseMs - dtMs);
      if (this.doomWavePauseMs === 0) {
        this.spawnDoomWave(this.doomWave);
      }
    }

    // Update all enemy archetypes
    let aliveCount = 0;
    for (const enemy of this.doomEnemies) {
      if (!enemy.alive) continue;
      aliveCount += 1;
      if (enemy.hurtTimer > 0) enemy.hurtTimer = Math.max(0, enemy.hurtTimer - dtMs);
      if (enemy.fireCooldown > 0) enemy.fireCooldown = Math.max(0, enemy.fireCooldown - dtMs);
      if (enemy.chargeMs > 0) enemy.chargeMs = Math.max(0, enemy.chargeMs - dtMs);

      const vx = this.playerX - enemy.x;
      const vy = this.playerY - enemy.y;
      const dist = Math.hypot(vx, vy) || 0.001;
      const dirX = vx / dist;
      const dirY = vy / dist;

      // Archetype movement logic
      let moveRate = 0;
      if (enemy.type === 'STALKER') {
        moveRate = dist > 0.78 && dist < 8.5 ? 1.12 : 0;
      } else if (enemy.type === 'IMP') {
        moveRate = dist > 1.3 && dist < 6.4 ? 0.54 : 0;
      } else if (enemy.type === 'WRAITH') {
        if (dist > 4.4 && dist < 8.5) moveRate = 0.56;
        else if (dist < 2.1) moveRate = -0.42; // floats backward to keep sniping range
      } else if (enemy.type === 'BOSS') {
        moveRate = enemy.chargeMs > 0 ? 1.48 : dist > 1.25 ? 0.44 : 0;
      }

      if (moveRate !== 0) {
        const step = moveRate * dtSec;
        const nx = enemy.x + dirX * step;
        const ny = enemy.y + dirY * step;
        if (this.canEnemyOccupy(nx, enemy.y)) enemy.x = nx;
        if (this.canEnemyOccupy(enemy.x, ny)) enemy.y = ny;
      }

      // Archetype attack logic
      if (enemy.type === 'STALKER') {
        if (dist <= 0.88 && enemy.fireCooldown <= 0) {
          this.damageDefenseHp(12, enemy.x, enemy.y);
          enemy.fireCooldown = 1100;
        }
      } else if (enemy.type === 'IMP') {
        if (dist <= 0.88 && enemy.fireCooldown <= 0) {
          this.damageDefenseHp(15, enemy.x, enemy.y);
          enemy.fireCooldown = 1400;
        } else if (
          dist > 1.1 &&
          dist < 6.2 &&
          enemy.fireCooldown <= 0 &&
          this.hasLineOfSight(enemy.x, enemy.y, this.playerX, this.playerY)
        ) {
          const speed = 2.3;
          this.doomProjectiles.push({
            kind: 'FIREBALL',
            x: enemy.x + dirX * 0.35,
            y: enemy.y + dirY * 0.35,
            vx: dirX * speed,
            vy: dirY * speed,
            damage: 16,
            fromPlayer: false,
            alive: true,
          });
          enemy.fireCooldown = 2100 + this.randInt(1100);
          this.audio.playSound(SoundId.DOOM_FIREBALL);
        }
      } else if (enemy.type === 'WRAITH') {
        if (
          dist > 1.2 &&
          dist < 7.8 &&
          enemy.fireCooldown <= 0 &&
          this.hasLineOfSight(enemy.x, enemy.y, this.playerX, this.playerY)
        ) {
          const speed = 3.15;
          this.doomProjectiles.push({
            kind: 'PSYCHIC',
            x: enemy.x + dirX * 0.35,
            y: enemy.y + dirY * 0.35,
            vx: dirX * speed,
            vy: dirY * speed,
            damage: 18,
            fromPlayer: false,
            alive: true,
          });
          enemy.fireCooldown = 2250 + this.randInt(1000);
          this.audio.playSound(SoundId.DOOM_PLASMA);
        }
      } else if (enemy.type === 'BOSS') {
        if (dist <= 0.98 && enemy.fireCooldown <= 0) {
          this.damageDefenseHp(22, enemy.x, enemy.y);
          enemy.fireCooldown = 1350;
          enemy.chargeMs = 0;
        } else if (enemy.telegraphMs > 0) {
          enemy.telegraphMs -= dtMs;
          if (enemy.telegraphMs <= 0) {
            enemy.attackCycle += 1;
            const enraged = enemy.hp <= enemy.maxHp * 0.5;
            if (enraged && enemy.attackCycle % 2 === 0) {
              // Telegraphed Crimson Surge + center orb
              enemy.chargeMs = 950;
              const speed = 2.75;
              this.doomProjectiles.push({
                kind: 'BOSS_ORB',
                x: enemy.x + dirX * 0.4,
                y: enemy.y + dirY * 0.4,
                vx: dirX * speed,
                vy: dirY * speed,
                damage: 18,
                fromPlayer: false,
                alive: true,
              });
              this.audio.playSound(SoundId.DOOM_BOSS_ROAR);
            } else {
              // 3-way Eldritch Fan Volley
              const baseAngle = Math.atan2(dirY, dirX);
              const speed = 2.55;
              for (const offset of [-0.24, 0, 0.24]) {
                const a = baseAngle + offset;
                this.doomProjectiles.push({
                  kind: 'BOSS_ORB',
                  x: enemy.x + Math.cos(a) * 0.4,
                  y: enemy.y + Math.sin(a) * 0.4,
                  vx: Math.cos(a) * speed,
                  vy: Math.sin(a) * speed,
                  damage: 16,
                  fromPlayer: false,
                  alive: true,
                });
              }
              this.audio.playSound(SoundId.DOOM_FIREBALL);
            }
            enemy.fireCooldown = enraged ? 1850 : 2300;
          }
        } else if (
          enemy.fireCooldown <= 0 &&
          dist < 8.5 &&
          this.hasLineOfSight(enemy.x, enemy.y, this.playerX, this.playerY)
        ) {
          enemy.telegraphMs = 520;
        }
      }
    }

    // Update projectiles (Player Plasma + Enemy Fireballs/Psychic/Boss Orbs)
    for (let i = this.doomProjectiles.length - 1; i >= 0; i--) {
      const p = this.doomProjectiles[i];
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;

      if (this.isMapSolid(Math.floor(p.x), Math.floor(p.y))) {
        this.doomProjectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        let consumed = false;
        for (const enemy of this.doomEnemies) {
          if (!enemy.alive) continue;
          const hitRadius = enemy.type === 'BOSS' ? 0.62 : 0.46;
          if (Math.hypot(p.x - enemy.x, p.y - enemy.y) < hitRadius) {
            enemy.hp -= p.damage;
            enemy.hurtTimer = 200;
            this.audio.playSound(SoundId.DOOM_HIT);
            if (enemy.hp <= 0) {
              this.handleEnemyKilled(enemy);
              // If boss killed, completeDoomDefense already exited DOOM_TOME
              if (this.mode !== GameMode.DOOM_TOME) return;
              // Lethal plasma bolt pierces onward through defeated foes!
            } else {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) {
          this.doomProjectiles.splice(i, 1);
        }
      } else if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < 0.38) {
        const srcX = p.x - p.vx * 0.25;
        const srcY = p.y - p.vy * 0.25;
        this.damageDefenseHp(p.damage, srcX, srcY);
        if (p.kind === 'PSYCHIC') {
          this.doomPsychicGlitchMs = 360;
        }
        this.doomProjectiles.splice(i, 1);
      }
    }

    if (this.defenseHp <= 0) {
      this.completeDoomDefense('COMBAT_DEFEAT');
      return;
    }

    // Advance wave when all enemies in current wave are defeated
    if (aliveCount === 0 && this.doomWavePauseMs <= 0) {
      if (this.doomWave >= 4) {
        this.completeDoomDefense('BOSS_VICTORY');
        return;
      }
      const cleared = this.doomWave;
      this.doomWave += 1;
      this.doomWavePauseMs = 1800;
      this.audio.playSound(SoundId.DOOM_WAVE_CLEAR);
      this.showBanner(
        cleared === 1 ? 'W1 CLEAR! FLEE UNLOCKED' : `WAVE ${cleared} CLEARED!`,
        COL.GOLD,
        1650,
      );
    }
  }

  private damageDefenseHp(amount: number, srcX: number, srcY: number): void {
    this.defenseHp = Math.max(0, this.defenseHp - amount);
    this.doomHurtFlashMs = 280;
    this.audio.playSound(SoundId.DOOM_HURT);

    let relAngle = Math.atan2(srcY - this.playerY, srcX - this.playerX) - this.playerAngle;
    while (relAngle < -Math.PI) relAngle += Math.PI * 2;
    while (relAngle > Math.PI) relAngle -= Math.PI * 2;
    if (this.doomHitIndicators.length >= 4) {
      this.doomHitIndicators.shift();
    }
    this.doomHitIndicators.push({ relAngle, timerMs: 560, maxMs: 560 });
  }

  private fireDoomWeapon(): void {
    const dmgMult = this.doomOverchargeMs > 0 ? 2 : 1;
    const cdMult = this.doomOverchargeMs > 0 ? 0.75 : 1.0;

    if (this.doomWeapon === 'PLASMA') {
      if (this.doomPlasmaCells <= 0) {
        this.doomWeapon = 'SCATTER';
        this.audio.playSound(SoundId.DOOM_SWAP);
        this.showBanner('CELLS EMPTY · SCATTERGUN', COL.ORANGE, 1000);
      } else {
        this.doomPlasmaCells -= 1;
        this.doomRecoilMs = Math.round(145 * cdMult);
        this.doomMuzzleMs = 80;
        this.doomMuzzleWeapon = 'PLASMA';
        this.audio.playSound(SoundId.DOOM_PLASMA);

        // Smart Crosshair Assist gently magnetizes Plasma trajectory toward locked enemy
        const locked = this.findDoomAimAssistTarget(8.5);
        const shotAngle = locked ? this.playerAngle + locked.angleDiff * 0.85 : this.playerAngle;
        const speed = 7.4;
        const cosA = Math.cos(shotAngle);
        const sinA = Math.sin(shotAngle);
        this.doomProjectiles.push({
          kind: 'PLAYER_PLASMA',
          x: this.playerX + cosA * 0.32,
          y: this.playerY + sinA * 0.32,
          vx: cosA * speed,
          vy: sinA * speed,
          damage: 2 * dmgMult,
          fromPlayer: true,
          alive: true,
        });
        if (this.doomPlasmaCells === 0) {
          this.doomWeapon = 'SCATTER';
        }
        return;
      }
    }

    // Primary: Abyssal Scattergun (wide hitscan cone aligned with Smart Crosshair Assist)
    this.doomRecoilMs = Math.round(270 * cdMult);
    this.doomMuzzleMs = 95;
    this.doomMuzzleWeapon = 'SCATTER';
    this.audio.playSound(SoundId.DOOM_SHOOT);

    const locked = this.findDoomAimAssistTarget(7.5);
    const bestTarget = locked ? locked.enemy : null;
    const bestDist = locked ? locked.dist : 7.5;

    if (bestTarget) {
      const baseDmg = bestDist < 2.8 ? 2 : 1;
      bestTarget.hp -= baseDmg * dmgMult;
      bestTarget.hurtTimer = 220;
      this.audio.playSound(SoundId.DOOM_HIT);

      // Slight stagger knockback on lighter foes (collision-margin safe)
      if (bestTarget.type !== 'BOSS' && bestDist > 0.1) {
        const kx = bestTarget.x + ((bestTarget.x - this.playerX) / bestDist) * 0.22;
        const ky = bestTarget.y + ((bestTarget.y - this.playerY) / bestDist) * 0.22;
        if (this.canEnemyOccupy(kx, bestTarget.y)) bestTarget.x = kx;
        if (this.canEnemyOccupy(bestTarget.x, ky)) bestTarget.y = ky;
      }

      if (bestTarget.hp <= 0) {
        this.handleEnemyKilled(bestTarget);
      }
    }
  }

  private hasLineOfSight(x0: number, y0: number, x1: number, y1: number): boolean {
    const steps = 26;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.isMapSolid(Math.floor(x0 + (x1 - x0) * t), Math.floor(y0 + (y1 - y0) * t))) {
        return false;
      }
    }
    return true;
  }

  // --------------------------------------------------------------------------
  // LOW-SANITY WHISPERS, HEXES, JUMPSCARE & INSANITY GAME OVER
  // --------------------------------------------------------------------------
  private updateWhispers(dtMs: number): void {
    if (this.sanity >= 50 || this.isSleeping()) {
      this.whisperScrollX = 205;
      return;
    }
    const speed = this.sanity < 25 ? 46 : 32;
    this.whisperScrollX -= speed * (dtMs / 1000);
    const current = WHISPER_LINES[this.whisperIndex];
    if (this.whisperScrollX < 25 - current.text.length * 6) {
      this.whisperIndex = (this.whisperIndex + 1) % WHISPER_LINES.length;
      this.whisperScrollX = 210;
    }
    this.whisperVoiceCooldownMs -= dtMs;
    if (this.whisperVoiceCooldownMs <= 0) {
      this.audio.playSound(WHISPER_LINES[this.whisperIndex].sound);
      this.whisperVoiceCooldownMs = 12000 + this.randInt(6000);
    }
  }

  private updateHexes(dtMs: number): void {
    if (this.sanity >= 25 || this.isSleeping()) {
      if (this.activeHex !== ActiveHex.NONE) {
        this.activeHex = ActiveHex.NONE;
        this.displayInverted = false;
      }
      return;
    }

    if (this.activeHex !== ActiveHex.NONE) {
      this.hexTimerMs -= dtMs;
      if (this.hexTimerMs <= 0) {
        this.activeHex = ActiveHex.NONE;
        this.displayInverted = false;
        this.hexCooldownMs = 7000 + this.randInt(5000);
      }
    } else {
      this.hexCooldownMs -= dtMs;
      if (this.hexCooldownMs <= 0) this.triggerRandomHex();
    }
  }

  private triggerRandomHex(): void {
    const roll = this.randInt(3);
    if (roll === 0) {
      this.activeHex = ActiveHex.INVERT_DISPLAY;
      this.displayInverted = true;
      this.hexTimerMs = 8000;
      this.audio.playSound(SoundId.HEX_GLITCH);
      this.audio.playSound(SoundId.VOICE_HEX_INVERT);
      this.showBanner('INVERT CURSE! SHAKE!', COL.CRIMSON_HOT, 1600);
    } else if (roll === 1) {
      this.activeHex = ActiveHex.CORRUPT_TEXT;
      this.displayInverted = false;
      this.hexTimerMs = 8500;
      this.audio.playSound(SoundId.HEX_GLITCH);
      this.audio.playSound(SoundId.VOICE_HEX_CORRUPT);
    } else {
      this.activeHex = ActiveHex.SWAP_AC;
      this.displayInverted = false;
      this.hexTimerMs = 8000;
      this.hexWarningMs = 1800;
      this.audio.playSound(SoundId.HEX_GLITCH);
      this.audio.playSound(SoundId.VOICE_HEX_SWAP);
    }
  }

  private startJumpscare(): void {
    this.mode = GameMode.JUMPSCARE;
    this.jumpscareTimerMs = 0;
    this.jumpscareHeartbeatsPlayed = 0;
    this.jumpscareShriekPlayed = false;
    this.displayInverted = false;
    this.displayFlashWhite = false;
    this.vibrateIntensity = 0;
    this.idleMs = 0;
  }

  private updateJumpscare(dtMs: number): void {
    this.jumpscareTimerMs += dtMs;
    const t = this.jumpscareTimerMs;
    if (t < 2400) {
      this.displayContrast = Math.max(0.14, 1.0 - (t / 2400) * 0.86);
      const beats = t < 850 ? 1 : t < 1700 ? 2 : 3;
      if (this.jumpscareHeartbeatsPlayed < beats) {
        this.jumpscareHeartbeatsPlayed = beats;
        this.audio.playSound(SoundId.HEARTBEAT);
      }
      return;
    }
    if (t < 2800) {
      this.displayContrast = 0;
      return;
    }
    if (t < 4300) {
      this.displayContrast = 1.0;
      this.displayFlashWhite = t < 2940;
      this.vibrateIntensity = 1.0;
      if (!this.jumpscareShriekPlayed) {
        this.jumpscareShriekPlayed = true;
        this.audio.playSound(SoundId.JUMPSCARE_SHRIEK);
      }
      return;
    }
    this.displayContrast = 1.0;
    this.displayFlashWhite = false;
    this.vibrateIntensity = 0;
    this.idleMs = 0;
    this.mode = GameMode.HOME;
    this.audio.playSound(SoundId.VOICE_JUMPSCARE_TAUNT);
    this.showBanner('IT GAZES WITHIN...', COL.CRIMSON_HOT, 1500);
  }

  private triggerInsanityGameOver(): void {
    this.mode = GameMode.GAME_OVER;
    this.hasInProgressPet = false;
    this.persistRequested = true;
    this.gameOverTimerMs = 0;
    this.displayInverted = false;
    this.displayContrast = 1.0;
    this.displayFlashWhite = false;
    this.vibrateIntensity = 0.7;
    this.audio.playSound(SoundId.GAME_OVER);
    this.audio.playSound(SoundId.VOICE_GAME_OVER_INSANE);
  }

  private updateGameOver(dtMs: number): void {
    this.gameOverTimerMs += dtMs;
    if (this.gameOverTimerMs > 600) this.vibrateIntensity = 0;
    if (this.gameOverTimerMs > 1200 && (this.justPressed[ButtonId.B] || this.justPressed[ButtonId.A])) {
      this.resetAfterInsanity();
    }
  }

  private resetAfterInsanity(): void {
    this.cultistNumber += 1;
    this.generation = 1;
    this.defenseCooldownMs = 0;
    this.startFreshEgg(true);
    this.audio.playSound(SoundId.MENU_SELECT);
    this.showBanner(`CULTIST #${this.cultistNumber} · NEW EGG`, COL.ABYSS_MINT, 1900);
  }

  private syncTentacleReach(): void {
    const target = this.tentacleLevel / 100;
    for (let i = 0; i < this.tentacles.length; i++) {
      const threshold = (i / this.tentacles.length) * 0.65;
      const desired = Math.max(0, Math.min(1, (target - threshold) / 0.35));
      if (desired > this.tentacles[i].reach) this.tentacles[i].reach = desired;
    }
  }

  private spawnBurst(x: number, y: number, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = this.randFloat() * Math.PI * 2;
      const spd = 25 + this.randFloat() * 65;
      const maxLife = 220 + this.randInt(240);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color,
        lifeMs: maxLife,
        maxLifeMs: maxLife,
      });
    }
    if (this.particles.length > 90) this.particles.splice(0, this.particles.length - 90);
  }

  private updateParticles(dtMs: number): void {
    const dtSec = dtMs / 1000;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.lifeMs -= dtMs;
      if (p.lifeMs <= 0) this.particles.splice(i, 1);
      else {
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
      }
    }
    for (let i = this.slashTrail.length - 1; i >= 0; i--) {
      this.slashTrail[i].lifeMs -= dtMs;
      if (this.slashTrail[i].lifeMs <= 0) this.slashTrail.splice(i, 1);
    }
  }

  private clearJustPressed(): void {
    for (let i = 0; i < this.justPressed.length; i++) this.justPressed[i] = false;
  }

  private showBanner(text: string, color: number = COL.ABYSS_MINT, durationMs = 1500): void {
    this.bannerText = text;
    this.bannerColor = color;
    this.bannerTimerMs = durationMs;
  }

  private clearBanner(): void {
    this.bannerText = '';
    this.bannerTimerMs = 0;
  }

  private formatMenuLabel(label: string): string {
    if (this.activeHex !== ActiveHex.CORRUPT_TEXT) return label;
    const map: Record<string, string> = { A: '@', I: '!', E: '3', O: '0', S: '$', T: '7' };
    let out = '';
    for (let i = 0; i < label.length; i++) out += map[label[i]] ?? label[i];
    return out;
  }

  // ==========================================================================
  // 233x233 RGB565 CIRCULAR AMOLED RENDERING PRIMITIVES
  // ==========================================================================
  private clearBuffer(color = COL.BLACK): void {
    this.framebuffer.fill(color);
  }

  private inCircle(x: number, y: number): boolean {
    const dx = x - AMOLED_CENTER;
    const dy = y - AMOLED_CENTER;
    return dx * dx + dy * dy <= AMOLED_RADIUS_SQ;
  }

  private setPixel(x: number, y: number, color: number): void {
    const ix = x | 0;
    const iy = y | 0;
    if (ix < 0 || ix >= AMOLED_WIDTH || iy < 0 || iy >= AMOLED_HEIGHT) return;
    if (!this.inCircle(ix, iy)) return;
    this.framebuffer[iy * AMOLED_WIDTH + ix] = color;
  }

  private blendPixel(x: number, y: number, color: number, alpha: number, maxY = AMOLED_HEIGHT): void {
    const ix = x | 0;
    const iy = y | 0;
    if (ix < 0 || ix >= AMOLED_WIDTH || iy < 0 || iy >= maxY) return;
    if (!this.inCircle(ix, iy)) return;
    const idx = iy * AMOLED_WIDTH + ix;
    const dst = this.framebuffer[idx];
    const inv = 1 - alpha;
    const r = Math.round(((color >> 11) & 0x1f) * alpha + ((dst >> 11) & 0x1f) * inv);
    const g = Math.round(((color >> 5) & 0x3f) * alpha + ((dst >> 5) & 0x3f) * inv);
    const b = Math.round((color & 0x1f) * alpha + (dst & 0x1f) * inv);
    this.framebuffer[idx] = ((r & 0x1f) << 11) | ((g & 0x3f) << 5) | (b & 0x1f);
  }

  private fillTranslucentCircle(
    cx: number,
    cy: number,
    radius: number,
    color: number,
    alpha: number,
    maxY = AMOLED_HEIGHT,
  ): void {
    const r2 = radius * radius;
    const ir = Math.ceil(radius);
    for (let dy = -ir; dy <= ir; dy++) {
      for (let dx = -ir; dx <= ir; dx++) {
        if (dx * dx + dy * dy <= r2) {
          this.blendPixel(cx + dx, cy + dy, color, alpha, maxY);
        }
      }
    }
  }

  private drawTranslucentCircleOutline(
    cx: number,
    cy: number,
    radius: number,
    color: number,
    alpha: number,
    maxY = AMOLED_HEIGHT,
  ): void {
    const steps = Math.max(28, Math.round(radius * 7));
    let lastX = -999;
    let lastY = -999;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const px = Math.round(cx + Math.cos(a) * radius);
      const py = Math.round(cy + Math.sin(a) * radius);
      if (px !== lastX || py !== lastY) {
        this.blendPixel(px, py, color, alpha, maxY);
        lastX = px;
        lastY = py;
      }
    }
  }

  private drawHLine(x: number, y: number, len: number, color: number): void {
    for (let i = 0; i < len; i++) this.setPixel(x + i, y, color);
  }

  private drawVLine(x: number, y: number, len: number, color: number): void {
    for (let i = 0; i < len; i++) this.setPixel(x, y + i, color);
  }

  private drawLine(x0: number, y0: number, x1: number, y1: number, color: number): void {
    let ix0 = x0 | 0;
    let iy0 = y0 | 0;
    const ix1 = x1 | 0;
    const iy1 = y1 | 0;
    const dx = Math.abs(ix1 - ix0);
    const dy = -Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx + dy;
    for (let step = 0; step < 300; step++) {
      this.setPixel(ix0, iy0, color);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ix0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  private drawRect(x: number, y: number, w: number, h: number, color: number): void {
    this.drawHLine(x, y, w, color);
    this.drawHLine(x, y + h - 1, w, color);
    this.drawVLine(x, y, h, color);
    this.drawVLine(x + w - 1, y, h, color);
  }

  private fillRect(x: number, y: number, w: number, h: number, color: number): void {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) this.setPixel(x + dx, y + dy, color);
    }
  }

  private fillCircle(cx: number, cy: number, radius: number, color: number): void {
    const r2 = radius * radius;
    const ir = Math.ceil(radius);
    for (let dy = -ir; dy <= ir; dy++) {
      for (let dx = -ir; dx <= ir; dx++) {
        if (dx * dx + dy * dy <= r2) this.setPixel(cx + dx, cy + dy, color);
      }
    }
  }

  private drawCircleOutline(cx: number, cy: number, radius: number, color: number): void {
    const steps = Math.max(24, Math.round(radius * 7));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      this.setPixel(Math.round(cx + Math.cos(a) * radius), Math.round(cy + Math.sin(a) * radius), color);
    }
  }

  private drawArc(cx: number, cy: number, radius: number, startRad: number, endRad: number, color: number): void {
    const steps = Math.max(24, Math.ceil(Math.abs(endRad - startRad) * radius * 1.4));
    for (let i = 0; i <= steps; i++) {
      const a = startRad + ((endRad - startRad) * i) / steps;
      this.setPixel(Math.round(cx + Math.cos(a) * radius), Math.round(cy + Math.sin(a) * radius), color);
    }
  }

  private drawColorSprite(sprite: ColorSprite, x: number, y: number, scale = 1, dim = 1.0): void {
    for (let row = 0; row < sprite.height; row++) {
      const r = sprite.pixels[row];
      for (let col = 0; col < sprite.width; col++) {
        const idx = r[col];
        if (idx === 0) continue;
        const color = dim < 1.0 ? scale565(sprite.palette[idx], dim) : sprite.palette[idx];
        if (scale === 1) {
          this.setPixel(x + col, y + row, color);
        } else {
          for (let sy = 0; sy < scale; sy++) {
            for (let sx = 0; sx < scale; sx++) {
              this.setPixel(x + col * scale + sx, y + row * scale + sy, color);
            }
          }
        }
      }
    }
  }

  private drawMonoBitmap(bmp: MonoBitmap, x: number, y: number, color: number, scale = 1): void {
    for (let row = 0; row < bmp.height; row++) {
      const r = bmp.pixels[row];
      for (let col = 0; col < bmp.width; col++) {
        if (!r[col]) continue;
        if (scale === 1) this.setPixel(x + col, y + row, color);
        else this.fillRect(x + col * scale, y + row * scale, scale, scale, color);
      }
    }
  }

  private drawText5x7(text: string, x: number, y: number, color: number, scale = 1): void {
    const upper = text.toUpperCase();
    let cx = x | 0;
    for (let i = 0; i < upper.length; i++) {
      const glyph = FONT_5X7[upper[i]] ?? FONT_5X7[' '];
      for (let col = 0; col < 5; col++) {
        const bits = glyph[col];
        for (let row = 0; row < 7; row++) {
          if ((bits >> row) & 1) {
            if (scale === 1) this.setPixel(cx + col, y + row, color);
            else this.fillRect(cx + col * scale, y + row * scale, scale, scale, color);
          }
        }
      }
      cx += 6 * scale;
    }
  }

  private drawCenteredText5x7(text: string, y: number, color: number, scale = 1): void {
    const w = (text.length * 6 - 1) * scale;
    this.drawText5x7(text, Math.floor((AMOLED_WIDTH - w) / 2), y, color, scale);
  }

  private drawText3x5(text: string, x: number, y: number, color: number): void {
    const upper = text.toUpperCase();
    let cx = x | 0;
    for (let i = 0; i < upper.length; i++) {
      const glyph = FONT_3X5[upper[i]] ?? FONT_3X5[' '];
      for (let row = 0; row < 5; row++) {
        const bits = glyph[row];
        for (let col = 0; col < 3; col++) {
          if ((bits >> (2 - col)) & 1) this.setPixel(cx + col, y + row, color);
        }
      }
      cx += 4;
    }
  }

  private drawCenteredText3x5(text: string, y: number, color: number): void {
    const w = text.length * 4 - 1;
    this.drawText3x5(text, Math.floor((AMOLED_WIDTH - w) / 2), y, color);
  }

  // --------------------------------------------------------------------------
  // MASTER FRAME RENDER DISPATCHER
  // --------------------------------------------------------------------------
  private render(): void {
    if (this.screenState === ScreenState.OFF && this.mode !== GameMode.POWERED_OFF) {
      this.displayContrast = 0;
      return;
    }

    this.clearBuffer(COL.BLACK);

    if (this.mode === GameMode.POWERED_OFF) {
      this.renderPoweredOff();
      return;
    }
    if (this.mode === GameMode.POWERING_OFF) {
      this.renderPoweringOff();
      return;
    }
    if (this.mode === GameMode.BOOTING) {
      this.renderBooting();
      return;
    }
    if (this.mode === GameMode.INTRO_SPLASH) {
      this.renderIntroSplash();
      return;
    }
    if (this.mode === GameMode.START_SCREEN) {
      this.renderStartScreen();
      this.renderBannerOverlay(46);
      return;
    }

    if (this.mode === GameMode.JUMPSCARE) {
      this.renderJumpscare();
      return;
    }
    if (this.mode === GameMode.EYE_TAKEOVER) {
      this.renderEyeTakeover();
      return;
    }
    if (this.mode === GameMode.DOOM_TOME) {
      this.renderDoomDefense();
      this.renderBannerOverlay(24);
      return;
    }
    if (this.mode === GameMode.GAME_OVER) {
      this.renderGameOver();
      return;
    }
    if (this.mode === GameMode.ASCENSION) {
      this.renderAscension();
      return;
    }

    // Subtle moonlit backdrop stars when torches are off
    if (this.torchesOff) {
      const starCoords = [
        [44, 62], [186, 68], [62, 134], [174, 130], [92, 52], [148, 56], [34, 108], [198, 104],
      ];
      for (let i = 0; i < starCoords.length; i++) {
        const twinkle = ((Math.floor(this.elapsedMs / 450) + i) % 3) === 0;
        this.setPixel(starCoords[i][0], starCoords[i][1], twinkle ? COL.GOLD : COL.PURPLE_GLOW);
      }
    }

    // Perimeter bezel ring
    const ringCol =
      this.sanity < 35 ? COL.CRIMSON_DARK : this.torchesOff ? COL.PURPLE_DARK : COL.ABYSS_DARK;
    this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, ringCol);

    // Top Curved Status Arc (Sanity %, Hunger Skulls, Stage+Gen)
    this.renderCurvedStatusBar();

    switch (this.mode) {
      case GameMode.HOME:
      case GameMode.FEED_ANIM:
        this.renderHome();
        break;
      case GameMode.SACRIFICE_MENU:
        this.renderSacrificeMenu();
        break;
      case GameMode.CHANT:
        this.renderChant();
        break;
      case GameMode.LEDGER:
        this.renderLedger();
        break;
    }

    if (this.tentacleLevel > 3 && this.mode === GameMode.HOME) {
      this.renderRadialTentacles();
    }

    // Sweeping Cleanse Wave animation
    if (this.cleanseWaveMs > 0) {
      const frac = 1 - this.cleanseWaveMs / 600;
      const waveX = Math.floor(frac * AMOLED_WIDTH);
      for (let w = 0; w < 12; w++) {
        const col = w < 4 ? COL.ABYSS_MINT : w < 8 ? COL.CYAN_GLOW : COL.PURPLE_GLOW;
        this.drawVLine(waveX - w, 46, 118, col);
      }
    }

    this.renderParticlesAndTrails();

    if (this.hexWarningMs > 0 && Math.floor(this.elapsedMs / 150) % 2 === 0) {
      this.fillRect(54, 102, 125, 22, COL.BLACK);
      this.drawRect(54, 102, 125, 22, COL.CRIMSON_HOT);
      this.drawCenteredText5x7('! HEX: L <-> R !', 109, COL.CRIMSON_HOT);
    }

    this.renderBannerOverlay(46);
  }

  private renderBannerOverlay(y: number): void {
    if (this.bannerTimerMs <= 0) return;
    const textW = Math.min(180, this.bannerText.length * 6 + 10);
    const bx = Math.floor((AMOLED_WIDTH - textW) / 2);
    this.fillRect(bx, y, textW, 13, COL.BLACK);
    this.drawRect(bx, y, textW, 13, this.bannerColor);
    this.drawCenteredText5x7(this.bannerText, y + 3, this.bannerColor);
  }

  // --- CURVED TOP STATUS BAR (Sanity %, 4 Hunger Skulls, Stage + Gen) ---
  private renderCurvedStatusBar(): void {
    this.drawArc(
      AMOLED_CENTER,
      AMOLED_CENTER,
      108,
      -Math.PI * 0.78,
      -Math.PI * 0.22,
      this.sanity < 45 ? COL.CRIMSON_DARK : COL.ABYSS_DARK,
    );

    // Left Arc: Sanity % (Replaces Tamagotchi Happiness)
    const sanCol =
      this.sanity <= 25 ? COL.CRIMSON_HOT : this.sanity <= 55 ? COL.GOLD : COL.ABYSS_MINT;
    this.drawMonoBitmap(ICON_SANITY, 46, 30, COL.PURPLE_GLOW);
    this.drawText3x5(`${Math.round(this.sanity)}%`, 56, 31, sanCol);

    // Top Apex: 4 Hunger / Appeasement Skulls (classic Tamagotchi 4-pip meter!)
    const filledPips = Math.ceil((this.hunger / 100) * 4);
    for (let i = 0; i < 4; i++) {
      const px = 98 + i * 9;
      if (i < filledPips) {
        this.drawMonoBitmap(ICON_HUNGER_FULL, px, 13, this.hunger <= 25 ? COL.CRIMSON_HOT : COL.GOLD);
      } else {
        this.drawMonoBitmap(ICON_HUNGER_EMPTY, px, 13, COL.SLATE_MID);
      }
    }

    // Compact Device Battery Charge Icon centered neatly under Hunger Skulls
    this.renderBatteryIcon(108, 27);

    // Right Arc: Stage & Generation
    this.drawMonoBitmap(ICON_DAYS, 152, 30, COL.GOLD);
    this.drawText3x5(`${this.getShortStageName()} G${this.generation}`, 161, 31, COL.BONE);
  }

  private renderBatteryIcon(x: number, y: number): void {
    const pct = Math.max(0, Math.min(100, this.batteryPct));
    const isLow = !this.isCharging && pct <= 20;
    const lowPulse = isLow && Math.floor(this.elapsedMs / 320) % 2 === 0;
    const frameCol = this.isCharging
      ? COL.CYAN_GLOW
      : isLow
        ? lowPulse
          ? COL.CRIMSON_HOT
          : COL.ORANGE
        : COL.SLATE_LIGHT;

    // 15x8 battery shell + 2x4 positive terminal nub
    this.fillRect(x, y, 15, 8, COL.BLACK);
    this.drawRect(x, y, 15, 8, frameCol);
    this.fillRect(x + 15, y + 2, 2, 4, frameCol);

    // Proportional inner charge fill (up to 11px wide)
    const innerMax = 11;
    let fillW = Math.round((pct / 100) * innerMax);
    if (this.isCharging && pct < 99.5) {
      const sweep = Math.floor(this.elapsedMs / 280) % 4;
      fillW = Math.min(innerMax, Math.max(2, fillW + sweep));
    } else if (pct > 0 && fillW === 0) {
      fillW = 1;
    }

    const fillCol = this.isCharging
      ? pct >= 99.5
        ? COL.ABYSS_MINT
        : COL.CYAN_GLOW
      : pct <= 20
        ? COL.CRIMSON_HOT
        : pct <= 45
          ? COL.GOLD
          : COL.ABYSS_MINT;

    if (fillW > 0) {
      this.fillRect(x + 2, y + 2, fillW, 4, fillCol);
    }

    // Crisp charging bolt or low-charge "!" non-hue indicator
    if (this.isCharging) {
      this.setPixel(x + 8, y + 1, COL.WHITE);
      this.setPixel(x + 7, y + 2, COL.WHITE);
      this.setPixel(x + 6, y + 3, COL.WHITE);
      this.setPixel(x + 7, y + 3, COL.WHITE);
      this.setPixel(x + 8, y + 3, COL.WHITE);
      this.setPixel(x + 7, y + 4, COL.WHITE);
      this.setPixel(x + 6, y + 5, COL.WHITE);
    } else if (isLow) {
      this.drawVLine(x + 19, y + 1, 4, lowPulse ? COL.CRIMSON_HOT : COL.GOLD);
      this.setPixel(x + 19, y + 6, lowPulse ? COL.CRIMSON_HOT : COL.GOLD);
    }
  }

  private renderPoweredOff(): void {
    if (this.offScreenPeekMs <= 0 || this.offScreenPeekMode === 'NONE') {
      return; // Pure pitch-black AMOLED
    }

    const pct = Math.round(this.batteryPct);
    const bx = 84;
    const by = 92;
    const bw = 62;
    const bh = 28;

    if (this.offScreenPeekMode === 'CHARGING') {
      const full = pct >= 100;
      const col = full ? COL.ABYSS_MINT : COL.CYAN_GLOW;
      this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 112, COL.ABYSS_DARK);
      this.drawRect(bx, by, bw, bh, col);
      this.drawRect(bx + 1, by + 1, bw - 2, bh - 2, COL.SLATE_DARK);
      this.fillRect(bx + bw, by + 8, 5, 12, col);
      const innerMax = bw - 8;
      const fillW = Math.max(full ? innerMax : 3, Math.round((pct / 100) * innerMax));
      this.fillRect(bx + 4, by + 4, fillW, bh - 8, col);

      this.drawCenteredText5x7(full ? 'CHARGED 100%' : `CHARGING ${pct}%`, 132, col);
      this.drawCenteredText3x5(
        `${this.getBatteryVoltage().toFixed(2)}V · ${this.hasInProgressPet ? 'PET IN STASIS' : 'POWERED OFF'}`,
        146,
        COL.SLATE_LIGHT,
      );
      return;
    }

    // EMPTY battery prompt when pressing Power while unplugged at 0%
    this.drawRect(bx, by, bw, bh, COL.CRIMSON_HOT);
    this.fillRect(bx + bw, by + 8, 5, 12, COL.CRIMSON_HOT);
    this.drawLine(bx + 10, by + bh - 5, bx + bw - 10, by + 4, COL.CRIMSON_HOT);
    this.drawCenteredText5x7('0% · PLUG USB-C', 132, COL.CRIMSON_HOT);
    this.drawCenteredText3x5('STATUS SAVED IN STASIS', 146, COL.SLATE_LIGHT);
  }

  private renderPoweringOff(): void {
    const isLow = this.shutdownReason === 'LOW_BATTERY';
    const accent = isLow ? COL.CRIMSON_HOT : COL.PURPLE_GLOW;
    this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 112, isLow ? COL.CRIMSON_DARK : COL.PURPLE_DARK);
    this.renderBatteryIcon(108, 76);
    this.drawCenteredText5x7(isLow ? 'LOW BATTERY' : 'POWERING OFF', 96, accent);
    this.drawCenteredText3x5('STATUS SAVED', 112, COL.ABYSS_MINT);
    this.drawCenteredText3x5(
      this.hasInProgressPet ? 'PET PAUSED IN STASIS' : 'SEE YOU SOON, KEEPER',
      124,
      COL.SLATE_LIGHT,
    );
  }

  private renderBooting(): void {
    const frac = Math.max(0, Math.min(1, this.bootTimerMs / 650));
    const outerR = Math.round(18 + frac * 95);
    const innerR = Math.round(10 + frac * 42);
    this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, outerR, COL.ABYSS_DARK);
    this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, innerR, COL.PURPLE_MID);
    if (frac > 0.2) {
      this.drawCenteredText5x7('POCKET CTHULHU', 102, COL.ABYSS_MINT);
      this.drawCenteredText3x5(
        this.hasInProgressPet ? 'AWAKENING COMPANION...' : 'AWAKENING ALTAR...',
        118,
        COL.PURPLE_GLOW,
      );
    }
  }

  private renderIntroSplash(): void {
    const pulse = Math.floor(this.elapsedMs / 420) % 2 === 0;

    if (this.introSlide === 0) {
      // SLIDE 1: "Custom Pocket CTHULHU" + eldritch crest & arcane rune graphics
      this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, COL.ABYSS_DARK);
      this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 108, COL.PURPLE_DARK);
      this.drawArc(AMOLED_CENTER, AMOLED_CENTER, 102, -Math.PI * 0.82, -Math.PI * 0.18, COL.GOLD_DARK);
      this.drawArc(AMOLED_CENTER, AMOLED_CENTER, 102, Math.PI * 0.18, Math.PI * 0.82, COL.ABYSS_MID);

      // Twinkling eldritch starlight
      const stars = [
        [36, 78], [196, 78], [28, 122], [204, 122], [48, 166], [184, 166], [76, 36], [156, 36],
      ];
      for (let i = 0; i < stars.length; i++) {
        const lit = (Math.floor(this.elapsedMs / 380) + i) % 3 === 0;
        this.setPixel(stars[i][0], stars[i][1], lit ? COL.GOLD : COL.PURPLE_GLOW);
      }

      this.renderBatteryIcon(108, 16);

      // Glowing eldritch miniature Cthulhu crest flanked by arcane runes
      this.drawCircleOutline(AMOLED_CENTER, 66, 26, pulse ? COL.ABYSS_MID : COL.PURPLE_MID);
      this.drawCircleOutline(AMOLED_CENTER, 66, 21, COL.ABYSS_DARK);
      const bob = Math.floor(this.elapsedMs / 460) % 2;
      const crest = pulse ? CTHULHU_IDLE_1 : CTHULHU_IDLE_2;
      this.drawColorSprite(
        crest,
        AMOLED_CENTER - crest.width,
        66 - crest.height + bob,
        2,
      );
      this.drawMonoBitmap(RUNE_A, 54, 58, pulse ? COL.GOLD : COL.PURPLE_GLOW);
      this.drawMonoBitmap(RUNE_C, 166, 58, pulse ? COL.GOLD : COL.PURPLE_GLOW);

      // Layered Title Lockup: "CUSTOM" / "POCKET" / "CTHULHU"
      this.drawCenteredText5x7('CUSTOM', 102, COL.GOLD);
      this.drawCenteredText5x7('POCKET', 114, COL.PURPLE_GLOW);
      this.drawCenteredText5x7('CTHULHU', 129, COL.ABYSS_DARK, 2);
      this.drawText5x7('CTHULHU', Math.floor((AMOLED_WIDTH - 82) / 2), 128, COL.ABYSS_MINT, 2);

      // Ornamental gold rule with center diamond
      this.drawHLine(62, 152, 109, COL.GOLD_DARK);
      this.fillRect(AMOLED_CENTER - 2, 150, 5, 5, COL.GOLD);
      this.setPixel(AMOLED_CENTER, 152, COL.WHITE);
    } else if (this.introSlide === 1) {
      // SLIDE 2: "designed with love just for you, by Amanda"
      this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, COL.PURPLE_DARK);
      this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 107, pulse ? COL.GOLD_DARK : COL.CRIMSON_DARK);

      // Soft twinkling golden starlight & drifting accent hearts
      const stars = [
        [44, 66], [188, 66], [34, 116], [198, 116], [56, 166], [176, 166], [84, 34], [148, 34],
      ];
      for (let i = 0; i < stars.length; i++) {
        const lit = (Math.floor(this.elapsedMs / 420) + i) % 3 === 0;
        this.setPixel(stars[i][0], stars[i][1], lit ? COL.GOLD : COL.CRIMSON_HOT);
      }

      // Warm pulsing pixel heart crest at top
      const heartBob = Math.floor(this.elapsedMs / 440) % 2;
      this.drawMonoBitmap(
        ICON_HEART_SMALL,
        AMOLED_CENTER - 9,
        44 + heartBob,
        pulse ? COL.CRIMSON_HOT : COL.CRIMSON,
        2,
      );

      // Heartfelt dedication typography safely centered inside circular chord
      this.drawCenteredText5x7('DESIGNED WITH', 76, COL.BONE);
      this.drawCenteredText5x7('LOVE', 93, COL.CRIMSON_HOT);
      this.drawMonoBitmap(ICON_HEART_SMALL, 84, 92, COL.GOLD, 1);
      this.drawMonoBitmap(ICON_HEART_SMALL, 140, 92, COL.GOLD, 1);
      this.drawCenteredText5x7('JUST FOR YOU,', 110, COL.BONE);

      // Gold hairline flourish
      this.drawHLine(72, 125, 89, COL.GOLD_DARK);
      this.drawCenteredText5x7('BY AMANDA', 135, COL.GOLD);
      this.drawHLine(86, 146, 61, COL.CRIMSON_DARK);
    } else {
      // SLIDE 3: Amanda's 100x100 cozy 16-bit RPG pixel-art portrait (poised -> beaming smile!)
      const smiling = this.introSlideElapsedMs >= 950;
      const medY = 100;
      this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, COL.PURPLE_DARK);
      this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 108, smiling ? COL.GOLD_DARK : COL.VOID);

      // Soft ambient twilight stars around the outer screen
      const outerStars = [
        [62, 34], [170, 34], [32, 92], [200, 92], [44, 152], [188, 152],
      ];
      for (let i = 0; i < outerStars.length; i++) {
        const lit = (Math.floor(this.elapsedMs / 440) + i) % 3 === 0;
        this.setPixel(outerStars[i][0], outerStars[i][1], lit ? COL.GOLD : COL.PURPLE_GLOW);
      }

      // Portrait Medallion (100x100 crisp 1:1 virtual = 200x200 physical AMOLED pixels)
      const portrait = smiling ? AMANDA_PORTRAIT_SMILE : AMANDA_PORTRAIT_CALM;
      this.drawColorSprite(
        portrait,
        AMOLED_CENTER - Math.floor(portrait.width / 2),
        medY - Math.floor(portrait.height / 2),
        1,
      );

      // Ornate double medallion bezel frame snug around her circular portrait
      this.drawCircleOutline(AMOLED_CENTER, medY, 50, smiling ? COL.GOLD : COL.GOLD_DARK);
      this.drawCircleOutline(AMOLED_CENTER, medY, 52, smiling && pulse ? COL.CRIMSON_HOT : COL.PURPLE_MID);
      if (smiling) {
        this.drawArc(AMOLED_CENTER, medY, 56, -Math.PI * 0.78, -Math.PI * 0.22, COL.GOLD_DARK);
        this.drawArc(AMOLED_CENTER, medY, 56, Math.PI * 0.22, Math.PI * 0.78, COL.GOLD_DARK);
      }

      // Floating pixel hearts & golden sparkles once she breaks into her beaming smile!
      if (smiling) {
        const floatY = Math.round(Math.sin((this.introSlideElapsedMs - 950) / 360) * 3);
        this.drawMonoBitmap(ICON_HEART_SMALL, 41, 66 + floatY, COL.CRIMSON_HOT, 1);
        this.drawMonoBitmap(ICON_HEART_SMALL, 183, 62 - floatY, COL.CRIMSON_HOT, 1);
        this.drawMonoBitmap(ICON_HEART_SMALL, 45, 130 - floatY, COL.GOLD, 1);
        this.drawMonoBitmap(ICON_HEART_SMALL, 179, 132 + floatY, COL.GOLD, 1);

        // Twinkling 4-point pixel stars around the golden rim
        const sparkCol = pulse ? COL.WHITE : COL.GOLD;
        const sparks = [[72, 42], [160, 42], [182, 98], [50, 102]];
        for (let i = 0; i < sparks.length; i++) {
          const [sx, sy] = sparks[i];
          const c = (i + (pulse ? 0 : 1)) % 2 === 0 ? sparkCol : COL.GOLD_DARK;
          this.setPixel(sx, sy, c);
          this.setPixel(sx - 1, sy, c);
          this.setPixel(sx + 1, sy, c);
          this.setPixel(sx, sy - 1, c);
          this.setPixel(sx, sy + 1, c);
        }
      }

      // Caption below portrait
      this.drawCenteredText5x7('AMANDA', 164, COL.GOLD);
      if (smiling) {
        this.drawMonoBitmap(ICON_HEART_SMALL, 82, 163, COL.CRIMSON_HOT, 1);
        this.drawMonoBitmap(ICON_HEART_SMALL, 142, 163, COL.CRIMSON_HOT, 1);
      }

      this.renderParticlesAndTrails();
    }

    // 3-dot slide progress indicator + quiet tap hint
    const dotY = this.introSlide === 2 ? 190 : 184;
    for (let i = 0; i < 3; i++) {
      const dx = AMOLED_CENTER - 12 + i * 12;
      const active = i === this.introSlide;
      this.fillCircle(dx, dotY, active ? 3 : 2, active ? COL.GOLD : COL.SLATE_MID);
    }
    const hintPulse = Math.floor(this.introSlideElapsedMs / 650) % 2 === 0;
    this.drawCenteredText3x5(
      'TAP TO CONTINUE',
      dotY + 9,
      hintPulse ? COL.GOLD : COL.SLATE_LIGHT,
    );
  }

  private renderStartScreen(): void {
    const pulse = Math.floor(this.elapsedMs / 460) % 2 === 0;

    // Subtle eldritch starfield around perimeter
    const stars = [
      [42, 62], [190, 60], [32, 116], [200, 112], [54, 174], [178, 174], [84, 34], [150, 34],
    ];
    for (let i = 0; i < stars.length; i++) {
      const lit = (Math.floor(this.elapsedMs / 520) + i) % 3 === 0;
      this.setPixel(stars[i][0], stars[i][1], lit ? COL.GOLD : COL.PURPLE_MID);
    }

    // Concentric obsidian & arcane altar rings
    this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, COL.ABYSS_DARK);
    this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 108, pulse ? COL.PURPLE_DARK : COL.VOID);

    // Compact device charge indicator at top apex
    this.renderBatteryIcon(108, 16);

    // Title Lockup: POCKET + 2x CTHULHU
    this.drawCenteredText5x7('POCKET', 33, COL.PURPLE_GLOW);
    this.drawCenteredText5x7('CTHULHU', 45, COL.ABYSS_DARK, 2);
    this.drawText5x7('CTHULHU', Math.floor((AMOLED_WIDTH - 82) / 2), 44, COL.ABYSS_MINT, 2);

    // Center Showcase: Bobbing Abyssal Egg on glowing pedestal
    this.drawCircleOutline(AMOLED_CENTER, 104, 29, COL.PURPLE_DARK);
    this.drawCircleOutline(AMOLED_CENTER, 104, 23, COL.ABYSS_DARK);
    const eggBob = Math.floor(this.elapsedMs / 520) % 2;
    const eggSprite = Math.floor(this.elapsedMs / 1800) % 4 === 3 ? SPRITE_EGG_CRACK : SPRITE_EGG_1;
    const ew = eggSprite.width * 3;
    const eh = eggSprite.height * 3;
    this.drawColorSprite(
      eggSprite,
      AMOLED_CENTER - (ew >> 1),
      104 - (eh >> 1) + eggBob,
      3,
    );

    // Primary Touch CTA Button: NEW EGG
    const bx = 56;
    const by = 148;
    const bw = 121;
    const bh = 28;
    this.fillRect(bx, by, bw, bh, COL.ABYSS_DARK);
    this.drawRect(bx, by, bw, bh, pulse ? COL.ABYSS_MINT : COL.ABYSS_BRIGHT);
    this.drawHLine(bx + 2, by + 2, bw - 4, COL.ABYSS_MID);
    // Corner accent pips
    const pipCol = pulse ? COL.GOLD : COL.PURPLE_GLOW;
    this.fillRect(bx + 4, by + 4, 2, 2, pipCol);
    this.fillRect(bx + bw - 6, by + 4, 2, 2, pipCol);
    this.fillRect(bx + 4, by + bh - 6, 2, 2, pipCol);
    this.fillRect(bx + bw - 6, by + bh - 6, 2, 2, pipCol);
    this.drawCenteredText5x7('NEW EGG', by + 11, COL.WHITE);

    this.drawCenteredText3x5('TAP TO AWAKEN', 186, COL.SLATE_LIGHT);
  }

  private getActivePetSprite(): { sprite: ColorSprite; scale: number } {
    const sleeping = this.isSleeping();
    const f = Math.floor(this.elapsedMs / (this.sanity < 50 ? 280 : 540)) % 2;

    if (this.stage === LifeStage.EGG) {
      const dur = Math.max(1, this.getCurrentStageDurationMs());
      const cracking = this.stageElapsedMs / dur > 0.65 || this.pokeFlashMs > 0;
      return { sprite: cracking && f === 1 ? SPRITE_EGG_CRACK : SPRITE_EGG_1, scale: 3 };
    }
    if (this.stage === LifeStage.BABY) {
      if (sleeping) return { sprite: SPRITE_BABY_SLEEP, scale: 3 };
      return { sprite: f === 0 ? SPRITE_BABY_1 : SPRITE_BABY_2, scale: 3 };
    }
    if (this.stage === LifeStage.CHILD) {
      if (sleeping) return { sprite: SPRITE_CHILD_SLEEP, scale: 3 };
      return { sprite: f === 0 ? SPRITE_CHILD_1 : SPRITE_CHILD_2, scale: 3 };
    }
    if (this.stage === LifeStage.TEEN) {
      if (sleeping) return { sprite: SPRITE_TEEN_SLEEP, scale: 3 };
      if (this.sanity < 40) {
        return { sprite: f === 0 ? CTHULHU_STARE_1 : CTHULHU_STARE_2, scale: 3 };
      }
      return { sprite: f === 0 ? SPRITE_TEEN_1 : SPRITE_TEEN_2, scale: 3 };
    }
    if (this.stage === LifeStage.ELDER) {
      if (sleeping) return { sprite: SPRITE_ELDER_SLEEP, scale: 3 };
      return { sprite: f === 0 ? SPRITE_ELDER_1 : SPRITE_ELDER_2, scale: 3 };
    }

    // Adult branching forms (curled up when sleeping, or intense stare when Sanity is low!)
    if (sleeping) {
      if (this.adultForm === AdultForm.ASTRAL_DREAMER) {
        return { sprite: SPRITE_ADULT_DREAMER_SLEEP, scale: 3 };
      }
      if (this.adultForm === AdultForm.SHOGGOTH_LORD) {
        return { sprite: SPRITE_ADULT_SHOGGOTH_SLEEP, scale: 3 };
      }
      return { sprite: CTHULHU_SLEEP, scale: 3 };
    }
    if (this.sanity < 45) {
      return { sprite: f === 0 ? CTHULHU_STARE_1 : CTHULHU_STARE_2, scale: 3 };
    }
    if (this.adultForm === AdultForm.ASTRAL_DREAMER) {
      return { sprite: f === 0 ? SPRITE_ADULT_DREAMER_1 : SPRITE_ADULT_DREAMER_2, scale: 3 };
    }
    if (this.adultForm === AdultForm.SHOGGOTH_LORD) {
      return { sprite: f === 0 ? SPRITE_ADULT_SHOGGOTH_1 : SPRITE_ADULT_SHOGGOTH_2, scale: 3 };
    }
    return { sprite: f === 0 ? CTHULHU_IDLE_1 : CTHULHU_IDLE_2, scale: 3 };
  }

  // --- HOME ALTAR VIEW ---
  private renderHome(): void {
    const sleeping = this.isSleeping();
    const mad = this.sanity < 50 && this.stage !== LifeStage.EGG && !sleeping;

    // Subtle circular altar halo
    const auraCol =
      this.evolveFlashMs > 0
        ? COL.GOLD
        : mad
          ? COL.CRIMSON_DARK
          : sleeping
            ? COL.NIGHT_SKY
            : COL.ABYSS_DARK;
    this.drawCircleOutline(AMOLED_CENTER, 102, 42, auraCol);

    // Completely still & curled up when sleeping; gentle roam & bob when awake
    const roamX =
      this.stage === LifeStage.EGG || sleeping || this.mode === GameMode.FEED_ANIM
        ? 0
        : Math.round(Math.sin(this.elapsedMs / 2400) * 10);
    const wobbleX =
      sleeping
        ? 0
        : this.pokeFlashMs > 0 || (this.stage === LifeStage.EGG && Math.floor(this.elapsedMs / 220) % 5 === 0)
          ? Math.floor(this.elapsedMs / 55) % 2 === 0
            ? -2
            : 2
          : 0;
    const bobY = sleeping ? 0 : Math.floor(this.elapsedMs / 480) % 2;

    const { sprite, scale } = this.getActivePetSprite();
    const w = sprite.width * scale;
    const h = sprite.height * scale;
    const drawX = AMOLED_CENTER - (w >> 1) + roamX + wobbleX;
    const baseY = sleeping ? 104 : 102;
    const drawY = baseY - (h >> 1) + bobY;

    // Grounded resting shadow cushion underneath curled-up sleeping form
    if (sleeping) {
      this.fillRect(AMOLED_CENTER - 26, 128, 52, 4, COL.NIGHT_SKY);
      this.fillRect(AMOLED_CENTER - 20, 132, 40, 2, COL.VOID);
    }

    this.drawColorSprite(sprite, drawX, drawY, scale, this.torchesOff ? 0.55 : 1.0);

    // Eating animation offering floating into Cthulhu!
    if (this.mode === GameMode.FEED_ANIM) {
      const foodSprite = this.feedItemType === 'MEAL' ? SPRITE_HUMAN_HEART : SPRITE_RELIC;
      const biteStep = Math.floor((1150 - this.feedAnimTimerMs) / 280);
      if (biteStep < 3) {
        this.drawColorSprite(foodSprite, AMOLED_CENTER + 16 - biteStep * 6, 98, 2);
      }
    }

    // Floating Sleep Zzz runes (when sleepy at night or sleeping peacefully)
    if (this.isNight && this.stage !== LifeStage.EGG) {
      const zFloat = Math.floor(this.elapsedMs / 400) % 4;
      const zCol = sleeping ? COL.PURPLE_GLOW : COL.GOLD;
      this.drawText5x7('Z', AMOLED_CENTER + 34, 72 - zFloat * 2, zCol);
      this.drawText3x5('Z', AMOLED_CENTER + 43, 64 - zFloat * 2, zCol);
      if (!sleeping) {
        this.drawCenteredText3x5('SLEEPY! TURN TORCHES OFF', 143, COL.GOLD);
      }
    }

    // Floating Eldritch Blight (Sickness) Skull Icon beside creature!
    if (this.blightLevel > 0 && this.stage !== LifeStage.EGG) {
      const pulse = Math.floor(this.elapsedMs / 320) % 2;
      this.drawColorSprite(SPRITE_BLIGHT, AMOLED_CENTER - 48, 72 + pulse * 2, 2);
      if (this.blightLevel >= 2) {
        this.drawColorSprite(SPRITE_BLIGHT, AMOLED_CENTER + 32, 74 - pulse * 2, 2);
      }
    }

    // Classic Tamagotchi Floor Ectoplasm Puddles (tappable!)
    for (let i = 0; i < this.ectoplasmCount; i++) {
      const spot = ECTOPLASM_SLOTS[i];
      const squish = Math.floor(this.elapsedMs / 450 + i) % 2;
      this.drawColorSprite(SPRITE_ECTOPLASM, spot.x - 10, spot.y - 8 + squish, 2, this.torchesOff ? 0.5 : 1.0);
    }

    // Egg Stage Hatching Progress Bar (instead of care menu)
    if (this.stage === LifeStage.EGG) {
      const frac = Math.min(1, this.stageElapsedMs / Math.max(1, this.getCurrentStageDurationMs()));
      this.drawCenteredText5x7('ABYSSAL EGG', 148, COL.PURPLE_GLOW);
      this.drawRect(64, 162, 105, 9, COL.ABYSS_BRIGHT);
      this.fillRect(66, 164, Math.round(101 * frac), 5, COL.ABYSS_MINT);
      this.drawCenteredText3x5('TAP / SHAKE TO HATCH', 178, COL.BONE);
      return;
    }

    // Low-Sanity Scrolling Whispers OR Active Care Item Label
    if (mad) {
      this.fillRect(28, 141, 177, 11, COL.VOID);
      this.drawHLine(32, 141, 169, COL.CRIMSON_DARK);
      this.drawHLine(32, 151, 169, COL.CRIMSON_DARK);
      this.drawClippedWhisper(WHISPER_LINES[this.whisperIndex].text, Math.floor(this.whisperScrollX), 143, 32, 200);
    } else if (!this.isNight || sleeping) {
      const rawLabel =
        this.menuIndex === 3
          ? this.torchesOff
            ? 'TORCHES: OFF'
            : 'TORCHES: ON'
          : this.menuIndex === 4 && this.chantLockoutMs > 0
            ? `CHANT ${this.formatLockoutMMSS(this.chantLockoutMs)}`
            : CARE_MENU_ITEMS[this.menuIndex];
      const label = this.formatMenuLabel(rawLabel);
      const labelCol =
        this.menuIndex === 4 && this.chantLockoutMs > 0
          ? COL.CRIMSON_HOT
          : sleeping
            ? COL.PURPLE_GLOW
            : COL.ABYSS_MINT;
      this.drawCenteredText5x7(label, 145, labelCol);
    }

    // Bottom Curved 5-Care Medallion Arc
    this.drawArc(AMOLED_CENTER, AMOLED_CENTER, 108, Math.PI * 0.16, Math.PI * 0.84, COL.ABYSS_DARK);

    const icons = [
      MENU_ICON_SACRIFICE,
      MENU_ICON_CLEANSE,
      MENU_ICON_MEDICINE,
      MENU_ICON_TORCH,
      MENU_ICON_CHANT,
    ];

    for (let i = 0; i < CARE_ARC_POSITIONS.length; i++) {
      const pos = CARE_ARC_POSITIONS[i];
      const selected = i === this.menuIndex;
      const chantLocked = i === 4 && this.chantLockoutMs > 0;

      // Attention highlight if this care action is urgently needed!
      const urgent =
        (i === 0 && this.hunger <= 25) ||
        (i === 1 && (this.ectoplasmCount > 0 || this.tentacleLevel > 30)) ||
        (i === 2 && this.blightLevel > 0) ||
        (i === 3 && this.isNight && !this.torchesOff);

      const pulse = Math.floor(this.elapsedMs / 350) % 2 === 0;
      const ringColor = chantLocked
        ? COL.CRIMSON_DARK
        : selected
          ? COL.ABYSS_MINT
          : urgent && pulse
            ? COL.CRIMSON_HOT
            : COL.ABYSS_DARK;

      this.fillCircle(pos.x, pos.y, pos.r, selected ? COL.PURPLE_DARK : COL.VOID);
      this.drawCircleOutline(pos.x, pos.y, pos.r, ringColor);
      if (selected) this.drawCircleOutline(pos.x, pos.y, pos.r + 2, chantLocked ? COL.CRIMSON_HOT : COL.PURPLE_GLOW);

      const dimIcon = (i === 3 && this.torchesOff) || chantLocked ? 0.35 : 1.0;
      this.drawColorSprite(icons[i], pos.x - 11, pos.y - 11, 2, dimIcon);
      if (chantLocked) {
        this.drawLine(pos.x - 8, pos.y - 8, pos.x + 8, pos.y + 8, COL.CRIMSON_HOT);
        this.drawLine(pos.x + 8, pos.y - 8, pos.x - 8, pos.y + 8, COL.CRIMSON_HOT);
      }
    }
  }

  private drawClippedWhisper(text: string, x: number, y: number, minX: number, maxX: number): void {
    const upper = text.toUpperCase();
    let cx = x | 0;
    for (let i = 0; i < upper.length; i++) {
      const glyph = FONT_5X7[upper[i]] ?? FONT_5X7[' '];
      for (let col = 0; col < 5; col++) {
        const px = cx + col;
        if (px < minX || px > maxX) continue;
        const bits = glyph[col];
        for (let row = 0; row < 7; row++) {
          if ((bits >> row) & 1) this.setPixel(px, y + row, COL.CRIMSON_HOT);
        }
      }
      cx += 6;
    }
  }

  // --- SACRIFICE FEED MENU (Meal vs Snack) ---
  private renderSacrificeMenu(): void {
    this.drawCenteredText5x7(this.formatMenuLabel('SACRIFICE FEED'), 54, COL.CRIMSON_HOT);

    const options = [
      { idx: 0, x: 76, y: 108, sprite: SPRITE_HUMAN_HEART, title: 'MEAL: HUMAN HEART', sub: '+40% HUNGER · SAFE MEAL', col: COL.CRIMSON_HOT },
      { idx: 1, x: 156, y: 108, sprite: SPRITE_RELIC, title: 'SNACK: RELIC', sub: '+15% HNG +12% SAN · 4X BLIGHT', col: COL.GOLD },
    ];

    for (const o of options) {
      const active = o.idx === this.sacrificeChoice;
      this.fillCircle(o.x, o.y, active ? 27 : 22, active ? COL.PURPLE_DARK : COL.VOID);
      this.drawCircleOutline(o.x, o.y, active ? 27 : 22, active ? o.col : COL.ABYSS_DARK);
      if (active) this.drawCircleOutline(o.x, o.y, 29, COL.CRIMSON);
      this.drawColorSprite(o.sprite, o.x - 16, o.y - 16, 2);
    }

    const sel = options[this.sacrificeChoice];
    this.drawCenteredText5x7(sel.title, 142, sel.col);
    this.drawCenteredText3x5(sel.sub, 153, COL.ABYSS_MINT);

    this.fillRect(64, 163, 105, 16, COL.CRIMSON_DARK);
    this.drawRect(64, 163, 105, 16, COL.CRIMSON_HOT);
    this.drawCenteredText5x7('TAP TO FEED', 168, COL.BONE);

    this.drawCenteredText3x5('TAP HERE: BACK', 192, COL.SLATE_LIGHT);
  }

  // --- CHANT PUSH-YOUR-LUCK RITUAL MINI-GAME (3..6 Runes, Endless +6 SAN Bar) ---
  private renderChant(): void {
    // 1. Accumulating Ritual Sanity Bar (Current Sanity + Pending Banked Sanity)
    const bankColor = this.chantBankedSanity > 0 ? COL.GOLD : COL.SLATE_LIGHT;
    this.drawCenteredText3x5(
      `RND ${this.chantRound} · BANK +${this.chantBankedSanity} SAN`,
      44,
      bankColor,
    );
    const barX = 54;
    const barY = 52;
    const barW = 125;
    const innerW = barW - 4;
    const baseW = Math.round(innerW * (Math.min(100, this.sanity) / 100));
    const gainW = Math.min(innerW - baseW, Math.round(innerW * (this.chantBankedSanity / 100)));
    const pulse = Math.floor(this.elapsedMs / 240) % 2 === 0;

    this.fillRect(barX, barY, barW, 8, COL.VOID);
    this.drawRect(barX, barY, barW, 8, this.chantBankedSanity > 0 ? COL.GOLD : COL.PURPLE_MID);
    if (baseW > 0) {
      this.fillRect(barX + 2, barY + 2, baseW, 4, COL.ABYSS_MID);
    }
    if (gainW > 0) {
      this.fillRect(barX + 2 + baseW, barY + 2, gainW, 4, pulse ? COL.ABYSS_MINT : COL.GOLD);
    }

    // 2. Post-Round Decision Screen: Claim Banked Sanity vs Continue Next Round
    if (this.chantPhase === 'DECISION') {
      this.drawCenteredText5x7(`ROUND ${this.chantRound} CLEARED!`, 67, COL.GOLD);
      this.drawCenteredText3x5(
        `NEXT: ${this.chantSeq.length + 1} RUNES · FASTER`,
        79,
        COL.PURPLE_GLOW,
      );

      // Left Button: CLAIM & LEAVE SAFELY
      this.fillRect(34, 98, 78, 50, COL.ABYSS_DARK);
      this.drawRect(34, 98, 78, 50, COL.ABYSS_MINT);
      this.drawText5x7('CLAIM', 58, 106, COL.ABYSS_MINT);
      this.drawText5x7(`+${this.chantBankedSanity} SAN`, 49, 119, COL.WHITE);
      this.drawText3x5('LEAVE SAFE', 53, 134, COL.ABYSS_BRIGHT);

      // Right Button: CONTINUE (PUSH LUCK)
      this.fillRect(121, 98, 78, 50, COL.PURPLE_DARK);
      this.drawRect(121, 98, 78, 50, COL.GOLD);
      this.drawText5x7('CONTINUE', 136, 106, COL.GOLD);
      this.drawText5x7(`ROUND ${this.chantRound + 1}`, 136, 119, COL.WHITE);
      this.drawText3x5('+6 MORE SAN', 138, 134, COL.PURPLE_GLOW);

      this.drawCenteredText3x5('MISS = LOSE BANK & -15 SAN', 162, COL.CRIMSON_HOT);
      this.drawCenteredText3x5(
        this.pacingMode === PacingMode.REALTIME ? 'AND 5 MIN LOCKOUT' : 'AND 30S TEST LOCKOUT',
        173,
        COL.SLATE_LIGHT,
      );
      return;
    }

    // 3. Active Stage-Scaled Radial Rune Ring (3 Baby, 4 Child, 5 Teen, 6 Adult/Elder)
    const header = this.chantPhase === 'SHOWING' ? 'WATCH THE RUNES' : 'TAP THE RUNES';
    this.drawCenteredText5x7(
      header,
      64,
      this.chantPhase === 'SHOWING' ? COL.PURPLE_GLOW : COL.ABYSS_MINT,
    );

    const slots = this.getChantRuneLayout(this.chantRuneCount);
    for (const s of slots) {
      const lit = this.chantLitRune === s.idx;
      this.fillCircle(s.x, s.y, s.r, lit ? s.col : s.dark);
      this.drawCircleOutline(s.x, s.y, s.r, s.col);
      if (lit) this.drawCircleOutline(s.x, s.y, s.r + 3, COL.WHITE);
      this.drawMonoBitmap(s.rune, s.x - 12, s.y - 12, lit ? COL.BLACK : s.col, 2);
    }

    // Central Step Counter inside the Rune Orbit
    const totalSteps = this.chantSeq.length;
    const done = this.chantPhase === 'SHOWING' ? this.chantShowIndex : this.chantInputIndex;
    this.drawCenteredText3x5(`${done}/${totalSteps}`, 130, COL.BONE);

    this.drawCenteredText3x5(
      this.chantBankedSanity > 0 ? 'TAP HERE: ABANDON' : 'TAP HERE: EXIT',
      202,
      COL.SLATE_LIGHT,
    );
  }

  // --- KEEPER'S LEDGER (Tap Top Arc for Full Tamagotchi Stats & Live Clock) ---
  private renderLedger(): void {
    this.drawCenteredText5x7("KEEPER'S LEDGER", 45, COL.GOLD);
    this.drawHLine(52, 55, 129, COL.GOLD_DARK);

    this.drawCenteredText5x7(this.getFormDisplayName().toUpperCase(), 59, COL.ABYSS_MINT);
    this.drawCenteredText3x5(
      `STAGE: ${this.getShortStageName()}  GEN #${this.generation}`,
      69,
      COL.PURPLE_GLOW,
    );

    const dur = Math.max(1, this.getCurrentStageDurationMs());
    const remMs = Math.max(0, dur - this.stageElapsedMs);
    const pct = Math.min(100, Math.round((this.stageElapsedMs / dur) * 100));
    const ageText = this.formatDurationShort(this.totalAgeMs);
    const nextText = this.formatDurationShort(remMs);

    this.drawText3x5(`SANITY:  ${Math.round(this.sanity)}%`, 50, 81, COL.ABYSS_MINT);
    this.drawText3x5(`HUNGER:  ${Math.round(this.hunger)}%`, 124, 81, COL.GOLD);

    this.drawText3x5(`MISSES:  ${this.careMisses}`, 50, 92, this.careMisses >= 4 ? COL.CRIMSON_HOT : COL.BONE);
    this.drawText3x5(`CHANTS:  ${this.chantTraining}`, 124, 92, COL.PURPLE_GLOW);

    this.drawText3x5(`BLIGHT:  ${this.blightLevel > 0 ? 'SICK' : 'NONE'}`, 50, 103, this.blightLevel > 0 ? COL.CRIMSON_HOT : COL.ABYSS_BRIGHT);
    this.drawText3x5(`AGE:     ${ageText}`, 124, 103, COL.BONE);

    // Next Evolution Countdown & Progress Bar
    this.drawCenteredText3x5(`NEXT: ${nextText} (${pct}%)`, 115, COL.GOLD);
    this.drawRect(56, 123, 121, 7, COL.PURPLE_MID);
    this.fillRect(58, 125, Math.round(117 * (pct / 100)), 3, COL.PURPLE_GLOW);

    // Device Battery Charge, Voltage & Status Bar
    const batPct = Math.round(this.batteryPct);
    const batState = this.isCharging
      ? batPct >= 100
        ? 'FULL'
        : 'CHG'
      : batPct <= 20
        ? 'LOW'
        : 'BAT';
    const batCol = this.isCharging
      ? batPct >= 100
        ? COL.ABYSS_MINT
        : COL.CYAN_GLOW
      : batPct <= 20
        ? COL.CRIMSON_HOT
        : batPct <= 45
          ? COL.GOLD
          : COL.ABYSS_MINT;
    this.drawCenteredText3x5(
      `CHARGE: ${batPct}% (${this.getBatteryVoltage().toFixed(2)}V) ${batState}`,
      135,
      batCol,
    );
    this.drawRect(56, 143, 121, 7, COL.SLATE_MID);
    const batFillW = Math.round(117 * (Math.max(0, Math.min(100, this.batteryPct)) / 100));
    if (batFillW > 0) {
      this.fillRect(58, 145, batFillW, 3, batCol);
    }

    // Local RTC Wall Clock & Schedule Window / Chant Lockout Readout
    const clockModeText =
      this.pacingMode === PacingMode.REALTIME
        ? `RTC ${this.formatWallClock()}  ${this.isNight ? 'SLUMBER' : 'AWAKE'}`
        : `TEST SPEED  ${this.isNight ? 'NIGHT' : 'DAY'}`;
    this.drawCenteredText3x5(clockModeText, 156, COL.CYAN_GLOW);
    this.drawCenteredText3x5(
      this.chantLockoutMs > 0
        ? `CHANT LOCKOUT: ${this.formatLockoutMMSS(this.chantLockoutMs)}`
        : this.pacingMode === PacingMode.REALTIME
          ? 'SLEEP WINDOW: 21:00-07:00'
          : '5M/1H/12H/24H/48H IN REAL',
      166,
      this.chantLockoutMs > 0 ? COL.CRIMSON_HOT : COL.SLATE_LIGHT,
    );
    this.drawCenteredText3x5('TAP ANYWHERE TO CLOSE', 184, COL.BONE);
  }

  // --- RADIAL CREEPING TENTACLES ---
  private renderRadialTentacles(): void {
    const tSec = this.elapsedMs / 1000;
    for (const tent of this.tentacles) {
      if (tent.reach <= 0.04) continue;
      const maxLen = tent.reach * 48;
      const cosA = Math.cos(tent.angle);
      const sinA = Math.sin(tent.angle);
      const perpX = -sinA;
      const perpY = cosA;

      const segments = 12;
      for (let i = 0; i <= segments; i++) {
        const f = i / segments;
        const r = AMOLED_RADIUS - f * maxLen;
        const wiggle = Math.sin(tSec * 3.8 + tent.phase + f * 4.2) * (2.2 + f * 4.0);
        const px = Math.round(AMOLED_CENTER + cosA * r + perpX * wiggle);
        const py = Math.round(AMOLED_CENTER + sinA * r + perpY * wiggle);
        const thick = Math.max(1.5, (1 - f * 0.72) * 4.8);

        this.fillCircle(px, py, thick, i % 3 === 0 ? COL.PURPLE_DARK : COL.ABYSS_DARK);
        this.fillCircle(px, py, Math.max(1, thick - 1.4), i % 2 === 0 ? COL.PURPLE_MID : COL.ABYSS_MID);
        if (i === segments) this.fillCircle(px, py, 2, COL.SLIME_GREEN);
      }
    }
  }

  private renderParticlesAndTrails(): void {
    for (const p of this.particles) {
      const fade = p.lifeMs / p.maxLifeMs;
      this.fillRect(Math.round(p.x), Math.round(p.y), 2, 2, scale565(p.color, Math.max(0.3, fade)));
    }
    for (let i = 1; i < this.slashTrail.length; i++) {
      const a = this.slashTrail[i - 1];
      const b = this.slashTrail[i];
      if (Math.hypot(b.x - a.x, b.y - a.y) < 42) {
        this.drawLine(a.x, a.y, b.x, b.y, COL.ABYSS_MINT);
      }
    }
  }

  // --- GIANT ELDRITCH EYE TAKEOVER ("DEFEND YOUR MIND") ---
  private renderEyeTakeover(): void {
    const t = this.eyeIntroTimerMs;
    const openFrac = Math.min(1, t / 480); // Eyelids violently snap open!
    const jitterX = t < 900 ? this.randInt(5) - 2 : 0;
    const jitterY = t < 900 ? this.randInt(5) - 2 : 0;

    for (let y = 0; y < AMOLED_HEIGHT; y++) {
      const dyFromCenter = Math.abs(y - AMOLED_CENTER);
      if (dyFromCenter > openFrac * AMOLED_RADIUS) continue;
      const sy = Math.min(63, Math.max(0, Math.floor(((y + jitterY) * 64) / AMOLED_HEIGHT)));
      const row = ELDRITCH_EYE_64X64[sy];
      const dstRow = y * AMOLED_WIDTH;
      for (let x = 0; x < AMOLED_WIDTH; x++) {
        if (!this.inCircle(x, y)) continue;
        const sx = Math.min(63, Math.max(0, Math.floor(((x + jitterX) * 64) / AMOLED_WIDTH)));
        this.framebuffer[dstRow + x] = ELDRITCH_EYE_PALETTE[row[sx]];
      }
    }

    // Flashing Crimson Banner: "DEFEND YOUR MIND"
    if (t > 320) {
      const flash = Math.floor(t / 130) % 2 === 0;
      this.fillRect(24, 152, 185, 24, COL.BLACK);
      this.drawRect(24, 152, 185, 24, flash ? COL.CRIMSON_HOT : COL.GOLD);
      this.drawCenteredText5x7('DEFEND YOUR MIND', 158, flash ? COL.CRIMSON_HOT : COL.WHITE);
      this.drawCenteredText3x5('SURVIVE TO SAVE SANITY!', 168, COL.GOLD);
    }
  }

  // --- FULL-COLOR 3D DOOM SANITY DEFENSE ("E1M1: THE ABYSS") ---
  private renderDoomDefense(): void {
    const viewH = 182;
    const halfH = viewH >> 1;
    const fov = Math.PI / 3;

    // 1. Ceiling & Floor Gradients
    const psychicPulse = this.doomPsychicGlitchMs > 0;
    for (let y = 0; y < viewH; y++) {
      const rowOffset = y * AMOLED_WIDTH;
      let bgCol: number;
      if (y < halfH) {
        const t = Math.max(0, (halfH - y) / halfH);
        bgCol = psychicPulse
          ? rgb565(Math.round(52 * t), Math.round(16 * t), Math.round(78 * t))
          : rgb565(Math.round(32 * t), Math.round(8 * t), Math.round(38 * t));
      } else {
        const t = Math.max(0, (y - halfH) / halfH);
        bgCol = rgb565(Math.round(34 * t), Math.round(28 * t), Math.round(36 * t));
      }
      for (let x = 0; x < AMOLED_WIDTH; x++) {
        if (this.inCircle(x, y)) this.framebuffer[rowOffset + x] = bgCol;
      }
    }

    // 2. Textured Wall Raycasting
    for (let x = 0; x < AMOLED_WIDTH; x++) {
      const camX = (x / AMOLED_WIDTH) * 2 - 1;
      const rayAngle = this.playerAngle + camX * (fov * 0.5);
      const rayDirX = Math.cos(rayAngle);
      const rayDirY = Math.sin(rayAngle);

      let mapX = Math.floor(this.playerX);
      let mapY = Math.floor(this.playerY);
      const deltaDistX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
      const deltaDistY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);

      let stepX = 0;
      let stepY = 0;
      let sideDistX = 0;
      let sideDistY = 0;
      if (rayDirX < 0) {
        stepX = -1;
        sideDistX = (this.playerX - mapX) * deltaDistX;
      } else {
        stepX = 1;
        sideDistX = (mapX + 1.0 - this.playerX) * deltaDistX;
      }
      if (rayDirY < 0) {
        stepY = -1;
        sideDistY = (this.playerY - mapY) * deltaDistY;
      } else {
        stepY = 1;
        sideDistY = (mapY + 1.0 - this.playerY) * deltaDistY;
      }

      let hit = 0;
      let side = 0;
      let steps = 0;
      while (hit === 0 && steps < 30) {
        steps += 1;
        if (sideDistX < sideDistY) {
          sideDistX += deltaDistX;
          mapX += stepX;
          side = 0;
        } else {
          sideDistY += deltaDistY;
          mapY += stepY;
          side = 1;
        }
        if (mapY < 0 || mapY >= this.doomMap.length || mapX < 0 || mapX >= this.doomMap[0].length) {
          hit = 1;
          break;
        }
        const cell = this.doomMap[mapY][mapX];
        if (cell === 1 || cell === 2 || cell === 3) hit = cell;
      }

      const rawDist = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
      const perpDist = Math.max(0.14, rawDist * Math.cos(rayAngle - this.playerAngle));
      this.zBuffer[x] = perpDist;

      const lineH = Math.floor(viewH / perpDist);
      const drawStart = Math.max(0, Math.floor(-lineH / 2 + halfH));
      const drawEnd = Math.min(viewH - 1, Math.floor(lineH / 2 + halfH));

      let wallX = side === 0 ? this.playerY + rawDist * rayDirY : this.playerX + rawDist * rayDirX;
      wallX -= Math.floor(wallX);
      const texX = Math.min(15, Math.max(0, Math.floor(wallX * 16)));
      const tex = hit === 3 ? TEX_DOOR_565 : hit === 2 ? TEX_HELL_565 : TEX_STONE_565;
      const fog = Math.max(0.18, Math.min(1.0, 1.18 - perpDist * 0.13)) * (side === 1 ? 0.72 : 1.0);

      for (let y = drawStart; y <= drawEnd; y++) {
        if (!this.inCircle(x, y)) continue;
        const d = y - (halfH - lineH / 2);
        const texY = Math.min(15, Math.max(0, Math.floor((d * 16) / Math.max(1, lineH))));
        this.framebuffer[y * AMOLED_WIDTH + x] = scale565(tex[texY][texX], fog);
      }
    }

    // 3. Depth-Sorted Enemies, Projectiles & Arena Pickups
    interface Billboard {
      x: number;
      y: number;
      dist: number;
      sprite: ColorSprite;
      scaleFactor: number;
      yOffsetFrac: number;
      tintCol: number | null;
      fullBright: boolean;
    }

    const billboards: Billboard[] = [];
    const bobWave = Math.sin(this.elapsedMs * 0.006);
    let aliveCount = 0;
    let activeBoss: DoomEnemy | null = null;

    for (const enemy of this.doomEnemies) {
      if (!enemy.alive) continue;
      aliveCount += 1;
      if (enemy.type === 'BOSS') activeBoss = enemy;

      let sprite: ColorSprite = SPRITE_DOOM_DEMON;
      let scaleFactor = 0.92;
      let yOffsetFrac = 0;
      if (enemy.type === 'STALKER') {
        sprite = SPRITE_DOOM_STALKER;
        scaleFactor = 0.88;
        yOffsetFrac = 0.06;
      } else if (enemy.type === 'WRAITH') {
        sprite = SPRITE_DOOM_WRAITH;
        scaleFactor = 0.86;
        yOffsetFrac = -0.14 + bobWave * 0.06;
      } else if (enemy.type === 'BOSS') {
        sprite = SPRITE_DOOM_BOSS;
        scaleFactor = 1.32;
        yOffsetFrac = -0.04;
      }

      const telegraphFlash =
        enemy.telegraphMs > 0 && Math.floor(this.elapsedMs / 90) % 2 === 0 ? COL.GOLD : null;
      billboards.push({
        x: enemy.x,
        y: enemy.y,
        dist: Math.hypot(enemy.x - this.playerX, enemy.y - this.playerY),
        sprite,
        scaleFactor,
        yOffsetFrac,
        tintCol: enemy.hurtTimer > 0 ? COL.WHITE : telegraphFlash,
        fullBright: enemy.type === 'BOSS' && enemy.chargeMs > 0,
      });
    }

    for (const p of this.doomProjectiles) {
      let sprite = SPRITE_FIREBALL;
      let scaleFactor = 0.42;
      if (p.kind === 'PSYCHIC' || p.kind === 'BOSS_ORB') {
        sprite = SPRITE_PSYCHIC_BOLT;
        scaleFactor = p.kind === 'BOSS_ORB' ? 0.52 : 0.44;
      } else if (p.kind === 'PLAYER_PLASMA') {
        sprite = SPRITE_PLASMA_BOLT;
        scaleFactor = 0.36;
      }
      billboards.push({
        x: p.x,
        y: p.y,
        dist: Math.hypot(p.x - this.playerX, p.y - this.playerY),
        sprite,
        scaleFactor,
        yOffsetFrac: 0,
        tintCol: null,
        fullBright: true,
      });
    }

    for (const pk of this.doomPickups) {
      if (!pk.active) continue;
      const sprite =
        pk.kind === 'MEDKIT'
          ? SPRITE_PICKUP_MEDKIT
          : pk.kind === 'CELLS'
            ? SPRITE_PICKUP_CELLS
            : SPRITE_PICKUP_OVERCHARGE;
      billboards.push({
        x: pk.x,
        y: pk.y,
        dist: Math.hypot(pk.x - this.playerX, pk.y - this.playerY),
        sprite,
        scaleFactor: 0.44,
        yOffsetFrac: 0.24 + bobWave * 0.05,
        tintCol: null,
        fullBright: true,
      });
    }

    billboards.sort((a, b) => b.dist - a.dist);

    for (const b of billboards) {
      const dx = b.x - this.playerX;
      const dy = b.y - this.playerY;
      let angleDiff = Math.atan2(dy, dx) - this.playerAngle;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      if (Math.abs(angleDiff) > fov * 0.78 || b.dist < 0.24) continue;

      const screenX = Math.floor((0.5 + angleDiff / fov) * AMOLED_WIDTH);
      const spriteSize = Math.min(156, Math.max(8, Math.floor((viewH / b.dist) * b.scaleFactor)));
      const startX = screenX - Math.floor(spriteSize / 2);
      const startY = Math.floor(halfH - spriteSize / 2 + spriteSize * b.yOffsetFrac);
      const shade = b.fullBright ? 1.0 : Math.max(0.28, Math.min(1.0, 1.15 - b.dist * 0.12));

      for (let sx = 0; sx < spriteSize; sx++) {
        const px = startX + sx;
        if (px < 0 || px >= AMOLED_WIDTH || b.dist >= this.zBuffer[px]) continue;
        const tx = Math.floor((sx / spriteSize) * b.sprite.width);
        for (let sy = 0; sy < spriteSize; sy++) {
          const py = startY + sy;
          if (py < 0 || py >= viewH) continue;
          const ty = Math.floor((sy / spriteSize) * b.sprite.height);
          const idx = b.sprite.pixels[ty][tx];
          if (idx === 0) continue;
          this.setPixel(px, py, b.tintCol !== null ? b.tintCol : scale565(b.sprite.palette[idx], shade));
        }
      }
    }

    // 4. Smart Crosshair Assist Reticle + Active Weapon Viewmodel
    const overcharged = this.doomOverchargeMs > 0;
    const aimTarget = this.findDoomAimAssistTarget(this.doomWeapon === 'PLASMA' ? 8.5 : 7.5);
    const crossCol = aimTarget
      ? overcharged
        ? COL.GOLD
        : COL.CRIMSON_HOT
      : overcharged
        ? COL.GOLD
        : this.doomWeapon === 'PLASMA'
          ? COL.CYAN_GLOW
          : COL.ABYSS_MINT;
    this.drawHLine(AMOLED_CENTER - 4, halfH, 3, crossCol);
    this.drawHLine(AMOLED_CENTER + 2, halfH, 3, crossCol);
    this.drawVLine(AMOLED_CENTER, halfH - 4, 3, crossCol);
    this.drawVLine(AMOLED_CENTER, halfH + 2, 3, crossCol);
    if (aimTarget) {
      // Target-lock corner brackets + hot center dot
      this.setPixel(AMOLED_CENTER, halfH, COL.WHITE);
      this.drawHLine(AMOLED_CENTER - 7, halfH - 6, 3, crossCol);
      this.drawVLine(AMOLED_CENTER - 7, halfH - 6, 3, crossCol);
      this.drawHLine(AMOLED_CENTER + 5, halfH - 6, 3, crossCol);
      this.drawVLine(AMOLED_CENTER + 7, halfH - 6, 3, crossCol);
      this.drawHLine(AMOLED_CENTER - 7, halfH + 6, 3, crossCol);
      this.drawVLine(AMOLED_CENTER - 7, halfH + 4, 3, crossCol);
      this.drawHLine(AMOLED_CENTER + 5, halfH + 6, 3, crossCol);
      this.drawVLine(AMOLED_CENTER + 7, halfH + 4, 3, crossCol);
    }

    const bobX = Math.round(Math.cos(this.playerWalkPhase) * 3);
    const bobY = Math.round(Math.abs(Math.sin(this.playerWalkPhase)) * 3);
    const maxRecoil = this.doomWeapon === 'PLASMA' ? 145 : 270;
    const recoilY = this.doomRecoilMs > 0 ? Math.round((this.doomRecoilMs / maxRecoil) * 9) : 0;
    const gunX = AMOLED_CENTER - 28 + bobX;
    const gunY = viewH - 44 + bobY + recoilY;

    if (this.doomMuzzleMs > 0) {
      const fx = AMOLED_CENTER + bobX;
      const fy = gunY - 2;
      if (this.doomMuzzleWeapon === 'PLASMA') {
        this.fillCircle(fx, fy, 14, COL.ABYSS_MID);
        this.fillCircle(fx, fy, 10, COL.CYAN_GLOW);
        this.fillCircle(fx, fy, 5, COL.WHITE);
        this.drawLine(fx - 18, fy, fx + 18, fy, COL.CYAN_GLOW);
        this.drawLine(fx, fy - 16, fx, fy + 8, COL.WHITE);
      } else {
        this.fillCircle(fx, fy, 16, overcharged ? COL.GOLD : COL.CRIMSON);
        this.fillCircle(fx, fy, 11, COL.ORANGE);
        this.fillCircle(fx, fy, 7, COL.YELLOW);
        this.fillCircle(fx, fy, 3, COL.WHITE);
        this.drawLine(fx - 20, fy, fx + 20, fy, COL.YELLOW);
        this.drawLine(fx, fy - 18, fx, fy + 10, COL.WHITE);
      }
    }
    this.drawColorSprite(
      this.doomWeapon === 'PLASMA' ? SPRITE_DOOM_PLASMA_GUN : SPRITE_DOOM_GUN_COLOR,
      gunX,
      gunY,
      2,
    );

    // Rim Feedback Flashes (Hurt / Pickup / Psychic Static)
    if (this.doomHurtFlashMs > 0) {
      this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, COL.CRIMSON_HOT);
      this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 112, COL.CRIMSON);
    } else if (this.doomPickupFlashMs > 0) {
      this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, this.doomPickupFlashCol);
      this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 112, this.doomPickupFlashCol);
    }
    if (psychicPulse) {
      for (let i = 0; i < 6; i++) {
        const gy = 30 + ((Math.floor(this.elapsedMs / 30) * 19 + i * 27) % 140);
        this.drawHLine(32 + ((i * 23) % 80), gy, 28 + (i % 3) * 14, COL.PURPLE_GLOW);
      }
    }

    // 5. Directional Hit Indicator Arcs, Corner Mini-Radar & Translucent Virtual Thumbstick
    this.renderDoomHitIndicators();
    this.renderDoomRadar();

    if (this.touchActive && this.touchStartedInDoomViewport && this.touchMovedDist >= 6) {
      const stickCol = this.doomWeapon === 'PLASMA' ? COL.CYAN_GLOW : COL.ABYSS_MINT;
      const sx = Math.round(this.touchStartX);
      const sy = Math.min(viewH - 2, Math.round(this.touchStartY));
      const tx = Math.round(this.touchLastX);
      const ty = Math.min(viewH - 2, Math.round(this.touchLastY));

      this.fillTranslucentCircle(sx, sy, 18, stickCol, 0.14, viewH);
      this.drawTranslucentCircleOutline(sx, sy, 18, stickCol, 0.48, viewH);
      this.fillTranslucentCircle(sx, sy, 2, COL.WHITE, 0.45, viewH);
      this.fillTranslucentCircle(tx, ty, 4, stickCol, 0.72, viewH);
      this.blendPixel(tx, ty, COL.WHITE, 0.85, viewH);
    }

    // 6. Top Apex Wave / Boss HP / Overcharge Header
    if (activeBoss) {
      this.drawCenteredText3x5('BOSS · OVERMIND', 8, COL.CRIMSON_HOT);
      const bx = 76;
      const by = 16;
      const bw = 81;
      const fillW = Math.max(0, Math.round(((bw - 2) * activeBoss.hp) / activeBoss.maxHp));
      this.fillRect(bx, by, bw, 6, COL.BLACK);
      this.drawRect(bx, by, bw, 6, COL.CRIMSON_HOT);
      if (fillW > 0) {
        this.fillRect(bx + 1, by + 1, fillW, 4, activeBoss.hp <= activeBoss.maxHp * 0.5 ? COL.GOLD : COL.CRIMSON_HOT);
      }
    } else if (this.doomWavePauseMs > 0) {
      this.drawCenteredText3x5(`WAVE ${this.doomWave}/4 NEXT`, 9, COL.GOLD);
      this.drawCenteredText3x5(`KILLS:${this.doomKills}`, 17, COL.ABYSS_MINT);
    } else {
      this.drawCenteredText3x5(`W${this.doomWave}/4 · ${aliveCount} LEFT`, 9, COL.CRIMSON_HOT);
      if (overcharged) {
        const ovrSec = Math.ceil(this.doomOverchargeMs / 1000);
        this.drawCenteredText3x5(`OVR 2X · ${ovrSec}S`, 17, COL.GOLD);
      } else {
        this.drawCenteredText3x5(`KILLS:${this.doomKills}`, 17, COL.GOLD);
      }
    }

    // 7. Streamlined Doom Status Bar HUD tucked cleanly into the lower circular chord
    this.fillRect(0, viewH, AMOLED_WIDTH, AMOLED_HEIGHT - viewH, COL.SLATE_DARK);
    this.drawHLine(0, viewH, AMOLED_WIDTH, COL.SLATE_LIGHT);
    this.drawHLine(0, viewH + 1, AMOLED_WIDTH, COL.SLATE_MID);

    // Left Flank: Clean MIND HP % Readout + Bar
    const hpLow = this.defenseHp <= 40;
    const hpCol = hpLow ? COL.ORANGE : COL.CRIMSON_HOT;
    this.fillRect(43, viewH + 4, 50, 30, COL.BLACK);
    this.drawRect(43, viewH + 4, 50, 30, hpLow ? COL.ORANGE : COL.SLATE_MID);
    this.drawText3x5('MIND HP', 55, viewH + 7, COL.SLATE_LIGHT);
    const hpStr = `${this.defenseHp}%`;
    const hpStrW = hpStr.length * 6 - 1;
    this.drawText5x7(hpStr, 43 + Math.floor((50 - hpStrW) / 2), viewH + 14, hpCol);
    this.fillRect(48, viewH + 24, 40, 5, COL.VOID);
    this.drawRect(48, viewH + 24, 40, 5, COL.SLATE_MID);
    const hpFill = Math.max(0, Math.round((38 * this.defenseHp) / 100));
    if (hpFill > 0) {
      this.fillRect(49, viewH + 25, hpFill, 3, hpCol);
    }

    // Center Focal Anchor: Enlarged Cultist Mugshot (Tap to Fire) + FLEE below once Wave 1 cleared
    this.fillRect(96, viewH + 3, 40, 32, COL.BLACK);
    this.drawRect(
      96,
      viewH + 3,
      40,
      32,
      this.doomHurtFlashMs > 0 ? COL.CRIMSON_HOT : overcharged ? COL.GOLD : COL.SLATE_LIGHT,
    );
    const faceSprite =
      this.doomHurtFlashMs > 0 || hpLow
        ? SPRITE_HUD_FACE_HURT
        : overcharged
          ? SPRITE_HUD_FACE_OVERCHARGE
          : SPRITE_HUD_FACE_OK;
    this.drawColorSprite(faceSprite, 102, viewH + 5, 2);

    const canEscape = this.doomWave >= 2;
    if (canEscape) {
      this.fillRect(95, viewH + 37, 42, 11, COL.ABYSS_DARK);
      this.drawRect(95, viewH + 37, 42, 11, COL.ABYSS_MINT);
      this.drawCenteredText3x5('FLEE', viewH + 40, COL.ABYSS_MINT);
    } else {
      this.drawCenteredText3x5('HOLD W1', viewH + 39, COL.SLATE_LIGHT);
    }

    // Right Flank: Active Weapon & Plasma Cells (Tap or Shake to Swap)
    const isPlasma = this.doomWeapon === 'PLASMA';
    const hasCells = this.doomPlasmaCells > 0;
    this.fillRect(139, viewH + 4, 50, 30, COL.BLACK);
    this.drawRect(
      139,
      viewH + 4,
      50,
      30,
      overcharged ? COL.GOLD : isPlasma ? COL.CYAN_GLOW : COL.SLATE_MID,
    );
    const wpnTitle =
      overcharged && Math.floor(this.elapsedMs / 280) % 2 === 0
        ? `OVR ${Math.ceil(this.doomOverchargeMs / 1000)}S`
        : isPlasma
          ? 'PLASMA'
          : 'SCATTER';
    const wpnTitleW = wpnTitle.length * 4 - 1;
    this.drawText3x5(
      wpnTitle,
      139 + Math.floor((50 - wpnTitleW) / 2),
      viewH + 7,
      overcharged ? COL.GOLD : isPlasma ? COL.CYAN_GLOW : COL.GOLD,
    );
    const cellLabel = `CELL:${this.doomPlasmaCells}`;
    const cellW = cellLabel.length * 4 - 1;
    this.drawText3x5(
      cellLabel,
      139 + Math.floor((50 - cellW) / 2),
      viewH + 15,
      hasCells ? COL.CYAN_GLOW : COL.SLATE_LIGHT,
    );
    const swapLabel = isPlasma ? 'SWAP:SG' : hasCells ? 'SWAP:PL' : 'NO CELL';
    const swapW = swapLabel.length * 4 - 1;
    this.drawText3x5(
      swapLabel,
      139 + Math.floor((50 - swapW) / 2),
      viewH + 24,
      isPlasma ? COL.GOLD : hasCells ? COL.ABYSS_MINT : COL.SLATE_MID,
    );
  }

  private renderDoomRadar(): void {
    const cx = 176;
    const cy = 52;
    const r = 17;
    const scale = 3.4;

    this.fillCircle(cx, cy, r, COL.BLACK);
    this.drawCircleOutline(cx, cy, r, COL.PURPLE_MID);

    const cosA = Math.cos(this.playerAngle);
    const sinA = Math.sin(this.playerAngle);

    const toRadar = (wx: number, wy: number): { x: number; y: number; dist: number } => {
      const dx = wx - this.playerX;
      const dy = wy - this.playerY;
      const forward = dx * cosA + dy * sinA;
      const right = -dx * sinA + dy * cosA;
      const rx = right * scale;
      const ry = -forward * scale;
      return { x: rx, y: ry, dist: Math.hypot(rx, ry) };
    };

    // Plot nearby walls and sanctum doors
    const pxCell = Math.floor(this.playerX);
    const pyCell = Math.floor(this.playerY);
    for (let my = pyCell - 5; my <= pyCell + 5; my++) {
      if (my < 0 || my >= this.doomMap.length) continue;
      for (let mx = pxCell - 5; mx <= pxCell + 5; mx++) {
        if (mx < 0 || mx >= this.doomMap[0].length) continue;
        const cell = this.doomMap[my][mx];
        if (cell === 0 || cell === 4) continue;
        const pt = toRadar(mx + 0.5, my + 0.5);
        if (pt.dist > r - 2) continue;
        const rx = Math.round(cx + pt.x);
        const ry = Math.round(cy + pt.y);
        const col = cell === 3 ? COL.PURPLE_GLOW : COL.SLATE_MID;
        this.fillRect(rx, ry, 2, 2, col);
      }
    }

    // Plot active arena pickups
    for (const pk of this.doomPickups) {
      if (!pk.active) continue;
      const pt = toRadar(pk.x, pk.y);
      if (pt.dist > r - 2) continue;
      const col = pk.kind === 'MEDKIT' ? COL.ABYSS_MINT : pk.kind === 'CELLS' ? COL.CYAN_GLOW : COL.GOLD;
      this.fillRect(Math.round(cx + pt.x), Math.round(cy + pt.y), 2, 2, col);
    }

    // Plot alive enemies (Boss and last 1-2 remaining foes clamp to rim so side-room enemies are always trackable)
    const bossPulse = Math.floor(this.elapsedMs / 180) % 2 === 0;
    let aliveOnRadar = 0;
    for (const e of this.doomEnemies) {
      if (e.alive) aliveOnRadar += 1;
    }
    const clampLastFoes = aliveOnRadar <= 2;

    for (const enemy of this.doomEnemies) {
      if (!enemy.alive) continue;
      const pt = toRadar(enemy.x, enemy.y);
      if (enemy.type === 'BOSS') {
        const clampedDist = Math.min(r - 2.5, pt.dist);
        const k = pt.dist > 0.01 ? clampedDist / pt.dist : 0;
        const bx = Math.round(cx + pt.x * k);
        const by = Math.round(cy + pt.y * k);
        this.fillRect(bx - 1, by - 1, 3, 3, bossPulse ? COL.GOLD : COL.CRIMSON_HOT);
      } else if (pt.dist <= r - 2 || clampLastFoes) {
        const clampedDist = Math.min(r - 2.5, pt.dist);
        const k = pt.dist > 0.01 ? clampedDist / pt.dist : 0;
        const ex = Math.round(cx + pt.x * k);
        const ey = Math.round(cy + pt.y * k);
        const col = enemy.type === 'WRAITH' ? COL.PURPLE_GLOW : COL.CRIMSON_HOT;
        this.fillRect(ex, ey, 2, 2, col);
      }
    }

    // Center player arrow (always pointing straight up = heading-up)
    this.setPixel(cx, cy - 2, COL.ABYSS_MINT);
    this.fillRect(cx - 1, cy - 1, 3, 2, COL.WHITE);
  }

  private renderDoomHitIndicators(): void {
    for (const ind of this.doomHitIndicators) {
      const frac = ind.timerMs / ind.maxMs;
      const col = frac > 0.62 ? COL.CRIMSON_HOT : frac > 0.28 ? COL.CRIMSON : COL.CRIMSON_DARK;
      const tipCol = frac > 0.62 ? COL.WHITE : COL.CRIMSON_HOT;
      const centerAngle = ind.relAngle - Math.PI / 2;
      const halfArc = 0.34;

      for (let a = centerAngle - halfArc; a <= centerAngle + halfArc; a += 0.025) {
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        for (let rr = 109; rr <= 113; rr++) {
          this.setPixel(Math.round(AMOLED_CENTER + ca * rr), Math.round(AMOLED_CENTER + sa * rr), col);
        }
      }

      // Bold directional pointer notch pointing toward the attacker
      const tipX = Math.round(AMOLED_CENTER + Math.cos(centerAngle) * 103);
      const tipY = Math.round(AMOLED_CENTER + Math.sin(centerAngle) * 103);
      const leftX = Math.round(AMOLED_CENTER + Math.cos(centerAngle - 0.08) * 109);
      const leftY = Math.round(AMOLED_CENTER + Math.sin(centerAngle - 0.08) * 109);
      const rightX = Math.round(AMOLED_CENTER + Math.cos(centerAngle + 0.08) * 109);
      const rightY = Math.round(AMOLED_CENTER + Math.sin(centerAngle + 0.08) * 109);
      this.drawLine(leftX, leftY, tipX, tipY, tipCol);
      this.drawLine(rightX, rightY, tipX, tipY, tipCol);
    }
  }

  // --- SECRET ELDER ASCENSION DEPARTURE ---
  private renderAscension(): void {
    const frac = Math.min(1, this.ascensionTimerMs / 3600);
    // Ascending starlight beam
    this.fillRect(AMOLED_CENTER - 20, 0, 40, AMOLED_HEIGHT, COL.VOID);
    this.drawVLine(AMOLED_CENTER - 20, 0, AMOLED_HEIGHT, COL.GOLD_DARK);
    this.drawVLine(AMOLED_CENTER + 20, 0, AMOLED_HEIGHT, COL.GOLD_DARK);

    const riseY = Math.round(92 - frac * 110);
    this.drawColorSprite(SPRITE_ELDER_1, AMOLED_CENTER - 36, riseY, 3);

    this.drawCenteredText5x7("ASCENDED TO R'LYEH!", 142, COL.GOLD);
    this.drawCenteredText3x5(`GENERATION #${this.generation + 1} EGG LEFT`, 158, COL.ABYSS_MINT);
  }

  // --- FULL-COLOR JUMPSCARE ---
  private renderJumpscare(): void {
    const t = this.jumpscareTimerMs;
    if (t < 2400) {
      this.renderCurvedStatusBar();
      const pulse = Math.floor(t / 425) % 2;
      this.drawColorSprite(pulse === 0 ? CTHULHU_STARE_1 : CTHULHU_STARE_2, AMOLED_CENTER - 36, 72, 3);
      this.drawCenteredText5x7('...', 162, COL.CRIMSON_HOT, 2);
      return;
    }
    if (t < 2800) {
      this.clearBuffer(COL.BLACK);
      return;
    }

    const flickerInvert = Math.floor((t - 2800) / 75) % 2 === 1;
    const jitterX = this.randInt(7) - 3;
    const jitterY = this.randInt(5) - 2;

    for (let y = 0; y < AMOLED_HEIGHT; y++) {
      const sy = Math.min(63, Math.max(0, Math.floor(((y + jitterY) * 64) / AMOLED_HEIGHT)));
      const row = JUMPSCARE_MAW_64X64[sy];
      const dstRow = y * AMOLED_WIDTH;
      for (let x = 0; x < AMOLED_WIDTH; x++) {
        if (!this.inCircle(x, y)) continue;
        const sx = Math.min(63, Math.max(0, Math.floor(((x + jitterX) * 64) / AMOLED_WIDTH)));
        const col = JUMPSCARE_PALETTE[row[sx]];
        this.framebuffer[dstRow + x] = flickerInvert ? invert565(col) : col;
      }
    }
  }

  // --- "YOU WENT INSANE" GAME OVER ---
  private renderGameOver(): void {
    for (let y = 10; y < AMOLED_HEIGHT - 10; y += 4) {
      if ((y + Math.floor(this.elapsedMs / 80)) % 9 === 0) {
        const sx = 24 + this.randInt(140);
        this.drawHLine(sx, y, 16 + this.randInt(38), y % 8 === 0 ? COL.CRIMSON : COL.PURPLE_MID);
      }
    }

    this.drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 108, COL.CRIMSON);
    this.fillRect(32, 64, 169, 102, COL.BLACK);
    this.drawRect(32, 64, 169, 102, COL.CRIMSON_HOT);
    this.drawRect(35, 67, 163, 96, COL.PURPLE_MID);

    const glitchY = Math.floor(this.elapsedMs / 130) % 5 === 0 ? 1 : 0;
    this.drawCenteredText5x7('YOU WENT', 78, COL.CRIMSON_HOT, 2);
    this.drawCenteredText5x7('INSANE', 98 + glitchY, COL.BONE, 2);

    this.drawCenteredText3x5(`${this.getFormDisplayName().toUpperCase()} · GEN #${this.generation}`, 124, COL.GOLD);
    this.drawCenteredText3x5(`CULTIST #${this.cultistNumber} LOST`, 134, COL.PURPLE_GLOW);
    if (this.gameOverTimerMs > 1200 && Math.floor(this.elapsedMs / 380) % 2 === 0) {
      this.drawCenteredText5x7('TAP FOR NEW EGG', 148, COL.ABYSS_MINT);
    }
  }
}
