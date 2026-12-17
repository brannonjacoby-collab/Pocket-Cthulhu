#pragma once

#include <stdint.h>
#include <stddef.h>
#include <string>
#include <vector>
#include "sprites.h"

constexpr int AMOLED_WIDTH = 233;
constexpr int AMOLED_HEIGHT = 233;
constexpr int AMOLED_CENTER = 116;
constexpr int AMOLED_RADIUS = 116;
constexpr float AMOLED_RADIUS_SQ = 116.5f * 116.5f;
constexpr int DOOM_MAP_SIZE = 12;

enum class ButtonId : uint8_t {
  A = 0, // Cycle / Turn Left
  B = 1, // Confirm / Fire
  C = 2, // Cancel / Turn Right
  L = 3, // Move Forward
  R = 4, // Use / Open Door
};

enum class SoundId : uint16_t {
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
};

enum class LifeStage : uint8_t {
  EGG = 0,
  BABY = 1,
  CHILD = 2,
  TEEN = 3,
  ADULT = 4,
  ELDER = 5,
};

enum class AdultForm : uint8_t {
  NONE = 0,
  ASTRAL_DREAMER = 1,
  GREAT_OLD_ONE = 2,
  SHOGGOTH_LORD = 3,
  COSMIC_ELDER = 4,
};

enum class PacingMode : uint8_t {
  TEST_FAST = 0,
  REALTIME = 1,
};

enum class GameMode : uint8_t {
  HOME = 0,
  SACRIFICE_MENU = 1,
  FEED_ANIM = 2,
  CHANT = 3,
  LEDGER = 4,
  EYE_TAKEOVER = 5,
  DOOM_TOME = 6,
  JUMPSCARE = 7,
  GAME_OVER = 8,
  ASCENSION = 9,
  POWERED_OFF = 10,
  BOOTING = 11,
  START_SCREEN = 12,
  POWERING_OFF = 13,
  INTRO_SPLASH = 14,
};

enum class ActiveHex : uint8_t {
  NONE = 0,
  INVERT_DISPLAY = 1,
  CORRUPT_TEXT = 2,
  SWAP_AC = 3,
};

class AudioHAL {
public:
  virtual ~AudioHAL() = default;
  virtual void playSound(SoundId soundId) = 0;
  virtual void stopAll() {}
};

// Binary-safe NVS save structure (mirrors PetSaveData v2)
struct PetSaveData {
  uint32_t magic;
  uint32_t version;
  uint64_t savedAtMs;
  int32_t savedWallClockMinutes;
  uint8_t stage;
  uint8_t adultForm;
  uint8_t pacingMode;
  uint8_t isNight;
  uint8_t torchesOff;
  uint8_t hasInProgressPet;
  uint8_t poweredOff;
  uint8_t isCharging;
  int32_t generation;
  int32_t cultistNumber;
  float sanity;
  float hunger;
  int32_t careMisses;
  int32_t chantTraining;
  int32_t snackStreak;
  int32_t blightLevel;
  int32_t ectoplasmCount;
  float tentacleLevel;
  double stageElapsedMs;
  double totalAgeMs;
  double dayNightElapsedMs;
  double chantLockoutMs;
  float batteryPct;
};

constexpr uint32_t PET_SAVE_MAGIC = 0x50435448u; // "PCTH"
constexpr uint32_t PET_SAVE_VERSION = 2u;

struct EngineSnapshot {
  GameMode mode;
  LifeStage stage;
  std::string stageLabel;
  std::string formName;
  AdultForm adultForm;
  int generation;
  int cultistNumber;
  PacingMode pacingMode;
  int sanity;
  int hunger;
  int careMisses;
  int chantTraining;
  int chantLockoutSec;
  int blightLevel;
  int ectoplasmCount;
  int tentacleLevel;
  bool isNight;
  bool torchesOff;
  bool isSleeping;
  int stageProgressPct;
  std::string wallClockText;
  std::string nextStageRemainingText;
  std::string scheduleLabel;
  ActiveHex activeHex;
  bool controlsSwapped;
  bool displayInverted;
  float displayContrast;
  bool displayFlashWhite;
  float vibrateIntensity;
  int defenseSurvivedSec;
  int doomKills;
  int batteryPct;
  std::string batteryVoltageText;
  bool isCharging;
  bool isPoweredOff;
  bool hasInProgressPet;
};

class CthulhuEngine {
public:
  uint16_t* framebuffer = nullptr;

  // Hardware output registers
  bool displayInverted = false;
  float displayContrast = 1.0f;
  bool displayFlashWhite = false;
  float vibrateIntensity = 0.0f;

  CthulhuEngine(AudioHAL* audio, uint32_t seed = 0x5f3759dfu, int initialWallClockMinutes = 12 * 60);
  ~CthulhuEngine();

  // Persistence API
  PetSaveData exportSaveState(uint64_t nowMs) const;
  void importSaveState(const PetSaveData& data, uint64_t nowMs, int nowWallClockMinutes = -1);
  bool consumePersistRequest();

  // Input API
  void setButtonState(ButtonId physicalBtn, bool isDown);
  void onTouchDown(int x, int y);
  void onTouchMove(int x, int y);
  void onTouchUp(int x, int y);
  void triggerImuShake();

  // Hardware Power & Battery Telemetry API (AXP2101 PMU integration)
  void setBatteryTelemetry(float pct, float voltageV, bool charging);
  void setBatteryLevel(float pct);
  void setCharging(bool charging);
  void toggleCharging();
  void pressPowerButton();
  float getBatteryVoltage() const;

  // Game control / debug API
  void setPacingMode(PacingMode mode, int wallClockMinutes = -1);
  void exitDoomTome();
  void swapDoomWeapon();
  void replayIntroSplash();
  void debugAdvanceStage();
  void debugFastForwardHours(int hours = 4);
  void debugToggleNight();
  void debugInflictBlight();
  void debugDropWaste();
  void debugTriggerDefendMind();
  void debugTriggerJumpscare();
  void debugDrainSanity(float amount = 25.0f);
  void debugResetNewEgg();
  void debugFreshBoot();

  // Simulation tick & snapshot
  bool isSleeping() const;
  EngineSnapshot getSnapshot() const;
  void tick(float rawDtMs, int wallClockMinutes = -1);
  void showBanner(const std::string& text, uint16_t color = COL::ABYSS_MINT, float durationMs = 1500.0f);

private:
  enum class DoomEnemyType : uint8_t { STALKER, IMP, WRAITH, BOSS };
  enum class DoomWeaponKind : uint8_t { SCATTER, PLASMA };
  enum class DoomProjectileKind : uint8_t { FIREBALL, PSYCHIC, BOSS_ORB, PLAYER_PLASMA };
  enum class DoomPickupKind : uint8_t { MEDKIT, CELLS, OVERCHARGE };
  enum class ChantPhase : uint8_t { SHOWING, PLAYER_INPUT, DECISION };
  enum class FeedItemType : uint8_t { MEAL, SNACK };
  enum class ShutdownReason : uint8_t { MANUAL, LOW_BATTERY };
  enum class OffScreenPeekMode : uint8_t { NONE, CHARGING, EMPTY };
  enum class DoomOutcome : uint8_t { BOSS_VICTORY, FLEE_ESCAPE, COMBAT_DEFEAT };

  struct DoomEnemy {
    DoomEnemyType type;
    float x, y;
    int hp, maxHp;
    bool alive;
    float hurtTimer;
    float fireCooldown;
    float telegraphMs;
    float chargeMs;
    int attackCycle;
  };

  struct DoomProjectile {
    DoomProjectileKind kind;
    float x, y, vx, vy;
    int damage;
    bool fromPlayer;
    bool alive;
  };

  struct DoomPickup {
    DoomPickupKind kind;
    float x, y;
    bool active;
  };

  struct DoomHitIndicator {
    float relAngle;
    float timerMs;
    float maxMs;
  };

  struct Particle {
    float x, y, vx, vy;
    uint16_t color;
    float lifeMs, maxLifeMs;
  };

  struct SlashPoint {
    int x, y;
    float lifeMs;
  };

  struct RadialTentacle {
    float angle;
    float reach;
    float phase;
  };

  struct ChantSlot {
    int idx;
    int x, y, r;
    const MonoBitmap* rune;
    uint16_t col;
    uint16_t dark;
  };

  struct PacingConfig {
    double eggMs;
    double babyMs;
    double childMs;
    double teenMs;
    double adultToElderMs;
    double elderToAscendMs;
    float hungerDrainPerSec;
    float sanityDrainBasePerSec;
    double wasteIntervalMs;
    double dayLengthMs;
    double nightLengthMs;
    double careMissIntervalMs;
  };

  static const PacingConfig& getPacingConfig(PacingMode mode);

  // Lifecycle state
  LifeStage stage = LifeStage::EGG;
  AdultForm adultForm = AdultForm::NONE;
  int generation = 1;
  int cultistNumber = 1;
  PacingMode pacingMode = PacingMode::REALTIME;
  double stageElapsedMs = 0.0;
  double totalAgeMs = 0.0;

  // Core care meters
  float sanity = 95.0f;
  float hunger = 80.0f;
  int careMisses = 0;
  int chantTraining = 0;
  int snackStreak = 0;
  int blightLevel = 0;
  int ectoplasmCount = 0;
  float tentacleLevel = 0.0f;

  // Day/Night & Wall Clock
  bool isNight = false;
  bool torchesOff = false;
  double dayNightElapsedMs = 0.0;
  int wallClockMinutes = 12 * 60;
  int8_t nightOverride = -1;       // -1 = null, 0 = false, 1 = true
  int8_t lastWallClockIsNight = -1;

  // Timers
  double wasteTimerMs = 0.0;
  double neglectAccumMs = 0.0;
  float cleanseWaveMs = 0.0f;
  float evolveFlashMs = 0.0f;
  float pokeFlashMs = 0.0f;
  float shakeFeedbackMs = 0.0f;
  float feedAnimTimerMs = 0.0f;
  FeedItemType feedItemType = FeedItemType::MEAL;
  bool feedHeartToggle = false;
  bool eggStirVoiced = false;
  bool eggCrackVoiced = false;
  bool hungryCallVoiced = false;
  bool torchesWarnVoiced = false;
  float doomKillVoiceCooldownMs = 0.0f;

  // Radial tentacles
  RadialTentacle tentacles[8];

  // UI & State Machine
  GameMode mode = GameMode::BOOTING;
  double elapsedMs = 0.0;
  double idleMs = 0.0;
  int menuIndex = 0;
  int sacrificeChoice = 0;

  // Power & PMU telemetry
  float batteryPct = 88.0f;
  float externalVoltageV = 0.0f;
  bool hasExternalPmu = false;
  bool isCharging = false;
  bool poweredOff = false;
  bool hasInProgressPet = false;
  bool lowBatteryWarned = false;
  float bootTimerMs = 0.0f;
  bool bootFromStasis = false;
  float shutdownTimerMs = 0.0f;
  ShutdownReason shutdownReason = ShutdownReason::MANUAL;
  float offScreenPeekMs = 0.0f;
  OffScreenPeekMode offScreenPeekMode = OffScreenPeekMode::NONE;
  bool persistRequested = false;

  // Intro splash
  int introSlide = 0;
  float introSlideElapsedMs = 0.0f;
  bool introSmileChimePlayed = false;
  bool introReturnToHome = false;

  // Banner
  std::string bannerText;
  uint16_t bannerColor = COL::ABYSS_MINT;
  float bannerTimerMs = 0.0f;

  // Buttons
  bool physicalHeld[5] = {false, false, false, false, false};
  bool logicalHeld[5] = {false, false, false, false, false};
  bool justPressed[5] = {false, false, false, false, false};
  bool exitComboLock = false;

  // Touch
  bool touchActive = false;
  float touchStartX = 0.0f;
  float touchStartY = 0.0f;
  float touchLastX = 0.0f;
  float touchLastY = 0.0f;
  float touchMovedDist = 0.0f;
  double touchDownTimeMs = 0.0;
  bool touchStartedInDoomViewport = false;

  // Particles & trails
  std::vector<Particle> particles;
  std::vector<SlashPoint> slashTrail;

  // Chant state
  std::vector<int> chantSeq;
  ChantPhase chantPhase = ChantPhase::SHOWING;
  int chantRuneCount = 3;
  int chantRound = 1;
  int chantBankedSanity = 0;
  double chantLockoutMs = 0.0;
  int chantShowIndex = 0;
  float chantShowTimerMs = 0.0f;
  int chantInputIndex = 0;
  int chantLitRune = -1;
  float chantLitTimerMs = 0.0f;

  // Low-Sanity Whispers & Hexes
  float whisperScrollX = 205.0f;
  int whisperIndex = 0;
  float whisperVoiceCooldownMs = 4500.0f;
  ActiveHex activeHex = ActiveHex::NONE;
  float hexTimerMs = 0.0f;
  float hexCooldownMs = 9000.0f;
  float hexWarningMs = 0.0f;

  // Doom Sanity Saver
  float eyeIntroTimerMs = 0.0f;
  float defenseCooldownMs = 0.0f;
  float defenseElapsedMs = 0.0f;
  int defenseHp = 100;
  uint8_t doomMap[DOOM_MAP_SIZE][DOOM_MAP_SIZE];
  float playerX = 1.5f;
  float playerY = 5.5f;
  float playerAngle = 0.0f;
  float playerWalkPhase = 0.0f;
  std::vector<DoomEnemy> doomEnemies;
  std::vector<DoomProjectile> doomProjectiles;
  std::vector<DoomPickup> doomPickups;
  std::vector<DoomHitIndicator> doomHitIndicators;
  int doomWave = 1;
  float doomWavePauseMs = 0.0f;
  DoomWeaponKind doomWeapon = DoomWeaponKind::SCATTER;
  int doomPlasmaCells = 12;
  float doomOverchargeMs = 0.0f;
  float doomPickupFlashMs = 0.0f;
  uint16_t doomPickupFlashCol = COL::ABYSS_MINT;
  float doomPsychicGlitchMs = 0.0f;
  int doomKills = 0;
  float doomRecoilMs = 0.0f;
  float doomMuzzleMs = 0.0f;
  DoomWeaponKind doomMuzzleWeapon = DoomWeaponKind::SCATTER;
  float doomHurtFlashMs = 0.0f;
  float zBuffer[AMOLED_WIDTH];

  // Jumpscare, Ascension, Game Over
  float jumpscareTimerMs = 0.0f;
  int jumpscareHeartbeatsPlayed = 0;
  bool jumpscareShriekPlayed = false;
  float gameOverTimerMs = 0.0f;
  float ascensionTimerMs = 0.0f;

  // PRNG & Audio
  uint32_t rngState = 0x5f3759dfu;
  AudioHAL* audio = nullptr;

  // Internal helpers
  int normalizeWallClock(int mins) const;
  bool isWallClockSleepMinute(int minuteOfDay) const;
  void splitAwakeSleepMinutes(int startMinuteOfDay, double elapsedMinutes, double& awakeMin, double& sleepMin) const;
  void initTentacles();
  float randFloat();
  int randInt(int maxExclusive);
  void playSound(SoundId id);
  void stopAudioAll();

  void applyOfflineCatchUp(double rawOfflineMs, int startWallClockMin, int endWallClockMin, bool syncEndClock);
  ButtonId mapLogicalButton(ButtonId btn) const;

  void handleStartScreenTouch(int x, int y);
  void startNewPetFromStartScreen();
  void handleHomeTouch(int x, int y);
  void handleSacrificeTouch(int x, int y);
  void handleChantTouch(int x, int y);
  void handleDoomTouchDown(int x, int y);

  void startIntroSplash(bool returnToHome);
  void advanceIntroSlide();
  void beginPowerOff(ShutdownReason reason);

  const char* getShortStageName() const;
  const char* getFormDisplayName() const;
  double getCurrentStageDurationMs() const;
  std::string formatWallClock() const;
  std::string formatDurationShort(double ms) const;
  std::string formatLockoutMMSS(double ms) const;

  void updatePowerAndBattery(float dtMs);
  void updateLifecycleAndNeeds(float dtMs);
  void evolveToNextStage();
  void startAscensionDeparture();
  void updateAscension(float dtMs);
  void startFreshEgg(bool resetAll);
  void nudgeEgg(int fxX, int fxY, double boostMs = 10400.0);

  void updateHome();
  void activateCareMenu(int idx);
  void updateSacrificeMenu();
  void performSacrificeFeed();
  void performCleanseSweep();
  bool tryCleanseAtPoint(int x, int y, float radius);
  void performMedicineSalve();
  void toggleTorches();

  int getStageChantRuneCount() const;
  std::vector<ChantSlot> getChantRuneLayout(int count) const;
  void getChantTempoMs(int& litMs, int& stepMs) const;
  void startChant();
  void continueChantNextRound();
  void claimChantAndLeave();
  void playChantTone(int runeIdx);
  void submitChantRune(int pressedIdx);
  void updateChant(float dtMs);

  void startEyeTakeover();
  void updateEyeTakeover(float dtMs);
  DoomEnemy createDoomEnemy(DoomEnemyType type, float x, float y);
  bool isOpenFloorCell(int mx, int my) const;
  bool canEnemyOccupy(float x, float y) const;
  bool isValidDoorSite(const uint8_t grid[DOOM_MAP_SIZE][DOOM_MAP_SIZE], int x, int y) const;
  void carveFramedOpening(uint8_t grid[DOOM_MAP_SIZE][DOOM_MAP_SIZE], int x, int y, bool preferDoor) const;
  void ensureDoomMapConnected(uint8_t grid[DOOM_MAP_SIZE][DOOM_MAP_SIZE]) const;
  void generateProceduralDoomMap(uint8_t grid[DOOM_MAP_SIZE][DOOM_MAP_SIZE]);
  void chooseProceduralPlayerSpawn(float& outX, float& outY, float& outAngle);
  void pickProceduralFloorCell(int quadrantPref, const std::vector<std::pair<float, float>>& avoid, float minDistAvoid, float minDistPlayer, float& outX, float& outY);
  void pickSafeDoomSpawn(int quadrantPref, std::vector<std::pair<float, float>>& used, float& outX, float& outY);
  void ensureDoomPickup(DoomPickupKind kind, int preferredQuad);
  void spawnDoomWave(int wave, bool silent = false);
  void resetDoomWorld(bool silent = false);
  void enterDoomDefense();
  void tryBailOutDoomDefense();
  void completeDoomDefense(DoomOutcome outcome);
  bool isMapSolid(int mx, int my) const;
  void autoOpenNearbyDoomDoors();
  bool findDoomAimAssistTarget(float maxDist, DoomEnemy*& outEnemy, float& outAngleDiff, float& outDist);
  void handleEnemyKilled(DoomEnemy& enemy);
  void updateDoomDefense(float dtMs);
  void damageDefenseHp(int amount, float srcX, float srcY);
  void fireDoomWeapon();
  bool hasLineOfSight(float x0, float y0, float x1, float y1) const;

  void updateWhispers(float dtMs);
  void updateHexes(float dtMs);
  void triggerRandomHex();
  void startJumpscare();
  void updateJumpscare(float dtMs);
  void triggerInsanityGameOver();
  void updateGameOver(float dtMs);
  void resetAfterInsanity();

  void syncTentacleReach();
  void spawnBurst(float x, float y, uint16_t color, int count);
  void updateParticles(float dtMs);
  void clearJustPressed();
  void clearBanner();
  std::string formatMenuLabel(const std::string& label) const;

  // Rendering primitives
  void clearBuffer(uint16_t color = COL::BLACK);
  bool inCircle(int x, int y) const;
  void setPixel(int x, int y, uint16_t color);
  void blendPixel(int x, int y, uint16_t color, float alpha, int maxY = AMOLED_HEIGHT);
  void fillTranslucentCircle(int cx, int cy, float radius, uint16_t color, float alpha, int maxY = AMOLED_HEIGHT);
  void drawTranslucentCircleOutline(int cx, int cy, float radius, uint16_t color, float alpha, int maxY = AMOLED_HEIGHT);
  void drawHLine(int x, int y, int len, uint16_t color);
  void drawVLine(int x, int y, int len, uint16_t color);
  void drawLine(int x0, int y0, int x1, int y1, uint16_t color);
  void drawRect(int x, int y, int w, int h, uint16_t color);
  void fillRect(int x, int y, int w, int h, uint16_t color);
  void fillCircle(int cx, int cy, float radius, uint16_t color);
  void drawCircleOutline(int cx, int cy, float radius, uint16_t color);
  void drawArc(int cx, int cy, float radius, float startRad, float endRad, uint16_t color);
  void drawColorSprite(const ColorSprite& sprite, int x, int y, int scale = 1, float dim = 1.0f);
  void drawMonoBitmap(const MonoBitmap& bmp, int x, int y, uint16_t color, int scale = 1);
  int measureTextChars(const std::string& text) const;
  void drawText5x7(const std::string& text, int x, int y, uint16_t color, int scale = 1);
  void drawCenteredText5x7(const std::string& text, int y, uint16_t color, int scale = 1);
  void drawText3x5(const std::string& text, int x, int y, uint16_t color);
  void drawCenteredText3x5(const std::string& text, int y, uint16_t color);
  void drawClippedWhisper(const std::string& text, int x, int y, int minX, int maxX);

  void render();
  void renderBannerOverlay(int y);
  void renderCurvedStatusBar();
  void renderBatteryIcon(int x, int y);
  void renderPoweredOff();
  void renderPoweringOff();
  void renderBooting();
  void renderIntroSplash();
  void renderStartScreen();
  void getActivePetSprite(const ColorSprite*& outSprite, int& outScale) const;
  void renderHome();
  void renderSacrificeMenu();
  void renderChant();
  void renderLedger();
  void renderRadialTentacles();
  void renderParticlesAndTrails();
  void renderEyeTakeover();
  void renderDoomDefense();
  void renderDoomRadar();
  void renderDoomHitIndicators();
  void renderAscension();
  void renderJumpscare();
  void renderGameOver();
};
