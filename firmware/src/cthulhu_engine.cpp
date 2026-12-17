#include "cthulhu_engine.h"

#include <Arduino.h>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>

namespace {

constexpr int SLEEP_START_MIN = 21 * 60; // 21:00
constexpr int WAKE_MIN = 7 * 60;         // 07:00
constexpr float PI_F = 3.14159265358979323846f;

struct WhisperLine {
  const char* text;
  SoundId sound;
};

static const WhisperLine WHISPER_LINES[] = {
  {"THE STARS ALIGN...", SoundId::WHISPER_STARS},
  {"YOUR MIND TASTES FRAGILE", SoundId::WHISPER_FRAGILE},
  {"I SEE YOU THROUGH THE GLASS", SoundId::WHISPER_WATCHING},
  {"KNEEL BEFORE THE DEEP ONE", SoundId::WHISPER_OBEY},
  {"PH'NGLUI MGLW'NAFH R'LYEH", SoundId::WHISPER_SLEEP},
  {"THE DARKNESS GROWS HUNGRY", SoundId::WHISPER_HUNGRY_DARK},
  {"FEED THE SLEEPING GOD", SoundId::WHISPER_FEED_GOD},
  {"SANITY IS CRACKING...", SoundId::WHISPER_CRACKING},
  {"DO NOT LOOK AWAY...", SoundId::WHISPER_DONT_BLINK},
};
constexpr int WHISPER_COUNT = sizeof(WHISPER_LINES) / sizeof(WHISPER_LINES[0]);

struct ArcPos {
  int x;
  int y;
  int r;
};

static const ArcPos CARE_ARC_POSITIONS[5] = {
  {46, 164, 15},
  {78, 189, 15},
  {116, 199, 15},
  {154, 189, 15},
  {186, 164, 15},
};

struct EctoplasmSpot {
  int x;
  int y;
};

static const EctoplasmSpot ECTOPLASM_SLOTS[4] = {
  {56, 126},
  {162, 126},
  {72, 138},
  {146, 138},
};

inline float clampf(float v, float lo, float hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

inline int clampi(int v, int lo, int hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

inline float signf(float v) {
  return (v > 0.0f) ? 1.0f : ((v < 0.0f) ? -1.0f : 0.0f);
}

} // namespace

const CthulhuEngine::PacingConfig& CthulhuEngine::getPacingConfig(PacingMode mode) {
  static const PacingConfig TEST_CFG = {
    15000.0,
    90000.0,
    180000.0,
    240000.0,
    360000.0,
    300000.0,
    0.42f,
    0.12f,
    42000.0,
    105000.0,
    45000.0,
    28000.0,
  };
  static const PacingConfig REAL_CFG = {
    5.0 * 60000.0,
    60.0 * 60000.0,
    12.0 * 3600000.0,
    24.0 * 3600000.0,
    48.0 * 3600000.0,
    24.0 * 3600000.0,
    100.0f / (4.0f * 3600.0f),
    100.0f / (12.0f * 3600.0f),
    2.5 * 3600000.0,
    14.0 * 3600000.0,
    10.0 * 3600000.0,
    15.0 * 60000.0,
  };
  return (mode == PacingMode::TEST_FAST) ? TEST_CFG : REAL_CFG;
}

CthulhuEngine::CthulhuEngine(AudioHAL* audioHal, uint32_t seed, int initialWallClockMinutes)
    : rngState(seed ? seed : 0x12345678u), audio(audioHal) {
  const size_t fbBytes = static_cast<size_t>(AMOLED_WIDTH) * AMOLED_HEIGHT * sizeof(uint16_t);
  // Prefer fast zero-wait-state internal SRAM for the 233x233 virtual framebuffer (~108 KB)
  framebuffer = static_cast<uint16_t*>(heap_caps_malloc(fbBytes, MALLOC_CAP_INTERNAL | MALLOC_CAP_8BIT));
#ifdef BOARD_HAS_PSRAM
  if (!framebuffer && psramFound()) {
    framebuffer = static_cast<uint16_t*>(ps_malloc(fbBytes));
  }
#endif
  if (!framebuffer) {
    framebuffer = static_cast<uint16_t*>(malloc(fbBytes));
  }
  if (framebuffer) {
    memset(framebuffer, 0, fbBytes);
  }
  memset(doomMap, 0, sizeof(doomMap));
  memset(zBuffer, 0, sizeof(zBuffer));

  wallClockMinutes = normalizeWallClock(initialWallClockMinutes);
  bool sleepNow = isWallClockSleepMinute(wallClockMinutes);
  lastWallClockIsNight = sleepNow ? 1 : 0;
  isNight = sleepNow;

  initTentacles();
  resetDoomWorld(true);
  clearBanner();
  bootTimerMs = 0.0f;
  mode = GameMode::BOOTING;
  render();
}

CthulhuEngine::~CthulhuEngine() {
  if (framebuffer) {
    free(framebuffer);
    framebuffer = nullptr;
  }
}

int CthulhuEngine::normalizeWallClock(int mins) const {
  int r = mins % 1440;
  return r < 0 ? r + 1440 : r;
}

bool CthulhuEngine::isWallClockSleepMinute(int minuteOfDay) const {
  int m = normalizeWallClock(minuteOfDay);
  return m >= SLEEP_START_MIN || m < WAKE_MIN;
}

void CthulhuEngine::splitAwakeSleepMinutes(
    int startMinuteOfDay, double elapsedMinutes, double& awakeMin, double& sleepMin) const {
  if (elapsedMinutes <= 0.0) {
    awakeMin = 0.0;
    sleepMin = 0.0;
    return;
  }
  double fullDays = floor(elapsedMinutes / 1440.0);
  double remMin = elapsedMinutes - fullDays * 1440.0;
  double s = static_cast<double>(normalizeWallClock(startMinuteOfDay));
  double e = s + remMin;

  auto overlap = [](double a, double b, double c, double d) -> double {
    double lo = (a > c) ? a : c;
    double hi = (b < d) ? b : d;
    return (hi > lo) ? (hi - lo) : 0.0;
  };

  double remAwake =
      overlap(s, e, static_cast<double>(WAKE_MIN), static_cast<double>(SLEEP_START_MIN)) +
      overlap(s, e, static_cast<double>(WAKE_MIN + 1440), static_cast<double>(SLEEP_START_MIN + 1440));
  double remSleep = (remMin > remAwake) ? (remMin - remAwake) : 0.0;

  awakeMin = fullDays * (SLEEP_START_MIN - WAKE_MIN) + remAwake;
  sleepMin = fullDays * (1440 - (SLEEP_START_MIN - WAKE_MIN)) + remSleep;
}

void CthulhuEngine::initTentacles() {
  static const float angles[8] = {-2.65f, -0.5f, 0.05f, 0.55f, 1.15f, 2.0f, 2.58f, 3.08f};
  for (int i = 0; i < 8; ++i) {
    tentacles[i] = {angles[i], 0.0f, i * 1.1f};
  }
}

float CthulhuEngine::randFloat() {
  uint32_t x = rngState;
  x ^= x << 13;
  x ^= x >> 17;
  x ^= x << 5;
  rngState = x ? x : 0x5f3759dfu;
  return static_cast<float>(rngState & 0x7FFFFFFFu) / static_cast<float>(0x80000000u);
}

int CthulhuEngine::randInt(int maxExclusive) {
  if (maxExclusive <= 1) return 0;
  int v = static_cast<int>(randFloat() * maxExclusive);
  return clampi(v, 0, maxExclusive - 1);
}

void CthulhuEngine::playSound(SoundId id) {
  if (audio) audio->playSound(id);
}

void CthulhuEngine::stopAudioAll() {
  if (audio) audio->stopAll();
}

// ----------------------------------------------------------------------------
// PERSISTENCE API
// ----------------------------------------------------------------------------
PetSaveData CthulhuEngine::exportSaveState(uint64_t nowMs) const {
  PetSaveData d{};
  d.magic = PET_SAVE_MAGIC;
  d.version = PET_SAVE_VERSION;
  d.savedAtMs = nowMs;
  d.savedWallClockMinutes = wallClockMinutes;
  d.stage = static_cast<uint8_t>(stage);
  d.adultForm = static_cast<uint8_t>(adultForm);
  d.pacingMode = static_cast<uint8_t>(pacingMode);
  d.isNight = isNight ? 1 : 0;
  d.torchesOff = torchesOff ? 1 : 0;
  d.hasInProgressPet = hasInProgressPet ? 1 : 0;
  d.poweredOff = (poweredOff || mode == GameMode::POWERED_OFF || mode == GameMode::POWERING_OFF) ? 1 : 0;
  d.isCharging = isCharging ? 1 : 0;
  d.generation = generation;
  d.cultistNumber = cultistNumber;
  d.sanity = sanity;
  d.hunger = hunger;
  d.careMisses = careMisses;
  d.chantTraining = chantTraining;
  d.snackStreak = snackStreak;
  d.blightLevel = blightLevel;
  d.ectoplasmCount = ectoplasmCount;
  d.tentacleLevel = tentacleLevel;
  d.stageElapsedMs = stageElapsedMs;
  d.totalAgeMs = totalAgeMs;
  d.dayNightElapsedMs = dayNightElapsedMs;
  d.chantLockoutMs = chantLockoutMs;
  d.batteryPct = roundf(batteryPct * 10.0f) / 10.0f;
  return d;
}

void CthulhuEngine::importSaveState(const PetSaveData& data, uint64_t nowMs, int nowWallClockMinutes) {
  if (data.magic != PET_SAVE_MAGIC || data.version != PET_SAVE_VERSION) return;

  stage = static_cast<LifeStage>(clampi(data.stage, 0, 5));
  adultForm = static_cast<AdultForm>(clampi(data.adultForm, 0, 4));
  generation = std::max(1, static_cast<int>(data.generation));
  cultistNumber = std::max(1, static_cast<int>(data.cultistNumber));
  pacingMode = (data.pacingMode == static_cast<uint8_t>(PacingMode::TEST_FAST))
                   ? PacingMode::TEST_FAST
                   : PacingMode::REALTIME;
  sanity = clampf(data.sanity, 15.0f, 100.0f);
  hunger = clampf(data.hunger, 10.0f, 100.0f);
  careMisses = std::max(0, static_cast<int>(data.careMisses));
  chantTraining = std::max(0, static_cast<int>(data.chantTraining));
  snackStreak = std::max(0, static_cast<int>(data.snackStreak));
  blightLevel = clampi(data.blightLevel, 0, 2);
  ectoplasmCount = clampi(data.ectoplasmCount, 0, 4);
  tentacleLevel = clampf(data.tentacleLevel, 0.0f, 100.0f);
  isNight = (data.isNight != 0);
  torchesOff = (data.torchesOff != 0);
  stageElapsedMs = std::max(0.0, data.stageElapsedMs);
  totalAgeMs = std::max(0.0, data.totalAgeMs);
  dayNightElapsedMs = std::max(0.0, data.dayNightElapsedMs);
  chantLockoutMs = std::max(0.0, data.chantLockoutMs);
  nightOverride = -1;

  if (!hasExternalPmu) {
    batteryPct = clampf(data.batteryPct, 0.0f, 100.0f);
    isCharging = (data.isCharging != 0);
  }
  lowBatteryWarned = (batteryPct <= 20.0f);
  hasInProgressPet = (data.hasInProgressPet != 0);
  poweredOff = (data.poweredOff != 0);

  if (nowWallClockMinutes >= 0) {
    wallClockMinutes = normalizeWallClock(nowWallClockMinutes);
    lastWallClockIsNight = isWallClockSleepMinute(wallClockMinutes) ? 1 : 0;
  }

  double rawOfflineMs = (nowMs > data.savedAtMs) ? static_cast<double>(nowMs - data.savedAtMs) : 0.0;
  if (!hasExternalPmu && isCharging && rawOfflineMs > 1000.0) {
    batteryPct = std::min(100.0f, batteryPct + static_cast<float>(rawOfflineMs / 1000.0) * 2.8f);
  }

  // On hardware reset/power-on, if user physically booted the board, wake from stasis into BOOTING
  if (poweredOff) {
    poweredOff = false;
  }

  if (!hasInProgressPet) {
    if (pacingMode == PacingMode::REALTIME) {
      isNight = isWallClockSleepMinute(wallClockMinutes);
      if (!isNight) torchesOff = false;
    }
    displayContrast = 1.0f;
    displayInverted = false;
    bootTimerMs = 0.0f;
    mode = GameMode::BOOTING;
    render();
    return;
  }

  if (chantLockoutMs > 0.0) {
    chantLockoutMs = std::max(0.0, chantLockoutMs - rawOfflineMs);
  }
  int startClockMin = (data.savedWallClockMinutes >= 0)
                          ? normalizeWallClock(data.savedWallClockMinutes)
                          : normalizeWallClock(wallClockMinutes - static_cast<int>(rawOfflineMs / 60000.0));

  applyOfflineCatchUp(rawOfflineMs, startClockMin, wallClockMinutes, true);
  syncTentacleReach();
  displayContrast = 1.0f;
  mode = GameMode::HOME;
  render();
}

void CthulhuEngine::applyOfflineCatchUp(
    double rawOfflineMs, int startWallClockMin, int endWallClockMin, bool syncEndClock) {
  if (rawOfflineMs <= 5000.0) {
    if (syncEndClock && pacingMode == PacingMode::REALTIME) {
      isNight = isWallClockSleepMinute(endWallClockMin);
      if (!isNight) torchesOff = false;
    }
    return;
  }

  const PacingConfig& cfg = getPacingConfig(pacingMode);

  if (pacingMode == PacingMode::REALTIME) {
    double offlineMs = std::min(14.0 * 24.0 * 3600000.0, rawOfflineMs);
    double elapsedMin = offlineMs / 60000.0;
    double awakeMin = 0.0, sleepMin = 0.0;
    splitAwakeSleepMinutes(startWallClockMin, elapsedMin, awakeMin, sleepMin);

    totalAgeMs += offlineMs;
    stageElapsedMs += offlineMs;

    if (stage != LifeStage::EGG) {
      if (sleepMin > 0.0 && torchesOff) {
        sanity = std::min(100.0f, sanity + static_cast<float>((sleepMin / 60.0) * 4.0));
      }
      if (awakeMin > 0.0) {
        double awakeSec = awakeMin * 60.0;
        float babyMult = (stage == LifeStage::BABY) ? 1.33f : 1.0f;
        hunger = std::max(15.0f, hunger - static_cast<float>(cfg.hungerDrainPerSec * babyMult * awakeSec));
        sanity = std::max(18.0f, sanity - static_cast<float>(cfg.sanityDrainBasePerSec * awakeSec));

        int wasteDrops = std::min(2, static_cast<int>((awakeMin * 60000.0) / cfg.wasteIntervalMs));
        if (wasteDrops > 0) {
          ectoplasmCount = std::min(4, ectoplasmCount + wasteDrops);
          tentacleLevel = std::min(100.0f, tentacleLevel + wasteDrops * 20.0f);
        }
      }
    }

    if (syncEndClock) {
      bool wakeIsNight = isWallClockSleepMinute(endWallClockMin);
      isNight = wakeIsNight;
      if (!wakeIsNight) torchesOff = false;
    }

    int evolvedCount = 0;
    while (stage < LifeStage::ELDER && stageElapsedMs >= getCurrentStageDurationMs()) {
      double excess = stageElapsedMs - getCurrentStageDurationMs();
      evolveToNextStage();
      if (mode == GameMode::ASCENSION) {
        mode = GameMode::HOME;
        break;
      }
      stageElapsedMs = std::min(excess, getCurrentStageDurationMs() - 1000.0);
      evolvedCount += 1;
      if (evolvedCount >= 4) break;
    }

    if (evolvedCount > 0) {
      playSound(SoundId::VOICE_EVOLVE_OFFLINE);
    } else if (offlineMs >= 15.0 * 60000.0) {
      float hrs = roundf(static_cast<float>(offlineMs / 3600000.0) * 10.0f) / 10.0f;
      playSound(SoundId::VOICE_WELCOME_BACK);
      char buf[40];
      if (hunger <= 30.0f) {
        snprintf(buf, sizeof(buf), "BACK +%.1fH! HUNGRY ALTAR", hrs);
        showBanner(buf, COL::GOLD, 2200.0f);
      } else {
        snprintf(buf, sizeof(buf), "WELCOME BACK! +%.1fH AGED", hrs);
        showBanner(buf, COL::ABYSS_MINT, 2000.0f);
      }
    }
  } else {
    double offlineMs = std::min(30.0 * 60000.0, rawOfflineMs);
    if (stage != LifeStage::EGG) {
      double offlineSec = offlineMs / 1000.0;
      hunger = std::max(15.0f, hunger - static_cast<float>(cfg.hungerDrainPerSec * offlineSec * 0.35));
      stageElapsedMs += offlineMs * 0.25;
      totalAgeMs += offlineMs;
    }
  }
}

bool CthulhuEngine::consumePersistRequest() {
  if (!persistRequested) return false;
  persistRequested = false;
  return true;
}

// ----------------------------------------------------------------------------
// INPUT API
// ----------------------------------------------------------------------------
void CthulhuEngine::setButtonState(ButtonId physicalBtn, bool isDown) {
  int idx = static_cast<int>(physicalBtn);
  if (idx < 0 || idx >= 5) return;
  bool prevPhysical = physicalHeld[idx];
  physicalHeld[idx] = isDown;
  ButtonId logicalBtn = mapLogicalButton(physicalBtn);
  int lIdx = static_cast<int>(logicalBtn);

  if (isDown && !prevPhysical) {
    justPressed[lIdx] = true;
    idleMs = 0.0;
  }
  logicalHeld[lIdx] = isDown;
  if (!isDown) logicalHeld[idx] = false;
}

ButtonId CthulhuEngine::mapLogicalButton(ButtonId btn) const {
  if (activeHex == ActiveHex::SWAP_AC) {
    if (btn == ButtonId::A) return ButtonId::C;
    if (btn == ButtonId::C) return ButtonId::A;
  }
  return btn;
}

void CthulhuEngine::onTouchDown(int x, int y) {
  float dx = static_cast<float>(x - AMOLED_CENTER);
  float dy = static_cast<float>(y - AMOLED_CENTER);
  if (dx * dx + dy * dy > AMOLED_RADIUS_SQ) return;

  if (mode == GameMode::POWERED_OFF) {
    if (isCharging) {
      offScreenPeekMode = OffScreenPeekMode::CHARGING;
      offScreenPeekMs = 2200.0f;
      displayContrast = 1.0f;
      render();
    } else if (batteryPct <= 0.5f) {
      offScreenPeekMode = OffScreenPeekMode::EMPTY;
      offScreenPeekMs = 1200.0f;
      displayContrast = 1.0f;
      playSound(SoundId::BATTERY_LOW);
      render();
    }
    return;
  }

  if (mode == GameMode::BOOTING || mode == GameMode::POWERING_OFF) return;

  idleMs = 0.0;
  touchActive = true;
  touchStartX = static_cast<float>(x);
  touchStartY = static_cast<float>(y);
  touchLastX = static_cast<float>(x);
  touchLastY = static_cast<float>(y);
  touchMovedDist = 0.0f;
  touchDownTimeMs = elapsedMs;
  touchStartedInDoomViewport = false;
  if (mode != GameMode::DOOM_TOME) {
    slashTrail.push_back({x, y, 180.0f});
  }

  if (mode == GameMode::INTRO_SPLASH) {
    if (introSlideElapsedMs >= 260.0f) {
      playSound(SoundId::TOUCH_TAP);
      advanceIntroSlide();
    }
    return;
  }

  if (mode == GameMode::START_SCREEN) {
    handleStartScreenTouch(x, y);
    return;
  }

  if (mode == GameMode::JUMPSCARE || mode == GameMode::EYE_TAKEOVER || mode == GameMode::ASCENSION) {
    return;
  }

  if (mode == GameMode::GAME_OVER) {
    if (gameOverTimerMs > 1200.0f) resetAfterInsanity();
    return;
  }

  if (mode == GameMode::LEDGER) {
    mode = GameMode::HOME;
    playSound(SoundId::MENU_BACK);
    return;
  }

  if (mode == GameMode::FEED_ANIM) return;

  if (mode == GameMode::HOME) {
    handleHomeTouch(x, y);
    return;
  }

  if (mode == GameMode::SACRIFICE_MENU) {
    handleSacrificeTouch(x, y);
    return;
  }

  if (mode == GameMode::CHANT) {
    handleChantTouch(x, y);
    return;
  }

  if (mode == GameMode::DOOM_TOME) {
    handleDoomTouchDown(x, y);
  }
}

void CthulhuEngine::handleStartScreenTouch(int x, int y) {
  if ((x >= 44 && x <= 188 && y >= 142 && y <= 188) ||
      hypotf(static_cast<float>(x - AMOLED_CENTER), static_cast<float>(y - 106)) <= 36.0f) {
    startNewPetFromStartScreen();
  }
}

void CthulhuEngine::startNewPetFromStartScreen() {
  generation = 1;
  cultistNumber = 1;
  defenseCooldownMs = 0.0f;
  startFreshEgg(true);
  playSound(SoundId::EVOLVE);
  showBanner("TAP EGG TO WAKE", COL::PURPLE_GLOW, 2200.0f);
  render();
}

void CthulhuEngine::onTouchMove(int x, int y) {
  if (!touchActive) return;
  idleMs = 0.0;

  float moveDist = hypotf(static_cast<float>(x) - touchLastX, static_cast<float>(y) - touchLastY);
  touchLastX = static_cast<float>(x);
  touchLastY = static_cast<float>(y);
  touchMovedDist += moveDist;

  if (mode != GameMode::DOOM_TOME && moveDist > 2.0f) {
    slashTrail.push_back({x, y, 180.0f});
    if (slashTrail.size() > 24) slashTrail.erase(slashTrail.begin());
  }

  if (mode == GameMode::HOME && moveDist > 3.0f) {
    tryCleanseAtPoint(x, y, 22.0f);
  }
}

void CthulhuEngine::onTouchUp(int x, int /*y*/) {
  if (!touchActive) return;
  bool wasDoomViewport = touchStartedInDoomViewport;
  float movedDist = touchMovedDist;
  double tapDurationMs = elapsedMs - touchDownTimeMs;

  touchActive = false;
  touchStartedInDoomViewport = false;
  touchMovedDist = 0.0f;

  if (mode == GameMode::DOOM_TOME) {
    if (wasDoomViewport && movedDist < 10.0f && tapDurationMs < 600.0 && doomRecoilMs <= 0.0f) {
      fireDoomWeapon();
    }
    return;
  }

  if (mode == GameMode::SACRIFICE_MENU) {
    float swipeDx = static_cast<float>(x) - touchStartX;
    if (fabsf(swipeDx) > 26.0f) {
      sacrificeChoice = (sacrificeChoice == 0) ? 1 : 0;
      playSound(SoundId::BTN_CLICK);
    }
  }
}

void CthulhuEngine::handleHomeTouch(int x, int y) {
  if (y < 44) {
    mode = GameMode::LEDGER;
    playSound(SoundId::TOUCH_TAP);
    return;
  }

  if (stage == LifeStage::EGG) {
    nudgeEgg(x, y);
    return;
  }

  for (int i = 0; i < 5; ++i) {
    const ArcPos& m = CARE_ARC_POSITIONS[i];
    if (hypotf(static_cast<float>(x - m.x), static_cast<float>(y - m.y)) <= static_cast<float>(m.r + 5)) {
      int targetIdx = (activeHex == ActiveHex::SWAP_AC) ? (4 - i) : i;
      menuIndex = targetIdx;
      playSound(SoundId::TOUCH_TAP);
      activateCareMenu(targetIdx);
      return;
    }
  }

  if (tryCleanseAtPoint(x, y, 24.0f)) return;

  if (hypotf(static_cast<float>(x - AMOLED_CENTER), static_cast<float>(y - 104)) <= 42.0f) {
    if (isSleeping()) {
      showBanner("SHH... SLUMBERING", COL::PURPLE_GLOW, 1100.0f);
      playSound(SoundId::TOUCH_TAP);
      return;
    }
    pokeFlashMs = 260.0f;
    bool mad = (sanity < 45.0f);
    spawnBurst(static_cast<float>(x), static_cast<float>(y), mad ? COL::CRIMSON_HOT : COL::ABYSS_MINT, 9);
    if (!mad) {
      sanity = std::min(100.0f, sanity + 1.5f);
      playSound(SoundId::TOUCH_TAP);
      showBanner(std::string(getShortStageName()) + " PURRS...", COL::ABYSS_MINT, 1000.0f);
    } else {
      playSound(SoundId::ANGRY_ROAR);
      showBanner("IT STARES BACK!", COL::CRIMSON_HOT, 1100.0f);
    }
  }
}

void CthulhuEngine::handleSacrificeTouch(int x, int y) {
  if (y >= 186 && abs(x - AMOLED_CENTER) <= 40) {
    mode = GameMode::HOME;
    playSound(SoundId::MENU_BACK);
    return;
  }
  if (hypotf(static_cast<float>(x - 76), static_cast<float>(y - 108)) <= 28.0f) {
    sacrificeChoice = 0;
    performSacrificeFeed();
    return;
  }
  if (hypotf(static_cast<float>(x - 156), static_cast<float>(y - 108)) <= 28.0f) {
    sacrificeChoice = 1;
    performSacrificeFeed();
    return;
  }
  if (y >= 156 && y <= 178 && abs(x - AMOLED_CENTER) <= 48) {
    performSacrificeFeed();
  }
}

void CthulhuEngine::handleChantTouch(int x, int y) {
  if (chantPhase == ChantPhase::DECISION) {
    if (x >= 28 && x <= 113 && y >= 96 && y <= 152) {
      claimChantAndLeave();
      return;
    }
    if (x >= 119 && x <= 204 && y >= 96 && y <= 152) {
      continueChantNextRound();
      return;
    }
    return;
  }

  if (y >= 198 && abs(x - AMOLED_CENTER) <= 44) {
    mode = GameMode::HOME;
    playSound(SoundId::MENU_BACK);
    if (chantBankedSanity > 0) {
      showBanner("RITUAL ABANDONED", COL::SLATE_LIGHT, 1200.0f);
    }
    chantBankedSanity = 0;
    return;
  }

  if (chantPhase != ChantPhase::PLAYER_INPUT) return;
  auto slots = getChantRuneLayout(chantRuneCount);
  for (const auto& s : slots) {
    if (hypotf(static_cast<float>(x - s.x), static_cast<float>(y - s.y)) <= static_cast<float>(s.r + 5)) {
      submitChantRune(s.idx);
      return;
    }
  }
}

void CthulhuEngine::handleDoomTouchDown(int x, int y) {
  if (y >= 182) {
    if (x >= 138) {
      swapDoomWeapon();
      return;
    }
    if (x >= 94 && x <= 138) {
      if (y >= 216) {
        tryBailOutDoomDefense();
        return;
      }
      if (doomRecoilMs <= 0.0f) fireDoomWeapon();
      return;
    }
    return;
  }
  touchStartedInDoomViewport = true;
}

void CthulhuEngine::triggerImuShake() {
  if (mode == GameMode::POWERED_OFF || mode == GameMode::POWERING_OFF ||
      mode == GameMode::BOOTING || mode == GameMode::INTRO_SPLASH || mode == GameMode::START_SCREEN) {
    return;
  }

  idleMs = 0.0;
  shakeFeedbackMs = 340.0f;
  playSound(SoundId::IMU_SHAKE);

  if (mode == GameMode::JUMPSCARE || mode == GameMode::GAME_OVER || mode == GameMode::EYE_TAKEOVER) {
    return;
  }

  if (mode == GameMode::DOOM_TOME) {
    swapDoomWeapon();
    render();
    return;
  }

  if (stage == LifeStage::EGG) {
    nudgeEgg(AMOLED_CENTER, 108, 18000.0);
    return;
  }

  bool brokeCurse = false;
  bool clearedWaste = false;

  if (activeHex != ActiveHex::NONE || displayInverted) {
    activeHex = ActiveHex::NONE;
    displayInverted = false;
    hexTimerMs = 0.0f;
    hexCooldownMs = 12000.0f;
    brokeCurse = true;
  }

  if (ectoplasmCount > 0 || tentacleLevel > 3.0f) {
    ectoplasmCount = 0;
    tentacleLevel = 0.0f;
    for (auto& t : tentacles) t.reach = 0.0f;
    cleanseWaveMs = 520.0f;
    spawnBurst(static_cast<float>(AMOLED_CENTER), 120.0f, COL::SLIME_GREEN, 16);
    sanity = std::min(100.0f, sanity + 4.0f);
    clearedWaste = true;
  }

  if (brokeCurse && clearedWaste) {
    playSound(SoundId::VOICE_SHAKE_UNHEX);
    showBanner("SHAKEN! CURSE & WASTE OFF", COL::ABYSS_MINT, 1700.0f);
  } else if (brokeCurse) {
    playSound(SoundId::VOICE_SHAKE_UNHEX);
    showBanner("CURSE SHAKEN OFF!", COL::PURPLE_GLOW, 1600.0f);
  } else if (clearedWaste) {
    playSound(SoundId::VOICE_SHAKE_CLEAN);
    showBanner("ALTAR SHAKEN CLEAN!", COL::SLIME_GREEN, 1500.0f);
  } else {
    spawnBurst(static_cast<float>(AMOLED_CENTER), 110.0f, COL::PURPLE_GLOW, 8);
    showBanner("IMU SHAKE DETECTED", COL::GOLD, 1000.0f);
  }
  persistRequested = true;
  render();
}

// ----------------------------------------------------------------------------
// HARDWARE POWER & PMU BATTERY TELEMETRY
// ----------------------------------------------------------------------------
void CthulhuEngine::setBatteryTelemetry(float pct, float voltageV, bool charging) {
  hasExternalPmu = true;
  if (voltageV > 0.5f) {
    externalVoltageV = voltageV;
  }
  bool prevCharging = isCharging;
  isCharging = charging;
  batteryPct = clampf(pct, 0.0f, 100.0f);
  if (batteryPct > 25.0f) lowBatteryWarned = false;

  if (prevCharging != charging) {
    playSound(charging ? SoundId::USB_CONNECT : SoundId::USB_DISCONNECT);
    if (mode == GameMode::POWERED_OFF) {
      if (charging) {
        offScreenPeekMode = OffScreenPeekMode::CHARGING;
        offScreenPeekMs = 2400.0f;
        displayContrast = 1.0f;
      } else {
        offScreenPeekMode = OffScreenPeekMode::NONE;
        offScreenPeekMs = 0.0f;
        displayContrast = 0.0f;
      }
    } else if (mode != GameMode::POWERING_OFF && mode != GameMode::BOOTING) {
      char buf[36];
      snprintf(buf, sizeof(buf), charging ? "USB-C CHARGING (%d%%)" : "USB-C UNPLUGGED (%d%%)",
               static_cast<int>(roundf(batteryPct)));
      showBanner(buf, charging ? COL::CYAN_GLOW : COL::SLATE_LIGHT, 1350.0f);
    }
    persistRequested = true;
  }
}

float CthulhuEngine::getBatteryVoltage() const {
  if (hasExternalPmu && externalVoltageV > 0.5f) {
    return externalVoltageV;
  }
  float frac = clampf(batteryPct / 100.0f, 0.0f, 1.0f);
  float baseV = 3.3f + frac * 0.88f + sinf(frac * PI_F) * 0.04f;
  float chgLift = (isCharging && batteryPct < 99.5f) ? 0.06f : 0.0f;
  return clampf(baseV + chgLift, 3.3f, 4.2f);
}

void CthulhuEngine::setBatteryLevel(float pct) {
  batteryPct = clampf(pct, 0.0f, 100.0f);
  if (batteryPct > 25.0f) lowBatteryWarned = false;
  if (batteryPct <= 0.0f && !isCharging &&
      mode != GameMode::POWERED_OFF && mode != GameMode::POWERING_OFF) {
    beginPowerOff(ShutdownReason::LOW_BATTERY);
  }
}

void CthulhuEngine::setCharging(bool charging) {
  if (isCharging == charging) return;
  isCharging = charging;
  playSound(charging ? SoundId::USB_CONNECT : SoundId::USB_DISCONNECT);
  if (mode == GameMode::POWERED_OFF) {
    if (charging) {
      offScreenPeekMode = OffScreenPeekMode::CHARGING;
      offScreenPeekMs = 2400.0f;
      displayContrast = 1.0f;
    } else {
      offScreenPeekMode = OffScreenPeekMode::NONE;
      offScreenPeekMs = 0.0f;
      displayContrast = 0.0f;
    }
  } else if (mode != GameMode::POWERING_OFF && mode != GameMode::BOOTING) {
    char buf[36];
    snprintf(buf, sizeof(buf), charging ? "USB-C CHARGING (%d%%)" : "USB-C UNPLUGGED (%d%%)",
             static_cast<int>(roundf(batteryPct)));
    showBanner(buf, charging ? COL::CYAN_GLOW : COL::SLATE_LIGHT, 1350.0f);
  }
  persistRequested = true;
  render();
}

void CthulhuEngine::toggleCharging() {
  setCharging(!isCharging);
}

void CthulhuEngine::pressPowerButton() {
  if (mode == GameMode::POWERING_OFF || mode == GameMode::BOOTING) return;

  if (mode == GameMode::POWERED_OFF) {
    if (batteryPct <= 0.5f && !isCharging) {
      offScreenPeekMode = OffScreenPeekMode::EMPTY;
      offScreenPeekMs = 1400.0f;
      displayContrast = 1.0f;
      playSound(SoundId::BATTERY_LOW);
      render();
      return;
    }

    poweredOff = false;
    offScreenPeekMode = OffScreenPeekMode::NONE;
    offScreenPeekMs = 0.0f;
    bootTimerMs = 0.0f;
    bootFromStasis = hasInProgressPet;
    displayContrast = 1.0f;
    displayInverted = false;
    displayFlashWhite = false;
    vibrateIntensity = 0.0f;
    mode = GameMode::BOOTING;
    playSound(SoundId::POWER_ON);
    persistRequested = true;
    render();
    return;
  }

  beginPowerOff(ShutdownReason::MANUAL);
}

void CthulhuEngine::beginPowerOff(ShutdownReason reason) {
  shutdownReason = reason;
  shutdownTimerMs = 0.0f;
  poweredOff = true;
  touchActive = false;
  touchStartedInDoomViewport = false;
  vibrateIntensity = 0.0f;
  displayFlashWhite = false;
  displayInverted = false;
  displayContrast = 1.0f;
  mode = GameMode::POWERING_OFF;
  stopAudioAll();
  playSound(reason == ShutdownReason::LOW_BATTERY ? SoundId::BATTERY_LOW : SoundId::POWER_OFF);
  persistRequested = true;
  render();
}

void CthulhuEngine::setPacingMode(PacingMode newMode, int wallClockMin) {
  pacingMode = newMode;
  nightOverride = -1;
  dayNightElapsedMs = 0.0;
  if (wallClockMin >= 0) {
    wallClockMinutes = normalizeWallClock(wallClockMin);
    lastWallClockIsNight = isWallClockSleepMinute(wallClockMinutes) ? 1 : 0;
  }
  if (newMode == PacingMode::REALTIME) {
    isNight = isWallClockSleepMinute(wallClockMinutes);
    if (!isNight) torchesOff = false;
  }
  playSound(SoundId::BTN_CLICK);
  showBanner(newMode == PacingMode::TEST_FAST ? "PACING: TEST SPEED" : "REAL-TIME (21:00-07:00)",
             COL::GOLD, 1600.0f);
  render();
}

void CthulhuEngine::exitDoomTome() {
  if (mode == GameMode::DOOM_TOME) {
    tryBailOutDoomDefense();
  }
}

void CthulhuEngine::swapDoomWeapon() {
  if (mode != GameMode::DOOM_TOME) return;
  if (doomWeapon == DoomWeaponKind::SCATTER) {
    if (doomPlasmaCells <= 0) {
      playSound(SoundId::TOME_LOCKED);
      showBanner("NO PLASMA CELLS!", COL::ORANGE, 1000.0f);
      return;
    }
    doomWeapon = DoomWeaponKind::PLASMA;
    playSound(SoundId::DOOM_SWAP);
    char buf[32];
    snprintf(buf, sizeof(buf), "PLASMA LANCE (%d)", doomPlasmaCells);
    showBanner(buf, COL::CYAN_GLOW, 950.0f);
  } else {
    doomWeapon = DoomWeaponKind::SCATTER;
    playSound(SoundId::DOOM_SWAP);
    showBanner("ABYSSAL SCATTERGUN", COL::GOLD, 950.0f);
  }
}

void CthulhuEngine::replayIntroSplash() {
  poweredOff = false;
  activeHex = ActiveHex::NONE;
  displayInverted = false;
  displayFlashWhite = false;
  vibrateIntensity = 0.0f;
  clearBanner();
  startIntroSplash(hasInProgressPet);
  playSound(SoundId::POWER_ON);
  render();
}

void CthulhuEngine::debugAdvanceStage() {
  if (mode != GameMode::HOME && mode != GameMode::LEDGER) mode = GameMode::HOME;
  evolveToNextStage();
  render();
}

void CthulhuEngine::debugFastForwardHours(int hours) {
  if (mode != GameMode::HOME && mode != GameMode::LEDGER) mode = GameMode::HOME;
  double skipMs = static_cast<double>(hours) * 3600000.0;
  PacingMode prevMode = pacingMode;
  pacingMode = PacingMode::REALTIME;
  int endClock = normalizeWallClock(wallClockMinutes + hours * 60);
  applyOfflineCatchUp(skipMs, wallClockMinutes, endClock, false);
  pacingMode = prevMode;
  syncTentacleReach();
  playSound(SoundId::BTN_CLICK);
  if (bannerTimerMs <= 0.0f) {
    char buf[32];
    snprintf(buf, sizeof(buf), "SKIPPED +%dH REAL-TIME", hours);
    showBanner(buf, COL::GOLD, 1500.0f);
  }
  render();
}

void CthulhuEngine::debugToggleNight() {
  bool nextNight = !isNight;
  isNight = nextNight;
  dayNightElapsedMs = 0.0;
  torchesWarnVoiced = false;
  if (pacingMode == PacingMode::REALTIME) nightOverride = nextNight ? 1 : 0;
  if (!isNight) torchesOff = false;
  playSound(SoundId::TORCH_TOGGLE);
  playSound(isNight ? SoundId::VOICE_NIGHT_SLEEPY : SoundId::VOICE_DAWN_WAKE);
  showBanner(isNight ? "NIGHT FALLS: EXTINGUISH!" : "DAWN BREAKS", COL::PURPLE_GLOW, 1500.0f);
  render();
}

void CthulhuEngine::debugInflictBlight() {
  if (stage == LifeStage::EGG) return;
  blightLevel = std::min(2, blightLevel + 1);
  playSound(SoundId::HEX_GLITCH);
  playSound(SoundId::VOICE_BLIGHT_ONSET);
  showBanner("ELDRITCH BLIGHT! USE SALVE", COL::PURPLE_GLOW, 1600.0f);
  render();
}

void CthulhuEngine::debugDropWaste() {
  if (stage == LifeStage::EGG) return;
  ectoplasmCount = std::min(4, ectoplasmCount + 2);
  tentacleLevel = std::min(100.0f, std::max(55.0f, tentacleLevel + 35.0f));
  syncTentacleReach();
  playSound(SoundId::HEX_GLITCH);
  playSound(SoundId::VOICE_WASTE_DROP);
  showBanner("ECTOPLASM ON ALTAR!", COL::SLIME_GREEN, 1400.0f);
  render();
}

void CthulhuEngine::debugTriggerDefendMind() {
  if (stage == LifeStage::EGG) evolveToNextStage();
  sanity = 8.0f;
  defenseCooldownMs = 0.0f;
  startEyeTakeover();
  render();
}

void CthulhuEngine::debugTriggerJumpscare() {
  if (mode == GameMode::JUMPSCARE) return;
  startJumpscare();
  render();
}

void CthulhuEngine::debugDrainSanity(float amount) {
  sanity = std::max(12.0f, sanity - amount);
  playSound(SoundId::HEX_GLITCH);
  char buf[32];
  snprintf(buf, sizeof(buf), "SANITY -%d%%", static_cast<int>(amount));
  showBanner(buf, COL::CRIMSON_HOT, 1200.0f);
  if (sanity <= 25.0f && activeHex == ActiveHex::NONE) triggerRandomHex();
  render();
}

void CthulhuEngine::debugResetNewEgg() {
  poweredOff = false;
  displayContrast = 1.0f;
  generation = 1;
  cultistNumber = 1;
  startFreshEgg(true);
  render();
}

void CthulhuEngine::debugFreshBoot() {
  poweredOff = false;
  hasInProgressPet = false;
  activeHex = ActiveHex::NONE;
  displayInverted = false;
  displayFlashWhite = false;
  displayContrast = 1.0f;
  vibrateIntensity = 0.0f;
  clearBanner();
  bootTimerMs = 0.0f;
  bootFromStasis = false;
  mode = GameMode::BOOTING;
  playSound(SoundId::POWER_ON);
  persistRequested = true;
  render();
}

void CthulhuEngine::startIntroSplash(bool returnToHome) {
  mode = GameMode::INTRO_SPLASH;
  introSlide = 0;
  introSlideElapsedMs = 0.0f;
  introSmileChimePlayed = false;
  introReturnToHome = returnToHome;
  clearBanner();
  displayContrast = 0.05f;
  particles.clear();
}

void CthulhuEngine::advanceIntroSlide() {
  if (introSlide < 2) {
    introSlide += 1;
    introSlideElapsedMs = 0.0f;
    introSmileChimePlayed = false;
    displayContrast = 0.08f;
    particles.clear();
    return;
  }
  displayContrast = 1.0f;
  particles.clear();
  clearBanner();
  mode = (introReturnToHome && hasInProgressPet) ? GameMode::HOME : GameMode::START_SCREEN;
  introReturnToHome = false;
}

// ----------------------------------------------------------------------------
// SNAPSHOT / METADATA HELPERS
// ----------------------------------------------------------------------------
bool CthulhuEngine::isSleeping() const {
  return stage != LifeStage::EGG && isNight && torchesOff;
}

const char* CthulhuEngine::getShortStageName() const {
  switch (stage) {
    case LifeStage::EGG: return "EGG";
    case LifeStage::BABY: return "BABY";
    case LifeStage::CHILD: return "CHLD";
    case LifeStage::TEEN: return "TEEN";
    case LifeStage::ADULT: return "ADLT";
    case LifeStage::ELDER: return "ELDR";
  }
  return "EGG";
}

const char* CthulhuEngine::getFormDisplayName() const {
  switch (stage) {
    case LifeStage::EGG: return "Abyssal Egg";
    case LifeStage::BABY: return "R'lyeh Spawn";
    case LifeStage::CHILD: return "Deep Cultling";
    case LifeStage::TEEN: return "Star-Spawn";
    case LifeStage::ADULT:
      if (adultForm == AdultForm::ASTRAL_DREAMER) return "Astral Dreamer";
      if (adultForm == AdultForm::SHOGGOTH_LORD) return "Shoggoth-Lord";
      return "Great Old One";
    case LifeStage::ELDER: return "Cosmic Elder";
  }
  return "Abyssal Egg";
}

double CthulhuEngine::getCurrentStageDurationMs() const {
  const PacingConfig& cfg = getPacingConfig(pacingMode);
  switch (stage) {
    case LifeStage::EGG: return cfg.eggMs;
    case LifeStage::BABY: return cfg.babyMs;
    case LifeStage::CHILD: return cfg.childMs;
    case LifeStage::TEEN: return cfg.teenMs;
    case LifeStage::ADULT: return cfg.adultToElderMs;
    case LifeStage::ELDER: return cfg.elderToAscendMs;
  }
  return cfg.eggMs;
}

std::string CthulhuEngine::formatWallClock() const {
  int h = wallClockMinutes / 60;
  int m = wallClockMinutes % 60;
  char buf[8];
  snprintf(buf, sizeof(buf), "%02d:%02d", h, m);
  return std::string(buf);
}

std::string CthulhuEngine::formatDurationShort(double ms) const {
  long long clamped = std::max(0LL, static_cast<long long>(ms / 1000.0));
  long long days = clamped / 86400;
  long long hrs = (clamped % 86400) / 3600;
  long long mins = (clamped % 3600) / 60;
  long long secs = clamped % 60;
  char buf[24];
  if (days > 0) snprintf(buf, sizeof(buf), "%lldD %lldH", days, hrs);
  else if (hrs > 0) snprintf(buf, sizeof(buf), "%lldH %lldM", hrs, mins);
  else if (mins > 0) snprintf(buf, sizeof(buf), "%lldM %lldS", mins, secs);
  else snprintf(buf, sizeof(buf), "%lldS", secs);
  return std::string(buf);
}

std::string CthulhuEngine::formatLockoutMMSS(double ms) const {
  int totalSec = std::max(0, static_cast<int>(ceil(ms / 1000.0)));
  int m = totalSec / 60;
  int s = totalSec % 60;
  char buf[16];
  snprintf(buf, sizeof(buf), "%d:%02d", m, s);
  return std::string(buf);
}

EngineSnapshot CthulhuEngine::getSnapshot() const {
  double dur = std::max(1.0, getCurrentStageDurationMs());
  double remMs = std::max(0.0, dur - stageElapsedMs);
  std::string scheduleLabel =
      (pacingMode == PacingMode::REALTIME && nightOverride != -1)
          ? (isNight ? "NIGHT OVERRIDE" : "DAY OVERRIDE")
          : (isNight ? "SLUMBER 21-07" : "AWAKE 07-21");

  char voltBuf[16];
  snprintf(voltBuf, sizeof(voltBuf), "%.2fV", getBatteryVoltage());

  EngineSnapshot snap{};
  snap.mode = mode;
  snap.stage = stage;
  snap.stageLabel = getShortStageName();
  snap.formName = getFormDisplayName();
  snap.adultForm = adultForm;
  snap.generation = generation;
  snap.cultistNumber = cultistNumber;
  snap.pacingMode = pacingMode;
  snap.sanity = static_cast<int>(roundf(sanity));
  snap.hunger = static_cast<int>(roundf(hunger));
  snap.careMisses = careMisses;
  snap.chantTraining = chantTraining;
  snap.chantLockoutSec = static_cast<int>(ceil(chantLockoutMs / 1000.0));
  snap.blightLevel = blightLevel;
  snap.ectoplasmCount = ectoplasmCount;
  snap.tentacleLevel = static_cast<int>(roundf(tentacleLevel));
  snap.isNight = isNight;
  snap.torchesOff = torchesOff;
  snap.isSleeping = isSleeping();
  snap.stageProgressPct = std::min(100, static_cast<int>(round((stageElapsedMs / dur) * 100.0)));
  snap.wallClockText = formatWallClock();
  snap.nextStageRemainingText = formatDurationShort(remMs);
  snap.scheduleLabel = scheduleLabel;
  snap.activeHex = activeHex;
  snap.controlsSwapped = (activeHex == ActiveHex::SWAP_AC);
  snap.displayInverted = displayInverted;
  snap.displayContrast = displayContrast;
  snap.displayFlashWhite = displayFlashWhite;
  snap.vibrateIntensity = std::max(vibrateIntensity, shakeFeedbackMs > 0.0f ? 0.65f : 0.0f);
  snap.defenseSurvivedSec = static_cast<int>(defenseElapsedMs / 1000.0f);
  snap.doomKills = doomKills;
  snap.batteryPct = static_cast<int>(roundf(batteryPct));
  snap.batteryVoltageText = voltBuf;
  snap.isCharging = isCharging;
  snap.isPoweredOff = (mode == GameMode::POWERED_OFF || mode == GameMode::POWERING_OFF);
  snap.hasInProgressPet = hasInProgressPet;
  return snap;
}

// ----------------------------------------------------------------------------
// MAIN SIMULATION TICK
// ----------------------------------------------------------------------------
void CthulhuEngine::updatePowerAndBattery(float dtMs) {
  if (hasExternalPmu) return;
  float dtSec = dtMs / 1000.0f;
  if (isCharging) {
    if (batteryPct < 100.0f) {
      batteryPct = std::min(100.0f, batteryPct + 2.8f * dtSec);
    }
    if (batteryPct > 22.0f) lowBatteryWarned = false;
  }
}

void CthulhuEngine::tick(float rawDtMs, int wallClockMin) {
  float dtMs = clampf(rawDtMs, 0.0f, 100.0f);
  elapsedMs += dtMs;
  if (wallClockMin >= 0) {
    wallClockMinutes = normalizeWallClock(wallClockMin);
  }

  updatePowerAndBattery(dtMs);

  // 1. Powered Off
  if (mode == GameMode::POWERED_OFF) {
    if (offScreenPeekMs > 0.0f) {
      offScreenPeekMs = std::max(0.0f, offScreenPeekMs - dtMs);
      displayContrast = (offScreenPeekMs < 260.0f) ? (offScreenPeekMs / 260.0f) : 1.0f;
      if (offScreenPeekMs <= 0.0f) {
        offScreenPeekMode = OffScreenPeekMode::NONE;
        displayContrast = 0.0f;
      }
    } else {
      displayContrast = 0.0f;
    }
    clearJustPressed();
    render();
    return;
  }

  // 2. Powering Off
  if (mode == GameMode::POWERING_OFF) {
    shutdownTimerMs += dtMs;
    displayContrast = (shutdownTimerMs > 320.0f)
                          ? std::max(0.0f, 1.0f - (shutdownTimerMs - 320.0f) / 260.0f)
                          : 1.0f;
    if (shutdownTimerMs >= 580.0f) {
      mode = GameMode::POWERED_OFF;
      poweredOff = true;
      offScreenPeekMode = OffScreenPeekMode::NONE;
      offScreenPeekMs = 0.0f;
      displayContrast = 0.0f;
      persistRequested = true;
    }
    clearJustPressed();
    render();
    return;
  }

  // 3. Booting
  if (mode == GameMode::BOOTING) {
    bootTimerMs += dtMs;
    displayContrast = std::min(1.0f, bootTimerMs / 260.0f);
    if (bootTimerMs >= 650.0f) {
      displayContrast = 1.0f;
      if (hasInProgressPet) {
        mode = GameMode::HOME;
        if (bootFromStasis) {
          bootFromStasis = false;
          showBanner("PET AWAKENED \xC2\xB7 RESTORED", COL::ABYSS_MINT, 1700.0f);
        }
      } else {
        startIntroSplash(false);
      }
      persistRequested = true;
    }
    clearJustPressed();
    render();
    return;
  }

  // 3b. Custom 3-Slide Dedication Intro (Tap or press button to advance each screen)
  if (mode == GameMode::INTRO_SPLASH) {
    introSlideElapsedMs += dtMs;
    updateParticles(dtMs);

    displayContrast = std::min(1.0f, introSlideElapsedMs / 220.0f);

    if (introSlide == 2 && introSlideElapsedMs >= 950.0f && !introSmileChimePlayed) {
      introSmileChimePlayed = true;
      playSound(SoundId::SMILE_CHIME);
      for (int i = 0; i < 14; ++i) {
        float a = (static_cast<float>(i) / 14.0f) * PI_F * 2.0f;
        float px = AMOLED_CENTER + cosf(a) * 66.0f;
        float py = 102.0f + sinf(a) * 66.0f;
        particles.push_back({
            px,
            py,
            cosf(a) * (14.0f + (i % 3) * 7.0f),
            sinf(a) * (14.0f + (i % 3) * 7.0f) - 6.0f,
            (i % 2 == 0) ? COL::GOLD : COL::CRIMSON_HOT,
            650.0f + (i % 4) * 140.0f,
            950.0f,
        });
      }
    }

    if (introSlideElapsedMs >= 260.0f &&
        (justPressed[static_cast<int>(ButtonId::A)] ||
         justPressed[static_cast<int>(ButtonId::B)] ||
         justPressed[static_cast<int>(ButtonId::C)] ||
         justPressed[static_cast<int>(ButtonId::R)])) {
      playSound(SoundId::TOUCH_TAP);
      advanceIntroSlide();
    }
    clearJustPressed();
    render();
    return;
  }

  // 4. Start Screen
  if (mode == GameMode::START_SCREEN) {
    if (bannerTimerMs > 0.0f) bannerTimerMs = std::max(0.0f, bannerTimerMs - dtMs);
    updateParticles(dtMs);
    if (justPressed[static_cast<int>(ButtonId::B)] || justPressed[static_cast<int>(ButtonId::R)]) {
      startNewPetFromStartScreen();
    }
    clearJustPressed();
    render();
    return;
  }

  if (bannerTimerMs > 0.0f) bannerTimerMs = std::max(0.0f, bannerTimerMs - dtMs);
  if (hexWarningMs > 0.0f) hexWarningMs = std::max(0.0f, hexWarningMs - dtMs);
  if (pokeFlashMs > 0.0f) pokeFlashMs = std::max(0.0f, pokeFlashMs - dtMs);
  if (shakeFeedbackMs > 0.0f) shakeFeedbackMs = std::max(0.0f, shakeFeedbackMs - dtMs);
  if (evolveFlashMs > 0.0f) evolveFlashMs = std::max(0.0f, evolveFlashMs - dtMs);
  if (cleanseWaveMs > 0.0f) cleanseWaveMs = std::max(0.0f, cleanseWaveMs - dtMs);
  if (defenseCooldownMs > 0.0f) defenseCooldownMs = std::max(0.0f, defenseCooldownMs - dtMs);
  if (chantLockoutMs > 0.0) chantLockoutMs = std::max(0.0, chantLockoutMs - dtMs);

  updateParticles(dtMs);

  if (mode == GameMode::JUMPSCARE) {
    updateJumpscare(dtMs);
    clearJustPressed();
    render();
    return;
  }
  if (mode == GameMode::EYE_TAKEOVER) {
    updateEyeTakeover(dtMs);
    clearJustPressed();
    render();
    return;
  }
  if (mode == GameMode::DOOM_TOME) {
    updateDoomDefense(dtMs);
    clearJustPressed();
    render();
    return;
  }
  if (mode == GameMode::GAME_OVER) {
    updateGameOver(dtMs);
    clearJustPressed();
    render();
    return;
  }
  if (mode == GameMode::ASCENSION) {
    updateAscension(dtMs);
    clearJustPressed();
    render();
    return;
  }

  updateLifecycleAndNeeds(dtMs);

  switch (mode) {
    case GameMode::HOME:
      updateHome();
      break;
    case GameMode::SACRIFICE_MENU:
      updateSacrificeMenu();
      break;
    case GameMode::FEED_ANIM:
      feedAnimTimerMs -= dtMs;
      if (feedAnimTimerMs <= 0.0f) mode = GameMode::HOME;
      break;
    case GameMode::CHANT:
      updateChant(dtMs);
      break;
    case GameMode::LEDGER:
      if (justPressed[static_cast<int>(ButtonId::C)] ||
          justPressed[static_cast<int>(ButtonId::B)] ||
          justPressed[static_cast<int>(ButtonId::A)]) {
        mode = GameMode::HOME;
        playSound(SoundId::MENU_BACK);
      }
      break;
    default:
      break;
  }

  if (stage != LifeStage::EGG && sanity <= 10.0f) {
    if (defenseCooldownMs <= 0.0f) {
      startEyeTakeover();
    } else if (sanity <= 0.0f) {
      triggerInsanityGameOver();
    }
  }

  clearJustPressed();
  render();
}

void CthulhuEngine::updateLifecycleAndNeeds(float dtMs) {
  const PacingConfig& cfg = getPacingConfig(pacingMode);
  float dtSec = dtMs / 1000.0f;

  stageElapsedMs += dtMs;
  totalAgeMs += dtMs;
  idleMs += dtMs;

  if (stage == LifeStage::EGG) {
    if (stageElapsedMs >= cfg.eggMs) evolveToNextStage();
    return;
  }

  // Day/Night cycle
  if (pacingMode == PacingMode::REALTIME) {
    bool wallIsNight = isWallClockSleepMinute(wallClockMinutes);
    if (lastWallClockIsNight != -1 && (wallIsNight ? 1 : 0) != lastWallClockIsNight) {
      nightOverride = -1;
    }
    lastWallClockIsNight = wallIsNight ? 1 : 0;

    bool targetNight = (nightOverride != -1) ? (nightOverride == 1) : wallIsNight;
    if (targetNight != isNight) {
      isNight = targetNight;
      torchesWarnVoiced = false;
      if (!isNight) {
        torchesOff = false;
        playSound(SoundId::VOICE_DAWN_WAKE);
        showBanner("DAWN 07:00! AWAKE", COL::GOLD, 1600.0f);
      } else {
        playSound(SoundId::BTN_CLICK);
        playSound(SoundId::VOICE_NIGHT_SLEEPY);
        showBanner("21:00 SLUMBER: TORCHES OFF", COL::PURPLE_GLOW, 1700.0f);
      }
    }
  } else {
    dayNightElapsedMs += dtMs;
    double targetPhaseMs = isNight ? cfg.nightLengthMs : cfg.dayLengthMs;
    if (dayNightElapsedMs >= targetPhaseMs) {
      dayNightElapsedMs = 0.0;
      isNight = !isNight;
      torchesWarnVoiced = false;
      if (!isNight) {
        torchesOff = false;
        playSound(SoundId::VOICE_DAWN_WAKE);
        showBanner("DAWN BREAKS", COL::GOLD, 1400.0f);
      } else {
        playSound(SoundId::BTN_CLICK);
        playSound(SoundId::VOICE_NIGHT_SLEEPY);
        showBanner("SLEEPY! TORCHES OFF", COL::PURPLE_GLOW, 1700.0f);
      }
    }
  }

  bool sleeping = isSleeping();

  if (sleeping) {
    float sleepRegenPerSec = (pacingMode == PacingMode::REALTIME) ? (4.0f / 3600.0f) : 0.65f;
    sanity = std::min(100.0f, sanity + sleepRegenPerSec * dtSec);
  } else {
    float babyMult = (stage == LifeStage::BABY) ? 1.33f : 1.0f;
    hunger = std::max(0.0f, hunger - cfg.hungerDrainPerSec * babyMult * dtSec);
    if (hunger < 20.0f && !hungryCallVoiced) {
      hungryCallVoiced = true;
      playSound(SoundId::VOICE_HUNGRY_CALL);
    } else if (hunger >= 35.0f) {
      hungryCallVoiced = false;
    }

    float sanityDrain = cfg.sanityDrainBasePerSec;
    if (hunger <= 0.0f) sanityDrain += 0.75f;
    if (ectoplasmCount > 0) sanityDrain += ectoplasmCount * 0.22f;
    if (blightLevel > 0) sanityDrain += blightLevel * 0.65f;
    if (isNight && !torchesOff) sanityDrain += 0.45f;
    sanity = std::max(0.0f, sanity - sanityDrain * dtSec);

    wasteTimerMs += dtMs;
    double wasteCadence = (stage == LifeStage::BABY) ? (cfg.wasteIntervalMs * 0.75) : cfg.wasteIntervalMs;
    if (wasteTimerMs >= wasteCadence) {
      wasteTimerMs = 0.0;
      bool spawnedWaste = false;
      if (ectoplasmCount < 4) {
        ectoplasmCount += 1;
        spawnedWaste = true;
        playSound(SoundId::BTN_CLICK);
      }
      tentacleLevel = std::min(100.0f, tentacleLevel + 24.0f);
      syncTentacleReach();
      if (ectoplasmCount >= 3 && blightLevel < 2 && randFloat() < 0.55f) {
        blightLevel += 1;
        playSound(SoundId::HEX_GLITCH);
        playSound(SoundId::VOICE_BLIGHT_ONSET);
        showBanner("BLIGHT SPORES! USE SALVE", COL::PURPLE_GLOW, 1600.0f);
      } else if (spawnedWaste) {
        playSound(SoundId::VOICE_WASTE_DROP);
      }
    }
  }

  bool neglectedNow = (hunger <= 0.0f || blightLevel > 0 || ectoplasmCount >= 3 || (isNight && !torchesOff));
  if (neglectedNow) {
    neglectAccumMs += dtMs;
    if (neglectAccumMs >= cfg.careMissIntervalMs) {
      neglectAccumMs = 0.0;
      careMisses += 1;
      if (isNight && !torchesOff && !torchesWarnVoiced) {
        torchesWarnVoiced = true;
        playSound(SoundId::VOICE_TORCHES_LEFT_ON);
      }
    }
  } else {
    neglectAccumMs = std::max(0.0, neglectAccumMs - dtMs * 0.5);
  }

  updateWhispers(dtMs);
  updateHexes(dtMs);
  if (sanity < 20.0f && sanity > 10.0f && idleMs >= 25000.0 && !sleeping) {
    startJumpscare();
    return;
  }

  double stageDur = getCurrentStageDurationMs();
  if (stageElapsedMs >= stageDur) {
    evolveToNextStage();
  }
}

void CthulhuEngine::evolveToNextStage() {
  stageElapsedMs = 0.0;
  evolveFlashMs = 900.0f;
  spawnBurst(static_cast<float>(AMOLED_CENTER), 102.0f, COL::GOLD, 22);
  spawnBurst(static_cast<float>(AMOLED_CENTER), 102.0f, COL::ABYSS_MINT, 14);
  persistRequested = true;

  if (stage == LifeStage::EGG) {
    stage = LifeStage::BABY;
    hunger = 75.0f;
    sanity = 92.0f;
    playSound(SoundId::EGG_HATCH);
    playSound(SoundId::VOICE_HATCH_BABY);
    showBanner("HATCHED: R'LYEH SPAWN!", COL::ABYSS_MINT, 2000.0f);
  } else if (stage == LifeStage::BABY) {
    stage = LifeStage::CHILD;
    playSound(SoundId::EVOLVE);
    playSound(SoundId::VOICE_EVOLVE_CHILD);
    showBanner("EVOLVED: DEEP CULTLING", COL::ABYSS_MINT, 2000.0f);
  } else if (stage == LifeStage::CHILD) {
    stage = LifeStage::TEEN;
    playSound(SoundId::EVOLVE);
    playSound(SoundId::VOICE_EVOLVE_TEEN);
    showBanner("EVOLVED: STAR-SPAWN", COL::PURPLE_GLOW, 2000.0f);
  } else if (stage == LifeStage::TEEN) {
    stage = LifeStage::ADULT;
    playSound(SoundId::EVOLVE);
    if (careMisses <= 1 && sanity >= 55.0f && chantTraining >= 1) {
      adultForm = AdultForm::ASTRAL_DREAMER;
      playSound(SoundId::VOICE_ADULT_DREAMER);
      showBanner("ADULT: ASTRAL DREAMER!", COL::GOLD, 2200.0f);
    } else if (careMisses >= 5) {
      adultForm = AdultForm::SHOGGOTH_LORD;
      playSound(SoundId::VOICE_ADULT_SHOGGOTH);
      showBanner("ADULT: SHOGGOTH-LORD!", COL::CRIMSON_HOT, 2200.0f);
    } else {
      adultForm = AdultForm::GREAT_OLD_ONE;
      playSound(SoundId::VOICE_ADULT_GREAT_ONE);
      showBanner("ADULT: GREAT OLD ONE!", COL::ABYSS_MINT, 2200.0f);
    }
  } else if (stage == LifeStage::ADULT) {
    if (careMisses <= 2 && sanity >= 50.0f) {
      stage = LifeStage::ELDER;
      adultForm = AdultForm::COSMIC_ELDER;
      playSound(SoundId::ASCENSION);
      playSound(SoundId::VOICE_ELDER_SECRET);
      showBanner("SECRET: COSMIC ELDER!", COL::GOLD, 2400.0f);
    } else {
      startAscensionDeparture();
    }
  } else if (stage == LifeStage::ELDER) {
    startAscensionDeparture();
  }
}

void CthulhuEngine::startAscensionDeparture() {
  mode = GameMode::ASCENSION;
  ascensionTimerMs = 0.0f;
  playSound(SoundId::ASCENSION);
  playSound(SoundId::VOICE_ASCENSION_DEPART);
}

void CthulhuEngine::updateAscension(float dtMs) {
  ascensionTimerMs += dtMs;
  if (ascensionTimerMs >= 3600.0f) {
    generation += 1;
    startFreshEgg(false);
    playSound(SoundId::VOICE_NEW_GEN_EGG);
    char buf[32];
    snprintf(buf, sizeof(buf), "GEN #%d EGG LEFT", generation);
    showBanner(buf, COL::GOLD, 2200.0f);
  }
}

void CthulhuEngine::startFreshEgg(bool resetAll) {
  stage = LifeStage::EGG;
  adultForm = AdultForm::NONE;
  stageElapsedMs = 0.0;
  if (resetAll) totalAgeMs = 0.0;
  sanity = 95.0f;
  hunger = 80.0f;
  careMisses = 0;
  chantTraining = 0;
  chantLockoutMs = 0.0;
  chantBankedSanity = 0;
  snackStreak = 0;
  blightLevel = 0;
  ectoplasmCount = 0;
  tentacleLevel = 0.0f;
  initTentacles();
  isNight = false;
  torchesOff = false;
  dayNightElapsedMs = 0.0;
  wasteTimerMs = 0.0;
  neglectAccumMs = 0.0;
  eggStirVoiced = false;
  eggCrackVoiced = false;
  hungryCallVoiced = false;
  torchesWarnVoiced = false;
  activeHex = ActiveHex::NONE;
  displayInverted = false;
  displayContrast = 1.0f;
  displayFlashWhite = false;
  vibrateIntensity = 0.0f;
  hasInProgressPet = true;
  poweredOff = false;
  persistRequested = true;
  mode = GameMode::HOME;
}

void CthulhuEngine::nudgeEgg(int fxX, int fxY, double boostMs) {
  stageElapsedMs += boostMs;
  pokeFlashMs = 220.0f;
  spawnBurst(static_cast<float>(fxX), static_cast<float>(fxY), COL::PURPLE_GLOW, 8);
  playSound(SoundId::TOUCH_TAP);
  double dur = getCurrentStageDurationMs();
  if (stageElapsedMs >= dur) {
    evolveToNextStage();
  } else if (stageElapsedMs >= dur * 0.6 && !eggCrackVoiced) {
    eggCrackVoiced = true;
    playSound(SoundId::VOICE_EGG_CRACK);
  } else if (!eggStirVoiced) {
    eggStirVoiced = true;
    playSound(SoundId::VOICE_EGG_STIR);
  }
}

// ----------------------------------------------------------------------------
// CARE ACTIONS
// ----------------------------------------------------------------------------
void CthulhuEngine::updateHome() {
  if (stage == LifeStage::EGG) {
    if (justPressed[static_cast<int>(ButtonId::A)] ||
        justPressed[static_cast<int>(ButtonId::B)] ||
        justPressed[static_cast<int>(ButtonId::C)]) {
      nudgeEgg(AMOLED_CENTER, 108);
    }
    return;
  }

  if (justPressed[static_cast<int>(ButtonId::A)]) {
    menuIndex = (menuIndex + 1) % 5;
    playSound(SoundId::BTN_CLICK);
  } else if (justPressed[static_cast<int>(ButtonId::C)]) {
    menuIndex = (menuIndex + 4) % 5;
    playSound(SoundId::BTN_CLICK);
  } else if (justPressed[static_cast<int>(ButtonId::B)]) {
    activateCareMenu(menuIndex);
  } else if (justPressed[static_cast<int>(ButtonId::R)]) {
    mode = GameMode::LEDGER;
    playSound(SoundId::BTN_CLICK);
  }
}

void CthulhuEngine::activateCareMenu(int idx) {
  if (idx == 3) {
    toggleTorches();
    return;
  }
  if (isSleeping()) {
    showBanner("WAKE WITH TORCHES!", COL::PURPLE_GLOW, 1300.0f);
    playSound(SoundId::MENU_BACK);
    return;
  }

  switch (idx) {
    case 0:
      sacrificeChoice = 0;
      mode = GameMode::SACRIFICE_MENU;
      playSound(SoundId::MENU_SELECT);
      break;
    case 1:
      performCleanseSweep();
      break;
    case 2:
      performMedicineSalve();
      break;
    case 4:
      if (chantLockoutMs > 0.0) {
        playSound(SoundId::TOME_LOCKED);
        playSound(SoundId::VOICE_CHANT_LOCKED);
        showBanner("LOCKED " + formatLockoutMMSS(chantLockoutMs), COL::CRIMSON_HOT, 1600.0f);
        return;
      }
      startChant();
      break;
  }
}

void CthulhuEngine::updateSacrificeMenu() {
  if (justPressed[static_cast<int>(ButtonId::A)] || justPressed[static_cast<int>(ButtonId::R)]) {
    sacrificeChoice = (sacrificeChoice == 0) ? 1 : 0;
    playSound(SoundId::BTN_CLICK);
  } else if (justPressed[static_cast<int>(ButtonId::C)]) {
    mode = GameMode::HOME;
    playSound(SoundId::MENU_BACK);
  } else if (justPressed[static_cast<int>(ButtonId::B)]) {
    performSacrificeFeed();
  }
}

void CthulhuEngine::performSacrificeFeed() {
  if (sacrificeChoice == 0) {
    if (hunger >= 98.0f) {
      playSound(SoundId::MENU_BACK);
      playSound(SoundId::VOICE_ALREADY_FULL);
      showBanner("ALREADY APPEASED!", COL::GOLD, 1200.0f);
      mode = GameMode::HOME;
      return;
    }
    hunger = std::min(100.0f, hunger + 40.0f);
    snackStreak = 0;
    feedItemType = FeedItemType::MEAL;
    feedAnimTimerMs = 1150.0f;
    mode = GameMode::FEED_ANIM;
    spawnBurst(static_cast<float>(AMOLED_CENTER), 108.0f, COL::CRIMSON_HOT, 12);
    playSound(SoundId::RITUAL_SUCCESS);
    feedHeartToggle = !feedHeartToggle;
    playSound(feedHeartToggle ? SoundId::VOICE_FEED_HEART_1 : SoundId::VOICE_FEED_HEART_2);
    showBanner("HEART DEVOURED! +40 HNG", COL::CRIMSON_HOT, 1300.0f);
  } else {
    hunger = std::min(100.0f, hunger + 15.0f);
    sanity = std::min(100.0f, sanity + 12.0f);
    snackStreak += 1;
    feedItemType = FeedItemType::SNACK;
    feedAnimTimerMs = 1150.0f;
    mode = GameMode::FEED_ANIM;
    spawnBurst(static_cast<float>(AMOLED_CENTER), 108.0f, COL::GOLD, 12);
    playSound(SoundId::RITUAL_SUCCESS);
    if (snackStreak >= 4 && blightLevel < 2) {
      blightLevel += 1;
      snackStreak = 0;
      playSound(SoundId::VOICE_SNACK_OVERLOAD);
      showBanner("TOO MANY SNACKS! BLIGHT", COL::PURPLE_GLOW, 1700.0f);
    } else {
      playSound(SoundId::VOICE_FEED_RELIC);
      showBanner("SOUL RELIC! +12 SAN", COL::GOLD, 1300.0f);
    }
  }
  persistRequested = true;
}

void CthulhuEngine::performCleanseSweep() {
  if (ectoplasmCount <= 0 && tentacleLevel <= 3.0f) {
    playSound(SoundId::BTN_CLICK);
    playSound(SoundId::VOICE_CLEANSE_ALREADY);
    showBanner("ALTAR ALREADY PURE", COL::ABYSS_MINT, 1100.0f);
    return;
  }
  ectoplasmCount = 0;
  tentacleLevel = 0.0f;
  for (auto& t : tentacles) t.reach = 0.0f;
  cleanseWaveMs = 600.0f;
  sanity = std::min(100.0f, sanity + 5.0f);
  spawnBurst(static_cast<float>(AMOLED_CENTER), 124.0f, COL::ABYSS_MINT, 14);
  playSound(SoundId::CLEANSE_DONE);
  playSound(SoundId::VOICE_CLEANSE_DONE);
  showBanner("ALTAR CLEANSED! +5 SAN", COL::ABYSS_MINT, 1400.0f);
  persistRequested = true;
}

bool CthulhuEngine::tryCleanseAtPoint(int x, int y, float radius) {
  for (int i = 0; i < ectoplasmCount; ++i) {
    const EctoplasmSpot& spot = ECTOPLASM_SLOTS[i];
    if (hypotf(static_cast<float>(x - spot.x), static_cast<float>(y - spot.y)) <= radius) {
      ectoplasmCount = std::max(0, ectoplasmCount - 1);
      spawnBurst(static_cast<float>(spot.x), static_cast<float>(spot.y), COL::SLIME_GREEN, 10);
      playSound(SoundId::CLEANSE_HIT);
      if (ectoplasmCount == 0 && tentacleLevel <= 5.0f) {
        sanity = std::min(100.0f, sanity + 4.0f);
        playSound(SoundId::CLEANSE_DONE);
        playSound(SoundId::VOICE_CLEANSE_DONE);
        showBanner("ECTOPLASM PURGED!", COL::ABYSS_MINT, 1200.0f);
      }
      return true;
    }
  }

  static const float fracs[2] = {0.55f, 0.95f};
  for (auto& t : tentacles) {
    if (t.reach <= 0.06f) continue;
    for (float frac : fracs) {
      float r = AMOLED_RADIUS - t.reach * 48.0f * frac;
      float tx = AMOLED_CENTER + cosf(t.angle) * r;
      float ty = AMOLED_CENTER + sinf(t.angle) * r;
      if (hypotf(static_cast<float>(x) - tx, static_cast<float>(y) - ty) <= radius) {
        t.reach = std::max(0.0f, t.reach - 0.6f);
        tentacleLevel = std::max(0.0f, tentacleLevel - 18.0f);
        spawnBurst(tx, ty, COL::SLIME_GREEN, 7);
        playSound(SoundId::CLEANSE_HIT);
        return true;
      }
    }
  }
  return false;
}

void CthulhuEngine::performMedicineSalve() {
  if (blightLevel <= 0) {
    playSound(SoundId::MENU_BACK);
    showBanner("NO BLIGHT TO CURE", COL::CYAN_GLOW, 1100.0f);
    return;
  }
  blightLevel = std::max(0, blightLevel - 1);
  spawnBurst(static_cast<float>(AMOLED_CENTER), 98.0f, COL::CYAN_GLOW, 16);
  playSound(SoundId::MEDICINE_CURE);
  if (blightLevel == 0) {
    sanity = std::min(100.0f, sanity + 8.0f);
    playSound(SoundId::VOICE_SALVE_CURED);
    showBanner("BLIGHT CURED! +8 SAN", COL::CYAN_GLOW, 1500.0f);
  } else {
    playSound(SoundId::VOICE_SALVE_PARTIAL);
    showBanner("DOSE 1 GIVEN! 1 MORE", COL::CYAN_GLOW, 1400.0f);
  }
  persistRequested = true;
}

void CthulhuEngine::toggleTorches() {
  torchesOff = !torchesOff;
  playSound(SoundId::TORCH_TOGGLE);
  if (torchesOff) {
    if (isNight) playSound(SoundId::VOICE_SLUMBER_START);
    showBanner(isNight ? "TORCHES OFF \xC2\xB7 SLUMBER" : "TORCHES DIMMED", COL::PURPLE_GLOW, 1300.0f);
  } else {
    showBanner("TORCHES LIT", COL::GOLD, 1100.0f);
  }
  persistRequested = true;
}

// ----------------------------------------------------------------------------
// CHANT MINI-GAME
// ----------------------------------------------------------------------------
int CthulhuEngine::getStageChantRuneCount() const {
  if (stage == LifeStage::BABY) return 3;
  if (stage == LifeStage::CHILD) return 4;
  if (stage == LifeStage::TEEN) return 5;
  return 6;
}

std::vector<CthulhuEngine::ChantSlot> CthulhuEngine::getChantRuneLayout(int count) const {
  struct Def {
    const MonoBitmap* rune;
    uint16_t col;
    uint16_t dark;
  };
  static const Def defs[6] = {
      {&RUNE_A, COL::ABYSS_MINT, COL::ABYSS_DARK},
      {&RUNE_B, COL::PURPLE_GLOW, COL::PURPLE_DARK},
      {&RUNE_C, COL::CRIMSON_HOT, COL::CRIMSON_DARK},
      {&RUNE_D, COL::GOLD, COL::GOLD_DARK},
      {&RUNE_E, COL::CYAN_GLOW, COL::NIGHT_SKY},
      {&RUNE_F, COL::ORANGE, COL::CRIMSON_DARK},
  };
  const int cy = 132;
  const float orbitR = (count == 3) ? 36.0f : (count == 4) ? 38.0f : (count == 5) ? 42.0f : 45.0f;
  const int r = (count <= 4) ? 19 : 17;
  const float startAngle = (count == 4) ? (-PI_F * 0.75f) : (-PI_F * 0.5f);
  const float step = (PI_F * 2.0f) / static_cast<float>(count);

  std::vector<ChantSlot> slots;
  slots.reserve(count);
  for (int i = 0; i < count; ++i) {
    float a = startAngle + i * step;
    slots.push_back({
        i,
        static_cast<int>(roundf(AMOLED_CENTER + cosf(a) * orbitR)),
        static_cast<int>(roundf(cy + sinf(a) * orbitR)),
        r,
        defs[i].rune,
        defs[i].col,
        defs[i].dark,
    });
  }
  return slots;
}

void CthulhuEngine::getChantTempoMs(int& litMs, int& stepMs) const {
  float speedFactor = std::max(0.46f, powf(0.91f, static_cast<float>(chantRound - 1)));
  litMs = std::max(190, static_cast<int>(roundf(410.0f * speedFactor)));
  int gapMs = std::max(95, static_cast<int>(roundf(190.0f * speedFactor)));
  stepMs = litMs + gapMs;
}

void CthulhuEngine::startChant() {
  chantRuneCount = getStageChantRuneCount();
  chantRound = 1;
  chantBankedSanity = 0;
  int startLen = (stage == LifeStage::BABY) ? 2 : 3;
  chantSeq.clear();
  for (int i = 0; i < startLen; ++i) chantSeq.push_back(randInt(chantRuneCount));
  chantPhase = ChantPhase::SHOWING;
  chantShowIndex = 0;
  chantShowTimerMs = 460.0f;
  chantInputIndex = 0;
  chantLitRune = -1;
  chantLitTimerMs = 0.0f;
  mode = GameMode::CHANT;
  playSound(SoundId::MENU_SELECT);
  playSound(SoundId::VOICE_CHANT_START);
}

void CthulhuEngine::continueChantNextRound() {
  chantRound += 1;
  chantSeq.push_back(randInt(chantRuneCount));
  chantPhase = ChantPhase::SHOWING;
  chantShowIndex = 0;
  chantShowTimerMs = 420.0f;
  chantInputIndex = 0;
  chantLitRune = -1;
  chantLitTimerMs = 0.0f;
  playSound(SoundId::MENU_SELECT);
}

void CthulhuEngine::claimChantAndLeave() {
  int gained = chantBankedSanity;
  sanity = std::min(100.0f, sanity + static_cast<float>(gained));
  chantTraining += std::max(1, chantRound);
  chantBankedSanity = 0;
  spawnBurst(static_cast<float>(AMOLED_CENTER), 110.0f, COL::PURPLE_GLOW, 20);
  playSound(SoundId::RITUAL_SUCCESS);
  playSound(SoundId::VOICE_CHANT_WIN);
  char buf[36];
  snprintf(buf, sizeof(buf), "MIND CALMED! +%d SAN", gained);
  showBanner(buf, COL::ABYSS_MINT, 1700.0f);
  mode = GameMode::HOME;
  persistRequested = true;
}

void CthulhuEngine::playChantTone(int runeIdx) {
  switch (runeIdx) {
    case 0: playSound(SoundId::CHANT_TONE_A); break;
    case 1: playSound(SoundId::CHANT_TONE_B); break;
    case 2: playSound(SoundId::CHANT_TONE_C); break;
    case 3: playSound(SoundId::CHANT_TONE_D); break;
    case 4: playSound(SoundId::CHANT_TONE_E); break;
    default: playSound(SoundId::CHANT_TONE_F); break;
  }
}

void CthulhuEngine::submitChantRune(int pressedIdx) {
  if (chantPhase != ChantPhase::PLAYER_INPUT) return;
  if (pressedIdx < 0 || pressedIdx >= chantRuneCount) return;

  int expected = chantSeq[chantInputIndex];
  if (pressedIdx == expected) {
    chantLitRune = pressedIdx;
    chantLitTimerMs = 220.0f;
    playChantTone(pressedIdx);
    chantInputIndex += 1;
    if (chantInputIndex >= static_cast<int>(chantSeq.size())) {
      chantBankedSanity += 6;
      chantPhase = ChantPhase::DECISION;
      chantLitRune = -1;
      spawnBurst(static_cast<float>(AMOLED_CENTER), 116.0f, COL::ABYSS_MINT, 14);
      playSound(SoundId::RITUAL_SUCCESS);
    }
  } else {
    chantBankedSanity = 0;
    sanity = std::max(0.0f, sanity - 15.0f);
    chantLockoutMs = (pacingMode == PacingMode::REALTIME) ? (5.0 * 60000.0) : 30000.0;
    spawnBurst(static_cast<float>(AMOLED_CENTER), 110.0f, COL::CRIMSON_HOT, 18);
    playSound(SoundId::ANGRY_ROAR);
    playSound(SoundId::VOICE_CHANT_FAIL);
    showBanner((pacingMode == PacingMode::REALTIME)
                   ? "DISCORD! -15 SAN \xC2\xB7 5M LOCK"
                   : "DISCORD! -15 SAN \xC2\xB7 30S LOCK",
               COL::CRIMSON_HOT, 2200.0f);
    mode = GameMode::HOME;
    persistRequested = true;
  }
}

void CthulhuEngine::updateChant(float dtMs) {
  if (chantLitTimerMs > 0.0f) {
    chantLitTimerMs = std::max(0.0f, chantLitTimerMs - dtMs);
    if (chantLitTimerMs == 0.0f) chantLitRune = -1;
  }
  if (chantPhase == ChantPhase::SHOWING) {
    chantShowTimerMs -= dtMs;
    if (chantShowTimerMs <= 0.0f) {
      if (chantShowIndex < static_cast<int>(chantSeq.size())) {
        int litMs = 0, stepMs = 0;
        getChantTempoMs(litMs, stepMs);
        int runeIdx = chantSeq[chantShowIndex];
        chantLitRune = runeIdx;
        chantLitTimerMs = static_cast<float>(litMs);
        playChantTone(runeIdx);
        chantShowIndex += 1;
        chantShowTimerMs = static_cast<float>(stepMs);
      } else {
        chantPhase = ChantPhase::PLAYER_INPUT;
        chantInputIndex = 0;
      }
    }
    return;
  }

  if (chantPhase == ChantPhase::DECISION) {
    if (justPressed[static_cast<int>(ButtonId::A)]) {
      claimChantAndLeave();
    } else if (justPressed[static_cast<int>(ButtonId::B)] || justPressed[static_cast<int>(ButtonId::C)]) {
      continueChantNextRound();
    }
    return;
  }

  if (justPressed[static_cast<int>(ButtonId::A)]) submitChantRune(0);
  else if (justPressed[static_cast<int>(ButtonId::B)]) submitChantRune(1);
  else if (justPressed[static_cast<int>(ButtonId::C)]) submitChantRune(2);
  else if (justPressed[static_cast<int>(ButtonId::L)] && chantRuneCount >= 4) submitChantRune(3);
  else if (justPressed[static_cast<int>(ButtonId::R)] && chantRuneCount >= 5) submitChantRune(4);
}

// ----------------------------------------------------------------------------
// LAST-CHANCE SANITY SAVER: EYE TAKEOVER + 3D DOOM SANCTUM
// ----------------------------------------------------------------------------
void CthulhuEngine::startEyeTakeover() {
  mode = GameMode::EYE_TAKEOVER;
  eyeIntroTimerMs = 0.0f;
  displayInverted = false;
  displayContrast = 1.0f;
  displayFlashWhite = false;
  vibrateIntensity = 0.85f;
  playSound(SoundId::EYE_TAKEOVER);
  playSound(SoundId::VOICE_EYE_DEFEND);
}

void CthulhuEngine::updateEyeTakeover(float dtMs) {
  eyeIntroTimerMs += dtMs;
  if (eyeIntroTimerMs > 1200.0f) vibrateIntensity = 0.25f;
  if (eyeIntroTimerMs >= 2200.0f) {
    vibrateIntensity = 0.0f;
    enterDoomDefense();
  }
}

CthulhuEngine::DoomEnemy CthulhuEngine::createDoomEnemy(DoomEnemyType type, float x, float y) {
  int maxHp = (type == DoomEnemyType::BOSS) ? 18
            : (type == DoomEnemyType::WRAITH) ? 4
            : (type == DoomEnemyType::IMP) ? 3 : 2;
  float fireCd = (type == DoomEnemyType::BOSS) ? 1600.0f
               : (type == DoomEnemyType::STALKER) ? 900.0f
               : (1400.0f + static_cast<float>(randInt(1100)));
  return {type, x, y, maxHp, maxHp, true, 0.0f, fireCd, 0.0f, 0.0f, 0};
}

bool CthulhuEngine::isOpenFloorCell(int mx, int my) const {
  if (my < 0 || my >= DOOM_MAP_SIZE || mx < 0 || mx >= DOOM_MAP_SIZE) return false;
  return doomMap[my][mx] == 0;
}

bool CthulhuEngine::canEnemyOccupy(float x, float y) const {
  const float r = 0.22f;
  return !isMapSolid(static_cast<int>(floorf(x - r)), static_cast<int>(floorf(y - r))) &&
         !isMapSolid(static_cast<int>(floorf(x + r)), static_cast<int>(floorf(y - r))) &&
         !isMapSolid(static_cast<int>(floorf(x - r)), static_cast<int>(floorf(y + r))) &&
         !isMapSolid(static_cast<int>(floorf(x + r)), static_cast<int>(floorf(y + r)));
}

bool CthulhuEngine::isValidDoorSite(const uint8_t grid[DOOM_MAP_SIZE][DOOM_MAP_SIZE], int x, int y) const {
  if (x <= 1 || x >= DOOM_MAP_SIZE - 2 || y <= 1 || y >= DOOM_MAP_SIZE - 2) return false;
  uint8_t n = grid[y - 1][x], s = grid[y + 1][x], w = grid[y][x - 1], e = grid[y][x + 1];
  bool horizWall = (w == 1 || w == 2) && (e == 1 || e == 2) && n == 0 && s == 0;
  bool vertWall = (n == 1 || n == 2) && (s == 1 || s == 2) && w == 0 && e == 0;
  return horizWall || vertWall;
}

void CthulhuEngine::carveFramedOpening(
    uint8_t grid[DOOM_MAP_SIZE][DOOM_MAP_SIZE], int x, int y, bool preferDoor) const {
  if (x <= 0 || x >= DOOM_MAP_SIZE - 1 || y <= 0 || y >= DOOM_MAP_SIZE - 1) return;
  if (preferDoor && isValidDoorSite(grid, x, y)) grid[y][x] = 3;
  else grid[y][x] = 0;
}

void CthulhuEngine::ensureDoomMapConnected(uint8_t grid[DOOM_MAP_SIZE][DOOM_MAP_SIZE]) const {
  constexpr int N = DOOM_MAP_SIZE;
  uint8_t visited[N * N];
  uint8_t queue[N * N];

  for (int pass = 0; pass < 16; ++pass) {
    memset(visited, 0, sizeof(visited));
    int startIdx = -1;
    for (int y = 1; y < N - 1 && startIdx < 0; ++y) {
      for (int x = 1; x < N - 1; ++x) {
        if (grid[y][x] == 0) {
          startIdx = y * N + x;
          break;
        }
      }
    }
    if (startIdx < 0) return;

    int head = 0, tail = 0;
    visited[startIdx] = 1;
    queue[tail++] = static_cast<uint8_t>(startIdx);

    while (head < tail) {
      int cur = queue[head++];
      int cx = cur % N;
      int cy = cur / N;
      static const int dx[4] = {1, -1, 0, 0};
      static const int dy[4] = {0, 0, 1, -1};
      for (int d = 0; d < 4; ++d) {
        int nx = cx + dx[d], ny = cy + dy[d];
        if (nx <= 0 || nx >= N - 1 || ny <= 0 || ny >= N - 1) continue;
        int nIdx = ny * N + nx;
        if (visited[nIdx]) continue;
        uint8_t cell = grid[ny][nx];
        if (cell == 0 || cell == 3) {
          visited[nIdx] = 1;
          queue[tail++] = static_cast<uint8_t>(nIdx);
        }
      }
    }

    bool hasUnvisited = false;
    for (int y = 1; y < N - 1 && !hasUnvisited; ++y) {
      for (int x = 1; x < N - 1; ++x) {
        if (grid[y][x] == 0 && !visited[y * N + x]) {
          hasUnvisited = true;
          break;
        }
      }
    }
    if (!hasUnvisited) return;

    bool punched = false;
    for (int y = 1; y < N - 1 && !punched; ++y) {
      for (int x = 1; x < N - 1 && !punched; ++x) {
        if (grid[y][x] != 1 && grid[y][x] != 2) continue;
        bool nsBridge = grid[y - 1][x] == 0 && grid[y + 1][x] == 0 &&
                        visited[(y - 1) * N + x] != visited[(y + 1) * N + x];
        bool ewBridge = grid[y][x - 1] == 0 && grid[y][x + 1] == 0 &&
                        visited[y * N + (x - 1)] != visited[y * N + (x + 1)];
        if (nsBridge || ewBridge) {
          carveFramedOpening(grid, x, y, true);
          punched = true;
        }
      }
    }
    if (!punched) {
      for (int y = 2; y < N - 2 && !punched; ++y) {
        for (int x = 2; x < N - 2 && !punched; ++x) {
          if (grid[y][x] == 0 && !visited[y * N + x]) {
            int stepX = (x < N / 2) ? (x + 1) : (x - 1);
            if (grid[y][stepX] == 1 || grid[y][stepX] == 2) {
              grid[y][stepX] = 0;
              punched = true;
            }
          }
        }
      }
    }
  }
}

void CthulhuEngine::generateProceduralDoomMap(uint8_t grid[DOOM_MAP_SIZE][DOOM_MAP_SIZE]) {
  constexpr int N = DOOM_MAP_SIZE;
  for (int y = 0; y < N; ++y) {
    for (int x = 0; x < N; ++x) {
      if (x == 0 || x == N - 1 || y == 0 || y == N - 1) {
        grid[y][x] = ((x + y * 3 + randInt(4)) % 4 == 0) ? 2 : 1;
      } else {
        grid[y][x] = 0;
      }
    }
  }

  int archetype = randInt(4);
  if (archetype == 0) {
    int topWallY = 3 + randInt(2);
    int botWallY = 7 + randInt(2);
    int northDivX = 4 + randInt(4);
    int southDivX = 4 + randInt(4);
    for (int x = 1; x < N - 1; ++x) {
      grid[topWallY][x] = 1;
      grid[botWallY][x] = 1;
    }
    for (int y = 1; y < topWallY; ++y) grid[y][northDivX] = 1;
    for (int y = botWallY + 1; y < N - 1; ++y) grid[y][southDivX] = 1;

    carveFramedOpening(grid, clampi(1 + randInt(northDivX - 1), 2, northDivX - 1), topWallY, true);
    carveFramedOpening(grid, std::min(N - 3, northDivX + 1 + randInt(std::max(1, N - 2 - northDivX))), topWallY, true);
    carveFramedOpening(grid, clampi(1 + randInt(southDivX - 1), 2, southDivX - 1), botWallY, true);
    carveFramedOpening(grid, std::min(N - 3, southDivX + 1 + randInt(std::max(1, N - 2 - southDivX))), botWallY, true);
    if (topWallY >= 3) carveFramedOpening(grid, northDivX, 1 + randInt(topWallY - 1), randFloat() < 0.7f);
    if (N - 2 - botWallY >= 2) carveFramedOpening(grid, southDivX, botWallY + 1 + randInt(N - 2 - botWallY), randFloat() < 0.7f);
  } else if (archetype == 1) {
    int vx = 5 + randInt(2);
    int hy = 5 + randInt(2);
    for (int i = 1; i < N - 1; ++i) {
      grid[hy][i] = 1;
      grid[i][vx] = 1;
    }
    if (randFloat() < 0.65f) {
      grid[hy][vx] = 0;
      grid[hy - 1][vx] = 0;
      grid[hy + 1][vx] = 0;
      grid[hy][vx - 1] = 0;
      grid[hy][vx + 1] = 0;
    }
    carveFramedOpening(grid, 2 + randInt(std::max(1, vx - 3)), hy, true);
    carveFramedOpening(grid, vx + 2 + randInt(std::max(1, N - vx - 4)), hy, true);
    carveFramedOpening(grid, vx, 2 + randInt(std::max(1, hy - 3)), true);
    carveFramedOpening(grid, vx, hy + 2 + randInt(std::max(1, N - hy - 4)), true);
  } else if (archetype == 2) {
    int wx = 3 + randInt(2);
    int ex = 7 + randInt(2);
    int westSplitY = 4 + randInt(4);
    int eastSplitY = 4 + randInt(4);
    for (int y = 1; y < N - 1; ++y) {
      grid[y][wx] = 1;
      grid[y][ex] = 1;
    }
    for (int x = 1; x < wx; ++x) grid[westSplitY][x] = 1;
    for (int x = ex + 1; x < N - 1; ++x) grid[eastSplitY][x] = 1;
    carveFramedOpening(grid, wx, 1 + randInt(std::max(1, westSplitY - 1)), true);
    carveFramedOpening(grid, wx, westSplitY + 1 + randInt(std::max(1, N - 2 - westSplitY)), true);
    carveFramedOpening(grid, ex, 1 + randInt(std::max(1, eastSplitY - 1)), true);
    carveFramedOpening(grid, ex, eastSplitY + 1 + randInt(std::max(1, N - 2 - eastSplitY)), true);
    if (wx >= 3) carveFramedOpening(grid, 1 + randInt(wx - 1), westSplitY, randFloat() < 0.65f);
    if (N - 2 - ex >= 2) carveFramedOpening(grid, ex + 1 + randInt(N - 2 - ex), eastSplitY, randFloat() < 0.65f);
  } else {
    int x0 = 3 + randInt(2);
    int x1 = 7 + randInt(2);
    int y0 = 3 + randInt(2);
    int y1 = 7 + randInt(2);
    for (int x = x0; x <= x1; ++x) {
      grid[y0][x] = 1;
      grid[y1][x] = 1;
    }
    for (int y = y0; y <= y1; ++y) {
      grid[y][x0] = 1;
      grid[y][x1] = 1;
    }
    carveFramedOpening(grid, x0 + 1 + randInt(std::max(1, x1 - x0 - 1)), y0, true);
    carveFramedOpening(grid, x0 + 1 + randInt(std::max(1, x1 - x0 - 1)), y1, true);
    carveFramedOpening(grid, x0, y0 + 1 + randInt(std::max(1, y1 - y0 - 1)), true);
    carveFramedOpening(grid, x1, y0 + 1 + randInt(std::max(1, y1 - y0 - 1)), randFloat() < 0.7f);
    if (randFloat() < 0.75f) {
      int bx = (randFloat() < 0.5f) ? 2 : (N - 3);
      int by = 5 + randInt(2);
      grid[by][bx] = 1;
      grid[by][bx == 2 ? 1 : N - 2] = 3;
    }
  }

  // Random transpose / mirror
  if (randFloat() < 0.5f) {
    uint8_t tmp[N][N];
    for (int y = 0; y < N; ++y)
      for (int x = 0; x < N; ++x) tmp[y][x] = grid[x][y];
    memcpy(grid, tmp, sizeof(tmp));
  }
  if (randFloat() < 0.5f) {
    for (int y = 0; y < N; ++y) std::reverse(grid[y], grid[y] + N);
  }
  if (randFloat() < 0.5f) {
    for (int y = 0; y < N / 2; ++y) {
      for (int x = 0; x < N; ++x) std::swap(grid[y][x], grid[N - 1 - y][x]);
    }
  }

  for (int y = 1; y < N - 1; ++y) {
    for (int x = 1; x < N - 1; ++x) {
      if (grid[y][x] == 1 && randFloat() < 0.24f) grid[y][x] = 2;
    }
  }

  std::vector<std::pair<int, int>> pillarSpots;
  for (int y = 2; y < N - 2; ++y) {
    for (int x = 2; x < N - 2; ++x) {
      bool clear3x3 = true;
      for (int dy = -1; dy <= 1 && clear3x3; ++dy) {
        for (int dx = -1; dx <= 1; ++dx) {
          if (grid[y + dy][x + dx] != 0) {
            clear3x3 = false;
            break;
          }
        }
      }
      if (clear3x3) pillarSpots.emplace_back(x, y);
    }
  }
  for (int i = static_cast<int>(pillarSpots.size()) - 1; i > 0; --i) {
    int j = randInt(i + 1);
    std::swap(pillarSpots[i], pillarSpots[j]);
  }
  int targetPillars = 2 + randInt(3);
  std::vector<std::pair<int, int>> placedPillars;
  for (const auto& sp : pillarSpots) {
    if (static_cast<int>(placedPillars.size()) >= targetPillars) break;
    bool tooClose = false;
    for (const auto& op : placedPillars) {
      if (hypotf(static_cast<float>(sp.first - op.first), static_cast<float>(sp.second - op.second)) < 2.6f) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    grid[sp.second][sp.first] = 2;
    placedPillars.push_back(sp);
  }

  ensureDoomMapConnected(grid);

  for (int y = 1; y < N - 1; ++y) {
    for (int x = 1; x < N - 1; ++x) {
      if (grid[y][x] == 3 && !isValidDoorSite(grid, x, y)) grid[y][x] = 0;
    }
  }
}

void CthulhuEngine::chooseProceduralPlayerSpawn(float& outX, float& outY, float& outAngle) {
  constexpr int N = DOOM_MAP_SIZE;
  static const int dx[4] = {1, 0, -1, 0};
  static const int dy[4] = {0, 1, 0, -1};
  static const float angs[4] = {0.0f, PI_F * 0.5f, PI_F, -PI_F * 0.5f};

  struct Cand { float x, y, angle, score; };
  std::vector<Cand> cands;
  for (int y = 1; y < N - 1; ++y) {
    for (int x = 1; x < N - 1; ++x) {
      if (!isOpenFloorCell(x, y)) continue;
      int openAdj = 0, bestSight = 0;
      float bestAngle = 0.0f;
      for (int d = 0; d < 4; ++d) {
        if (isOpenFloorCell(x + dx[d], y + dy[d])) openAdj++;
        int dist = 0, tx = x + dx[d], ty = y + dy[d];
        while (tx > 0 && tx < N - 1 && ty > 0 && ty < N - 1 && isOpenFloorCell(tx, ty)) {
          dist++;
          tx += dx[d];
          ty += dy[d];
        }
        if (dist > bestSight) {
          bestSight = dist;
          bestAngle = angs[d];
        }
      }
      if (openAdj >= 2 && bestSight >= 2) {
        float score = bestSight * 3.0f + openAdj * 2.0f + randFloat() * 2.5f;
        cands.push_back({x + 0.5f, y + 0.5f, bestAngle, score});
      }
    }
  }

  if (!cands.empty()) {
    std::sort(cands.begin(), cands.end(), [](const Cand& a, const Cand& b) { return a.score > b.score; });
    int pickPool = std::min(6, static_cast<int>(cands.size()));
    const Cand& ch = cands[randInt(pickPool)];
    outX = ch.x;
    outY = ch.y;
    outAngle = ch.angle;
    return;
  }

  for (int y = 1; y < N - 1; ++y) {
    for (int x = 1; x < N - 1; ++x) {
      if (isOpenFloorCell(x, y)) {
        outX = x + 0.5f;
        outY = y + 0.5f;
        outAngle = 0.0f;
        return;
      }
    }
  }
  outX = 1.5f;
  outY = 5.5f;
  outAngle = 0.0f;
}

void CthulhuEngine::pickProceduralFloorCell(
    int quadrantPref,
    const std::vector<std::pair<float, float>>& avoid,
    float minDistAvoid,
    float minDistPlayer,
    float& outX,
    float& outY) {
  constexpr int N = DOOM_MAP_SIZE;
  const float half = N * 0.5f;

  auto matchesQuad = [&](int mx, int my) -> bool {
    if (quadrantPref < 0) return true;
    bool east = (mx + 0.5f >= half);
    bool south = (my + 0.5f >= half);
    int q = (south ? 2 : 0) + (east ? 1 : 0);
    return q == quadrantPref;
  };

  struct Tier { bool sq; float mp; float ma; };
  Tier tiers[4] = {
      {true, minDistPlayer, minDistAvoid},
      {false, minDistPlayer, minDistAvoid},
      {false, std::max(1.5f, minDistPlayer * 0.6f), std::max(0.9f, minDistAvoid * 0.6f)},
      {false, 0.8f, 0.0f},
  };

  for (const auto& t : tiers) {
    std::vector<std::pair<float, float>> pool;
    for (int my = 1; my < N - 1; ++my) {
      for (int mx = 1; mx < N - 1; ++mx) {
        if (!isOpenFloorCell(mx, my)) continue;
        if (t.sq && !matchesQuad(mx, my)) continue;
        float cx = mx + 0.5f, cy = my + 0.5f;
        if (hypotf(cx - playerX, cy - playerY) < t.mp) continue;
        bool clash = false;
        for (const auto& a : avoid) {
          if (hypotf(cx - a.first, cy - a.second) < t.ma) {
            clash = true;
            break;
          }
        }
        if (!clash) pool.emplace_back(cx, cy);
      }
    }
    if (!pool.empty()) {
      const auto& pick = pool[randInt(static_cast<int>(pool.size()))];
      outX = pick.first;
      outY = pick.second;
      return;
    }
  }
  outX = playerX;
  outY = playerY;
}

void CthulhuEngine::pickSafeDoomSpawn(
    int quadrantPref, std::vector<std::pair<float, float>>& used, float& outX, float& outY) {
  pickProceduralFloorCell(quadrantPref, used, 1.35f, 3.0f, outX, outY);
  used.emplace_back(outX, outY);
}

void CthulhuEngine::ensureDoomPickup(DoomPickupKind kind, int preferredQuad) {
  for (const auto& p : doomPickups) {
    if (p.active && p.kind == kind) return;
  }
  std::vector<std::pair<float, float>> avoid;
  for (const auto& p : doomPickups) {
    if (p.active) avoid.emplace_back(p.x, p.y);
  }
  float px = 0.0f, py = 0.0f;
  pickProceduralFloorCell(preferredQuad, avoid, 2.2f, 2.0f, px, py);
  doomPickups.push_back({kind, px, py, true});
}

void CthulhuEngine::spawnDoomWave(int wave, bool silent) {
  doomEnemies.clear();
  std::vector<std::pair<float, float>> used;
  auto spawn = [&](DoomEnemyType type, int quadPref) {
    float sx = 0.0f, sy = 0.0f;
    pickSafeDoomSpawn(quadPref, used, sx, sy);
    doomEnemies.push_back(createDoomEnemy(type, sx, sy));
  };

  int playerQuad = (playerY >= DOOM_MAP_SIZE * 0.5f ? 2 : 0) + (playerX >= DOOM_MAP_SIZE * 0.5f ? 1 : 0);
  int farQuad = playerQuad ^ 3;
  int flankA = playerQuad ^ 1;
  int flankB = playerQuad ^ 2;

  if (wave == 1) {
    spawn(DoomEnemyType::STALKER, flankA);
    spawn(DoomEnemyType::STALKER, flankB);
    spawn(DoomEnemyType::IMP, farQuad);
    spawn(DoomEnemyType::IMP, -1);
    if (!silent) showBanner("WAVE 1/4 \xC2\xB7 WHISPERS", COL::CRIMSON_HOT, 1600.0f);
  } else if (wave == 2) {
    spawn(DoomEnemyType::STALKER, flankA);
    spawn(DoomEnemyType::STALKER, farQuad);
    spawn(DoomEnemyType::IMP, flankB);
    spawn(DoomEnemyType::IMP, farQuad);
    spawn(DoomEnemyType::WRAITH, -1);
    ensureDoomPickup(DoomPickupKind::MEDKIT, flankA);
    ensureDoomPickup(DoomPickupKind::CELLS, farQuad);
    if (!silent) showBanner("WAVE 2/4 \xC2\xB7 BREACH!", COL::ORANGE, 1700.0f);
  } else if (wave == 3) {
    spawn(DoomEnemyType::STALKER, flankA);
    spawn(DoomEnemyType::STALKER, flankB);
    spawn(DoomEnemyType::IMP, farQuad);
    spawn(DoomEnemyType::IMP, -1);
    spawn(DoomEnemyType::WRAITH, farQuad);
    spawn(DoomEnemyType::WRAITH, flankB);
    ensureDoomPickup(DoomPickupKind::MEDKIT, flankB);
    ensureDoomPickup(DoomPickupKind::CELLS, flankA);
    ensureDoomPickup(DoomPickupKind::OVERCHARGE, farQuad);
    if (!silent) showBanner("WAVE 3/4 \xC2\xB7 TIDE OF MADNESS", COL::PURPLE_GLOW, 1700.0f);
  } else {
    spawn(DoomEnemyType::BOSS, farQuad);
    spawn(DoomEnemyType::STALKER, flankA);
    spawn(DoomEnemyType::STALKER, flankB);
    ensureDoomPickup(DoomPickupKind::MEDKIT, flankA);
    ensureDoomPickup(DoomPickupKind::CELLS, flankB);
    ensureDoomPickup(DoomPickupKind::OVERCHARGE, farQuad);
    if (!silent) {
      playSound(SoundId::DOOM_BOSS_ROAR);
      playSound(SoundId::VOICE_DOOM_BOSS);
      showBanner("BOSS: ABYSSAL OVERMIND!", COL::CRIMSON_HOT, 2200.0f);
    }
  }
}

void CthulhuEngine::resetDoomWorld(bool silent) {
  generateProceduralDoomMap(doomMap);
  chooseProceduralPlayerSpawn(playerX, playerY, playerAngle);
  playerWalkPhase = 0.0f;
  doomKills = 0;
  doomWave = 1;
  doomWavePauseMs = 0.0f;
  doomWeapon = DoomWeaponKind::SCATTER;
  doomPlasmaCells = 12;
  doomOverchargeMs = 0.0f;
  doomPickupFlashMs = 0.0f;
  doomPsychicGlitchMs = 0.0f;
  doomRecoilMs = 0.0f;
  doomMuzzleMs = 0.0f;
  doomMuzzleWeapon = DoomWeaponKind::SCATTER;
  doomHurtFlashMs = 0.0f;
  doomKillVoiceCooldownMs = 0.0f;
  defenseElapsedMs = 0.0f;
  defenseHp = 100;
  doomProjectiles.clear();
  doomHitIndicators.clear();
  doomPickups.clear();

  const std::pair<DoomPickupKind, int> plan[4] = {
      {DoomPickupKind::MEDKIT, 0},
      {DoomPickupKind::CELLS, 1},
      {DoomPickupKind::CELLS, 2},
      {DoomPickupKind::OVERCHARGE, 3},
  };
  std::vector<std::pair<float, float>> pickupUsed;
  for (const auto& item : plan) {
    float px = 0.0f, py = 0.0f;
    pickProceduralFloorCell(item.second, pickupUsed, 2.4f, 2.0f, px, py);
    pickupUsed.emplace_back(px, py);
    doomPickups.push_back({item.first, px, py, true});
  }

  touchStartedInDoomViewport = false;
  spawnDoomWave(1, silent);
}

void CthulhuEngine::enterDoomDefense() {
  uint32_t mixed = rngState ^ static_cast<uint32_t>(elapsedMs * 31.0) ^
                   (static_cast<uint32_t>(cultistNumber) * 0x9e3779b9u);
  rngState = mixed ? mixed : 0x5f3759dfu;
  resetDoomWorld(true);
  mode = GameMode::DOOM_TOME;
  playSound(SoundId::TOME_UNLOCK);
  showBanner("WAVE 1/4 \xC2\xB7 DEFEND MIND!", COL::CRIMSON_HOT, 1800.0f);
}

void CthulhuEngine::tryBailOutDoomDefense() {
  if (doomWave < 2) {
    showBanner("CLEAR WAVE 1 TO FLEE!", COL::ORANGE, 1200.0f);
    playSound(SoundId::TOME_LOCKED);
    return;
  }
  completeDoomDefense(DoomOutcome::FLEE_ESCAPE);
}

void CthulhuEngine::completeDoomDefense(DoomOutcome outcome) {
  activeHex = ActiveHex::NONE;
  displayInverted = false;
  defenseCooldownMs = 45000.0f;
  touchStartedInDoomViewport = false;
  mode = GameMode::HOME;
  persistRequested = true;

  if (outcome == DoomOutcome::BOSS_VICTORY) {
    sanity = std::min(100.0f, std::max(50.0f, sanity + 70.0f));
    blightLevel = std::max(0, blightLevel - 1);
    playSound(SoundId::RITUAL_SUCCESS);
    playSound(SoundId::VOICE_DOOM_SURVIVE_HIGH);
    showBanner("OVERMIND SLAIN! +70% SAN", COL::ABYSS_MINT, 2600.0f);
    return;
  }
  if (outcome == DoomOutcome::COMBAT_DEFEAT) {
    sanity = std::max(5.0f, sanity - 15.0f);
    playSound(SoundId::RITUAL_FAIL);
    playSound(SoundId::VOICE_DOOM_SURVIVE_LOW);
    showBanner("MIND SHAKEN! -15% SAN", COL::CRIMSON_HOT, 2500.0f);
    return;
  }
  int wavesCleared = std::max(1, doomWave - 1);
  int recovery = std::min(45, 16 + wavesCleared * 8 + std::min(12, doomKills));
  sanity = std::min(100.0f, std::max(25.0f, sanity + static_cast<float>(recovery)));
  playSound(SoundId::RITUAL_SUCCESS);
  playSound(wavesCleared >= 3 ? SoundId::VOICE_DOOM_SURVIVE_HIGH : SoundId::VOICE_DOOM_SURVIVE_LOW);
  char buf[36];
  snprintf(buf, sizeof(buf), "ESCAPED W%d! +%d%% SAN", wavesCleared, recovery);
  showBanner(buf, COL::ABYSS_MINT, 2400.0f);
}

bool CthulhuEngine::isMapSolid(int mx, int my) const {
  if (my < 0 || my >= DOOM_MAP_SIZE || mx < 0 || mx >= DOOM_MAP_SIZE) return true;
  uint8_t cell = doomMap[my][mx];
  return cell == 1 || cell == 2 || cell == 3;
}

void CthulhuEngine::autoOpenNearbyDoomDoors() {
  int px = static_cast<int>(floorf(playerX));
  int py = static_cast<int>(floorf(playerY));
  for (int my = py - 2; my <= py + 2; ++my) {
    if (my < 0 || my >= DOOM_MAP_SIZE) continue;
    for (int mx = px - 2; mx <= px + 2; ++mx) {
      if (mx < 0 || mx >= DOOM_MAP_SIZE) continue;
      if (doomMap[my][mx] != 3) continue;
      float dist = hypotf(mx + 0.5f - playerX, my + 0.5f - playerY);
      if (dist <= 1.05f) {
        doomMap[my][mx] = 4;
        playSound(SoundId::DOOM_DOOR);
        showBanner("SANCTUM DOOR OPENED", COL::PURPLE_GLOW, 900.0f);
      }
    }
  }
}

bool CthulhuEngine::findDoomAimAssistTarget(
    float maxDist, DoomEnemy*& outEnemy, float& outAngleDiff, float& outDist) {
  outEnemy = nullptr;
  float bestScore = 1e9f;

  for (auto& enemy : doomEnemies) {
    if (!enemy.alive) continue;
    float dx = enemy.x - playerX;
    float dy = enemy.y - playerY;
    float dist = hypotf(dx, dy);
    if (dist > maxDist || dist < 0.15f) continue;

    float angleDiff = atan2f(dy, dx) - playerAngle;
    while (angleDiff < -PI_F) angleDiff += PI_F * 2.0f;
    while (angleDiff > PI_F) angleDiff -= PI_F * 2.0f;

    float assistCone = (enemy.type == DoomEnemyType::BOSS) ? 0.34f : 0.28f;
    if (fabsf(angleDiff) < assistCone && hasLineOfSight(playerX, playerY, enemy.x, enemy.y)) {
      float score = fabsf(angleDiff) * 3.0f + dist * 0.12f;
      if (score < bestScore) {
        bestScore = score;
        outEnemy = &enemy;
        outAngleDiff = angleDiff;
        outDist = dist;
      }
    }
  }
  return outEnemy != nullptr;
}

void CthulhuEngine::handleEnemyKilled(DoomEnemy& enemy) {
  enemy.alive = false;
  doomKills += 1;

  if (enemy.type == DoomEnemyType::BOSS) {
    for (auto& other : doomEnemies) other.alive = false;
    doomProjectiles.clear();
    completeDoomDefense(DoomOutcome::BOSS_VICTORY);
    return;
  }

  if (doomKillVoiceCooldownMs <= 0.0f) {
    doomKillVoiceCooldownMs = 4500.0f;
    playSound(SoundId::VOICE_DOOM_KILL);
  }

  int roll = randInt(100);
  if (enemy.type == DoomEnemyType::WRAITH && roll < 55) {
    doomPickups.push_back({
        (defenseHp < 70 && roll < 30) ? DoomPickupKind::MEDKIT : DoomPickupKind::CELLS,
        enemy.x, enemy.y, true,
    });
  } else if (enemy.type == DoomEnemyType::IMP && doomPlasmaCells < 18 && roll < 38) {
    doomPickups.push_back({DoomPickupKind::CELLS, enemy.x, enemy.y, true});
  } else if (enemy.type == DoomEnemyType::STALKER && defenseHp < 65 && roll < 28) {
    doomPickups.push_back({DoomPickupKind::MEDKIT, enemy.x, enemy.y, true});
  }
}

void CthulhuEngine::updateDoomDefense(float dtMs) {
  float dtSec = dtMs / 1000.0f;
  defenseElapsedMs += dtMs;

  if (doomRecoilMs > 0.0f) doomRecoilMs = std::max(0.0f, doomRecoilMs - dtMs);
  if (doomMuzzleMs > 0.0f) doomMuzzleMs = std::max(0.0f, doomMuzzleMs - dtMs);
  if (doomHurtFlashMs > 0.0f) doomHurtFlashMs = std::max(0.0f, doomHurtFlashMs - dtMs);
  if (doomOverchargeMs > 0.0f) doomOverchargeMs = std::max(0.0f, doomOverchargeMs - dtMs);
  if (doomPickupFlashMs > 0.0f) doomPickupFlashMs = std::max(0.0f, doomPickupFlashMs - dtMs);
  if (doomPsychicGlitchMs > 0.0f) doomPsychicGlitchMs = std::max(0.0f, doomPsychicGlitchMs - dtMs);
  if (doomKillVoiceCooldownMs > 0.0f) doomKillVoiceCooldownMs = std::max(0.0f, doomKillVoiceCooldownMs - dtMs);

  for (int i = static_cast<int>(doomHitIndicators.size()) - 1; i >= 0; --i) {
    doomHitIndicators[i].timerMs -= dtMs;
    if (doomHitIndicators[i].timerMs <= 0.0f) {
      doomHitIndicators.erase(doomHitIndicators.begin() + i);
    }
  }

  if (logicalHeld[static_cast<int>(ButtonId::A)] && logicalHeld[static_cast<int>(ButtonId::C)]) {
    if (!exitComboLock) {
      exitComboLock = true;
      tryBailOutDoomDefense();
      return;
    }
  } else {
    exitComboLock = false;
  }

  const float rotSpeed = 2.45f;
  if (logicalHeld[static_cast<int>(ButtonId::A)]) playerAngle -= rotSpeed * dtSec;
  if (logicalHeld[static_cast<int>(ButtonId::C)]) playerAngle += rotSpeed * dtSec;

  float moveStep = 0.0f;
  if (touchActive && touchStartedInDoomViewport) {
    float dragDx = touchLastX - touchStartX;
    float dragDy = touchLastY - touchStartY;

    if (fabsf(dragDx) >= 4.0f) {
      float clampedX = clampf(dragDx / 32.0f, -1.65f, 1.65f);
      playerAngle += clampedX * 2.65f * dtSec;
    }

    if (fabsf(dragDx) < 18.0f) {
      DoomEnemy* locked = nullptr;
      float angleDiff = 0.0f, dist = 0.0f;
      if (findDoomAimAssistTarget(8.2f, locked, angleDiff, dist) && fabsf(angleDiff) > 0.015f) {
        float pull = std::min(fabsf(angleDiff), 1.05f * dtSec);
        playerAngle += signf(angleDiff) * pull;
      }
    }

    if (dragDy < -10.0f) {
      float fwdStrength = std::min(1.0f, (-dragDy - 10.0f) / 30.0f);
      moveStep = fwdStrength * 2.85f * dtSec;
    } else if (dragDy > 14.0f) {
      float backStrength = std::min(1.0f, (dragDy - 14.0f) / 30.0f);
      moveStep = -backStrength * 2.1f * dtSec;
    }
  }

  if (logicalHeld[static_cast<int>(ButtonId::L)]) {
    moveStep = 2.75f * dtSec;
  }

  if (moveStep != 0.0f) {
    float dx = cosf(playerAngle) * moveStep;
    float dy = sinf(playerAngle) * moveStep;
    const float margin = 0.24f;
    const float sidePad = 0.14f;
    float nextX = playerX + dx;
    float nextY = playerY + dy;
    if (!isMapSolid(static_cast<int>(floorf(nextX + signf(dx) * margin)), static_cast<int>(floorf(playerY - sidePad))) &&
        !isMapSolid(static_cast<int>(floorf(nextX + signf(dx) * margin)), static_cast<int>(floorf(playerY + sidePad)))) {
      playerX = nextX;
    }
    if (!isMapSolid(static_cast<int>(floorf(playerX - sidePad)), static_cast<int>(floorf(nextY + signf(dy) * margin))) &&
        !isMapSolid(static_cast<int>(floorf(playerX + sidePad)), static_cast<int>(floorf(nextY + signf(dy) * margin)))) {
      playerY = nextY;
    }
    playerWalkPhase += fabsf(moveStep) * 3.3f;
  }

  autoOpenNearbyDoomDoors();

  if ((justPressed[static_cast<int>(ButtonId::B)] || justPressed[static_cast<int>(ButtonId::R)]) &&
      doomRecoilMs <= 0.0f) {
    fireDoomWeapon();
  }

  for (auto& p : doomPickups) {
    if (!p.active) continue;
    if (hypotf(p.x - playerX, p.y - playerY) < 0.62f) {
      if (p.kind == DoomPickupKind::MEDKIT) {
        if (defenseHp >= 100) continue;
        defenseHp = std::min(100, defenseHp + 30);
        p.active = false;
        doomPickupFlashCol = COL::ABYSS_MINT;
        doomPickupFlashMs = 300.0f;
        playSound(SoundId::DOOM_PICKUP);
        showBanner("MIND MEDKIT +30 HP", COL::ABYSS_MINT, 1100.0f);
      } else if (p.kind == DoomPickupKind::CELLS) {
        if (doomPlasmaCells >= 30) continue;
        doomPlasmaCells = std::min(30, doomPlasmaCells + 8);
        p.active = false;
        doomPickupFlashCol = COL::CYAN_GLOW;
        doomPickupFlashMs = 300.0f;
        playSound(SoundId::DOOM_PICKUP);
        showBanner("ELDRITCH CELLS +8", COL::CYAN_GLOW, 1100.0f);
      } else {
        doomOverchargeMs = 8000.0f;
        p.active = false;
        doomPickupFlashCol = COL::GOLD;
        doomPickupFlashMs = 380.0f;
        playSound(SoundId::DOOM_PICKUP);
        showBanner("OVERCHARGE! 2X DMG", COL::GOLD, 1300.0f);
      }
    }
  }

  if (doomWavePauseMs > 0.0f) {
    doomWavePauseMs = std::max(0.0f, doomWavePauseMs - dtMs);
    if (doomWavePauseMs == 0.0f) spawnDoomWave(doomWave);
  }

  int aliveCount = 0;
  for (auto& enemy : doomEnemies) {
    if (!enemy.alive) continue;
    aliveCount += 1;
    if (enemy.hurtTimer > 0.0f) enemy.hurtTimer = std::max(0.0f, enemy.hurtTimer - dtMs);
    if (enemy.fireCooldown > 0.0f) enemy.fireCooldown = std::max(0.0f, enemy.fireCooldown - dtMs);
    if (enemy.chargeMs > 0.0f) enemy.chargeMs = std::max(0.0f, enemy.chargeMs - dtMs);

    float vx = playerX - enemy.x;
    float vy = playerY - enemy.y;
    float dist = hypotf(vx, vy);
    if (dist < 0.001f) dist = 0.001f;
    float dirX = vx / dist;
    float dirY = vy / dist;

    float moveRate = 0.0f;
    if (enemy.type == DoomEnemyType::STALKER) {
      moveRate = (dist > 0.78f && dist < 8.5f) ? 1.12f : 0.0f;
    } else if (enemy.type == DoomEnemyType::IMP) {
      moveRate = (dist > 1.3f && dist < 6.4f) ? 0.54f : 0.0f;
    } else if (enemy.type == DoomEnemyType::WRAITH) {
      if (dist > 4.4f && dist < 8.5f) moveRate = 0.56f;
      else if (dist < 2.1f) moveRate = -0.42f;
    } else if (enemy.type == DoomEnemyType::BOSS) {
      moveRate = (enemy.chargeMs > 0.0f) ? 1.48f : (dist > 1.25f ? 0.44f : 0.0f);
    }

    if (moveRate != 0.0f) {
      float step = moveRate * dtSec;
      float nx = enemy.x + dirX * step;
      float ny = enemy.y + dirY * step;
      if (canEnemyOccupy(nx, enemy.y)) enemy.x = nx;
      if (canEnemyOccupy(enemy.x, ny)) enemy.y = ny;
    }

    if (enemy.type == DoomEnemyType::STALKER) {
      if (dist <= 0.88f && enemy.fireCooldown <= 0.0f) {
        damageDefenseHp(12, enemy.x, enemy.y);
        enemy.fireCooldown = 1100.0f;
      }
    } else if (enemy.type == DoomEnemyType::IMP) {
      if (dist <= 0.88f && enemy.fireCooldown <= 0.0f) {
        damageDefenseHp(15, enemy.x, enemy.y);
        enemy.fireCooldown = 1400.0f;
      } else if (dist > 1.1f && dist < 6.2f && enemy.fireCooldown <= 0.0f &&
                 hasLineOfSight(enemy.x, enemy.y, playerX, playerY)) {
        const float speed = 2.3f;
        doomProjectiles.push_back({
            DoomProjectileKind::FIREBALL, enemy.x + dirX * 0.35f, enemy.y + dirY * 0.35f,
            dirX * speed, dirY * speed, 16, false, true,
        });
        enemy.fireCooldown = 2100.0f + static_cast<float>(randInt(1100));
        playSound(SoundId::DOOM_FIREBALL);
      }
    } else if (enemy.type == DoomEnemyType::WRAITH) {
      if (dist > 1.2f && dist < 7.8f && enemy.fireCooldown <= 0.0f &&
          hasLineOfSight(enemy.x, enemy.y, playerX, playerY)) {
        const float speed = 3.15f;
        doomProjectiles.push_back({
            DoomProjectileKind::PSYCHIC, enemy.x + dirX * 0.35f, enemy.y + dirY * 0.35f,
            dirX * speed, dirY * speed, 18, false, true,
        });
        enemy.fireCooldown = 2250.0f + static_cast<float>(randInt(1000));
        playSound(SoundId::DOOM_PLASMA);
      }
    } else if (enemy.type == DoomEnemyType::BOSS) {
      if (dist <= 0.98f && enemy.fireCooldown <= 0.0f) {
        damageDefenseHp(22, enemy.x, enemy.y);
        enemy.fireCooldown = 1350.0f;
        enemy.chargeMs = 0.0f;
      } else if (enemy.telegraphMs > 0.0f) {
        enemy.telegraphMs -= dtMs;
        if (enemy.telegraphMs <= 0.0f) {
          enemy.attackCycle += 1;
          bool enraged = (enemy.hp <= enemy.maxHp * 0.5f);
          if (enraged && enemy.attackCycle % 2 == 0) {
            enemy.chargeMs = 950.0f;
            const float speed = 2.75f;
            doomProjectiles.push_back({
                DoomProjectileKind::BOSS_ORB, enemy.x + dirX * 0.4f, enemy.y + dirY * 0.4f,
                dirX * speed, dirY * speed, 18, false, true,
            });
            playSound(SoundId::DOOM_BOSS_ROAR);
          } else {
            float baseAngle = atan2f(dirY, dirX);
            const float speed = 2.55f;
            static const float offsets[3] = {-0.24f, 0.0f, 0.24f};
            for (float off : offsets) {
              float a = baseAngle + off;
              doomProjectiles.push_back({
                  DoomProjectileKind::BOSS_ORB, enemy.x + cosf(a) * 0.4f, enemy.y + sinf(a) * 0.4f,
                  cosf(a) * speed, sinf(a) * speed, 16, false, true,
              });
            }
            playSound(SoundId::DOOM_FIREBALL);
          }
          enemy.fireCooldown = enraged ? 1850.0f : 2300.0f;
        }
      } else if (enemy.fireCooldown <= 0.0f && dist < 8.5f &&
                 hasLineOfSight(enemy.x, enemy.y, playerX, playerY)) {
        enemy.telegraphMs = 520.0f;
      }
    }
  }

  for (int i = static_cast<int>(doomProjectiles.size()) - 1; i >= 0; --i) {
    DoomProjectile& p = doomProjectiles[i];
    p.x += p.vx * dtSec;
    p.y += p.vy * dtSec;

    if (isMapSolid(static_cast<int>(floorf(p.x)), static_cast<int>(floorf(p.y)))) {
      doomProjectiles.erase(doomProjectiles.begin() + i);
      continue;
    }

    if (p.fromPlayer) {
      bool consumed = false;
      for (auto& enemy : doomEnemies) {
        if (!enemy.alive) continue;
        float hitRadius = (enemy.type == DoomEnemyType::BOSS) ? 0.62f : 0.46f;
        if (hypotf(p.x - enemy.x, p.y - enemy.y) < hitRadius) {
          enemy.hp -= p.damage;
          enemy.hurtTimer = 200.0f;
          playSound(SoundId::DOOM_HIT);
          if (enemy.hp <= 0) {
            handleEnemyKilled(enemy);
            if (mode != GameMode::DOOM_TOME) return;
          } else {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) doomProjectiles.erase(doomProjectiles.begin() + i);
    } else if (hypotf(p.x - playerX, p.y - playerY) < 0.38f) {
      float srcX = p.x - p.vx * 0.25f;
      float srcY = p.y - p.vy * 0.25f;
      damageDefenseHp(p.damage, srcX, srcY);
      if (p.kind == DoomProjectileKind::PSYCHIC) doomPsychicGlitchMs = 360.0f;
      doomProjectiles.erase(doomProjectiles.begin() + i);
    }
  }

  if (defenseHp <= 0) {
    completeDoomDefense(DoomOutcome::COMBAT_DEFEAT);
    return;
  }

  if (aliveCount == 0 && doomWavePauseMs <= 0.0f) {
    if (doomWave >= 4) {
      completeDoomDefense(DoomOutcome::BOSS_VICTORY);
      return;
    }
    int cleared = doomWave;
    doomWave += 1;
    doomWavePauseMs = 1800.0f;
    playSound(SoundId::DOOM_WAVE_CLEAR);
    if (cleared == 1) {
      showBanner("W1 CLEAR! FLEE UNLOCKED", COL::GOLD, 1650.0f);
    } else {
      char buf[32];
      snprintf(buf, sizeof(buf), "WAVE %d CLEARED!", cleared);
      showBanner(buf, COL::GOLD, 1650.0f);
    }
  }
}

void CthulhuEngine::damageDefenseHp(int amount, float srcX, float srcY) {
  defenseHp = std::max(0, defenseHp - amount);
  doomHurtFlashMs = 280.0f;
  playSound(SoundId::DOOM_HURT);

  float relAngle = atan2f(srcY - playerY, srcX - playerX) - playerAngle;
  while (relAngle < -PI_F) relAngle += PI_F * 2.0f;
  while (relAngle > PI_F) relAngle -= PI_F * 2.0f;
  if (doomHitIndicators.size() >= 4) doomHitIndicators.erase(doomHitIndicators.begin());
  doomHitIndicators.push_back({relAngle, 560.0f, 560.0f});
}

void CthulhuEngine::fireDoomWeapon() {
  int dmgMult = (doomOverchargeMs > 0.0f) ? 2 : 1;
  float cdMult = (doomOverchargeMs > 0.0f) ? 0.75f : 1.0f;

  if (doomWeapon == DoomWeaponKind::PLASMA) {
    if (doomPlasmaCells <= 0) {
      doomWeapon = DoomWeaponKind::SCATTER;
      playSound(SoundId::DOOM_SWAP);
      showBanner("CELLS EMPTY \xC2\xB7 SCATTERGUN", COL::ORANGE, 1000.0f);
    } else {
      doomPlasmaCells -= 1;
      doomRecoilMs = roundf(145.0f * cdMult);
      doomMuzzleMs = 80.0f;
      doomMuzzleWeapon = DoomWeaponKind::PLASMA;
      playSound(SoundId::DOOM_PLASMA);

      DoomEnemy* locked = nullptr;
      float angleDiff = 0.0f, dist = 0.0f;
      float shotAngle = findDoomAimAssistTarget(8.5f, locked, angleDiff, dist)
                            ? (playerAngle + angleDiff * 0.85f)
                            : playerAngle;
      const float speed = 7.4f;
      float cosA = cosf(shotAngle), sinA = sinf(shotAngle);
      doomProjectiles.push_back({
          DoomProjectileKind::PLAYER_PLASMA,
          playerX + cosA * 0.32f, playerY + sinA * 0.32f,
          cosA * speed, sinA * speed,
          2 * dmgMult, true, true,
      });
      if (doomPlasmaCells == 0) doomWeapon = DoomWeaponKind::SCATTER;
      return;
    }
  }

  doomRecoilMs = roundf(270.0f * cdMult);
  doomMuzzleMs = 95.0f;
  doomMuzzleWeapon = DoomWeaponKind::SCATTER;
  playSound(SoundId::DOOM_SHOOT);

  DoomEnemy* bestTarget = nullptr;
  float angleDiff = 0.0f, bestDist = 7.5f;
  if (findDoomAimAssistTarget(7.5f, bestTarget, angleDiff, bestDist) && bestTarget) {
    int baseDmg = (bestDist < 2.8f) ? 2 : 1;
    bestTarget->hp -= baseDmg * dmgMult;
    bestTarget->hurtTimer = 220.0f;
    playSound(SoundId::DOOM_HIT);

    if (bestTarget->type != DoomEnemyType::BOSS && bestDist > 0.1f) {
      float kx = bestTarget->x + ((bestTarget->x - playerX) / bestDist) * 0.22f;
      float ky = bestTarget->y + ((bestTarget->y - playerY) / bestDist) * 0.22f;
      if (canEnemyOccupy(kx, bestTarget->y)) bestTarget->x = kx;
      if (canEnemyOccupy(bestTarget->x, ky)) bestTarget->y = ky;
    }
    if (bestTarget->hp <= 0) handleEnemyKilled(*bestTarget);
  }
}

bool CthulhuEngine::hasLineOfSight(float x0, float y0, float x1, float y1) const {
  const int steps = 26;
  for (int i = 1; i < steps; ++i) {
    float t = static_cast<float>(i) / static_cast<float>(steps);
    if (isMapSolid(static_cast<int>(floorf(x0 + (x1 - x0) * t)),
                   static_cast<int>(floorf(y0 + (y1 - y0) * t)))) {
      return false;
    }
  }
  return true;
}

// ----------------------------------------------------------------------------
// WHISPERS, HEXES, JUMPSCARE & GAME OVER
// ----------------------------------------------------------------------------
void CthulhuEngine::updateWhispers(float dtMs) {
  if (sanity >= 50.0f || isSleeping()) {
    whisperScrollX = 205.0f;
    return;
  }
  float speed = (sanity < 25.0f) ? 46.0f : 32.0f;
  whisperScrollX -= speed * (dtMs / 1000.0f);
  const WhisperLine& current = WHISPER_LINES[whisperIndex];
  int len = static_cast<int>(strlen(current.text));
  if (whisperScrollX < static_cast<float>(25 - len * 6)) {
    whisperIndex = (whisperIndex + 1) % WHISPER_COUNT;
    whisperScrollX = 210.0f;
  }
  whisperVoiceCooldownMs -= dtMs;
  if (whisperVoiceCooldownMs <= 0.0f) {
    playSound(WHISPER_LINES[whisperIndex].sound);
    whisperVoiceCooldownMs = 12000.0f + static_cast<float>(randInt(6000));
  }
}

void CthulhuEngine::updateHexes(float dtMs) {
  if (sanity >= 25.0f || isSleeping()) {
    if (activeHex != ActiveHex::NONE) {
      activeHex = ActiveHex::NONE;
      displayInverted = false;
    }
    return;
  }
  if (activeHex != ActiveHex::NONE) {
    hexTimerMs -= dtMs;
    if (hexTimerMs <= 0.0f) {
      activeHex = ActiveHex::NONE;
      displayInverted = false;
      hexCooldownMs = 7000.0f + static_cast<float>(randInt(5000));
    }
  } else {
    hexCooldownMs -= dtMs;
    if (hexCooldownMs <= 0.0f) triggerRandomHex();
  }
}

void CthulhuEngine::triggerRandomHex() {
  int roll = randInt(3);
  if (roll == 0) {
    activeHex = ActiveHex::INVERT_DISPLAY;
    displayInverted = true;
    hexTimerMs = 8000.0f;
    playSound(SoundId::HEX_GLITCH);
    playSound(SoundId::VOICE_HEX_INVERT);
    showBanner("INVERT CURSE! SHAKE!", COL::CRIMSON_HOT, 1600.0f);
  } else if (roll == 1) {
    activeHex = ActiveHex::CORRUPT_TEXT;
    displayInverted = false;
    hexTimerMs = 8500.0f;
    playSound(SoundId::HEX_GLITCH);
    playSound(SoundId::VOICE_HEX_CORRUPT);
  } else {
    activeHex = ActiveHex::SWAP_AC;
    displayInverted = false;
    hexTimerMs = 8000.0f;
    hexWarningMs = 1800.0f;
    playSound(SoundId::HEX_GLITCH);
    playSound(SoundId::VOICE_HEX_SWAP);
  }
}

void CthulhuEngine::startJumpscare() {
  mode = GameMode::JUMPSCARE;
  jumpscareTimerMs = 0.0f;
  jumpscareHeartbeatsPlayed = 0;
  jumpscareShriekPlayed = false;
  displayInverted = false;
  displayFlashWhite = false;
  vibrateIntensity = 0.0f;
  idleMs = 0.0;
}

void CthulhuEngine::updateJumpscare(float dtMs) {
  jumpscareTimerMs += dtMs;
  float t = jumpscareTimerMs;
  if (t < 2400.0f) {
    displayContrast = std::max(0.14f, 1.0f - (t / 2400.0f) * 0.86f);
    int beats = (t < 850.0f) ? 1 : (t < 1700.0f ? 2 : 3);
    if (jumpscareHeartbeatsPlayed < beats) {
      jumpscareHeartbeatsPlayed = beats;
      playSound(SoundId::HEARTBEAT);
    }
    return;
  }
  if (t < 2800.0f) {
    displayContrast = 0.0f;
    return;
  }
  if (t < 4300.0f) {
    displayContrast = 1.0f;
    displayFlashWhite = (t < 2940.0f);
    vibrateIntensity = 1.0f;
    if (!jumpscareShriekPlayed) {
      jumpscareShriekPlayed = true;
      playSound(SoundId::JUMPSCARE_SHRIEK);
    }
    return;
  }
  displayContrast = 1.0f;
  displayFlashWhite = false;
  vibrateIntensity = 0.0f;
  idleMs = 0.0;
  mode = GameMode::HOME;
  playSound(SoundId::VOICE_JUMPSCARE_TAUNT);
  showBanner("IT GAZES WITHIN...", COL::CRIMSON_HOT, 1500.0f);
}

void CthulhuEngine::triggerInsanityGameOver() {
  mode = GameMode::GAME_OVER;
  hasInProgressPet = false;
  persistRequested = true;
  gameOverTimerMs = 0.0f;
  displayInverted = false;
  displayContrast = 1.0f;
  displayFlashWhite = false;
  vibrateIntensity = 0.7f;
  playSound(SoundId::GAME_OVER);
  playSound(SoundId::VOICE_GAME_OVER_INSANE);
}

void CthulhuEngine::updateGameOver(float dtMs) {
  gameOverTimerMs += dtMs;
  if (gameOverTimerMs > 600.0f) vibrateIntensity = 0.0f;
  if (gameOverTimerMs > 1200.0f &&
      (justPressed[static_cast<int>(ButtonId::B)] || justPressed[static_cast<int>(ButtonId::A)])) {
    resetAfterInsanity();
  }
}

void CthulhuEngine::resetAfterInsanity() {
  cultistNumber += 1;
  generation = 1;
  defenseCooldownMs = 0.0f;
  startFreshEgg(true);
  playSound(SoundId::MENU_SELECT);
  char buf[36];
  snprintf(buf, sizeof(buf), "CULTIST #%d \xC2\xB7 NEW EGG", cultistNumber);
  showBanner(buf, COL::ABYSS_MINT, 1900.0f);
}

void CthulhuEngine::syncTentacleReach() {
  float target = tentacleLevel / 100.0f;
  for (int i = 0; i < 8; ++i) {
    float threshold = (static_cast<float>(i) / 8.0f) * 0.65f;
    float desired = clampf((target - threshold) / 0.35f, 0.0f, 1.0f);
    if (desired > tentacles[i].reach) tentacles[i].reach = desired;
  }
}

void CthulhuEngine::spawnBurst(float x, float y, uint16_t color, int count) {
  for (int i = 0; i < count; ++i) {
    float a = randFloat() * PI_F * 2.0f;
    float spd = 25.0f + randFloat() * 65.0f;
    float maxLife = 220.0f + static_cast<float>(randInt(240));
    particles.push_back({x, y, cosf(a) * spd, sinf(a) * spd, color, maxLife, maxLife});
  }
  if (particles.size() > 90) {
    particles.erase(particles.begin(), particles.begin() + (particles.size() - 90));
  }
}

void CthulhuEngine::updateParticles(float dtMs) {
  float dtSec = dtMs / 1000.0f;
  for (int i = static_cast<int>(particles.size()) - 1; i >= 0; --i) {
    particles[i].lifeMs -= dtMs;
    if (particles[i].lifeMs <= 0.0f) {
      particles.erase(particles.begin() + i);
    } else {
      particles[i].x += particles[i].vx * dtSec;
      particles[i].y += particles[i].vy * dtSec;
    }
  }
  for (int i = static_cast<int>(slashTrail.size()) - 1; i >= 0; --i) {
    slashTrail[i].lifeMs -= dtMs;
    if (slashTrail[i].lifeMs <= 0.0f) {
      slashTrail.erase(slashTrail.begin() + i);
    }
  }
}

void CthulhuEngine::clearJustPressed() {
  for (int i = 0; i < 5; ++i) justPressed[i] = false;
}

void CthulhuEngine::showBanner(const std::string& text, uint16_t color, float durationMs) {
  bannerText = text;
  bannerColor = color;
  bannerTimerMs = durationMs;
}

void CthulhuEngine::clearBanner() {
  bannerText.clear();
  bannerTimerMs = 0.0f;
}

std::string CthulhuEngine::formatMenuLabel(const std::string& label) const {
  if (activeHex != ActiveHex::CORRUPT_TEXT) return label;
  std::string out;
  out.reserve(label.size());
  for (char ch : label) {
    switch (ch) {
      case 'A': out.push_back('@'); break;
      case 'I': out.push_back('!'); break;
      case 'E': out.push_back('3'); break;
      case 'O': out.push_back('0'); break;
      case 'S': out.push_back('$'); break;
      case 'T': out.push_back('7'); break;
      default: out.push_back(ch); break;
    }
  }
  return out;
}
