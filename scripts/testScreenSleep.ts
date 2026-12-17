import {
  AMOLED_CENTER,
  AudioHAL,
  ButtonId,
  CthulhuEngine,
  GameMode,
  LifeStage,
  SCREEN_IDLE_TIMEOUT_MS,
  SoundId,
} from '../src/game/cthulhuEngine';

const silentAudio: AudioHAL = {
  playSound(_soundId: SoundId): void {
    // Silent test stub
  },
};

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function assertWithinOnePercent(label: string, actual: number, expected: number): void {
  const diff = Math.abs(actual - expected);
  const tolerance = Math.max(1.0, Math.abs(expected) * 0.01);
  assert(
    diff <= tolerance,
    `${label} mismatch: actual=${actual.toFixed(4)}, expected=${expected.toFixed(4)}, diff=${diff.toFixed(4)}, tolerance=${tolerance.toFixed(4)}`,
  );
}

function advanceThroughIntroToHatchedBaby(engine: CthulhuEngine, startClockMin: number): void {
  // Boot sequence (650 ms)
  for (let i = 0; i < 7; i++) {
    engine.tick(100, startClockMin);
  }
  assert(engine.getSnapshot().mode === GameMode.INTRO_SPLASH, 'Expected INTRO_SPLASH after boot');

  // Tap through all 3 intro slides
  for (let slide = 0; slide < 3; slide++) {
    for (let i = 0; i < 4; i++) {
      engine.tick(100, startClockMin);
    }
    engine.onTouchDown(AMOLED_CENTER, AMOLED_CENTER);
    engine.onTouchUp(AMOLED_CENTER, AMOLED_CENTER);
  }
  assert(engine.getSnapshot().mode === GameMode.START_SCREEN, 'Expected START_SCREEN after intro');

  // Tap NEW EGG button
  engine.onTouchDown(AMOLED_CENTER, 165);
  engine.onTouchUp(AMOLED_CENTER, 165);
  assert(engine.getSnapshot().mode === GameMode.HOME, 'Expected HOME after starting new egg');
  assert(engine.getSnapshot().stage === LifeStage.EGG, 'Expected EGG stage');

  // Hatch the Egg (REALTIME eggMs = 5 min)
  engine.catchUp(5 * 60_000, startClockMin);
  engine.tick(100, startClockMin);
  assert(engine.getSnapshot().stage === LifeStage.BABY, 'Expected BABY stage after 5m egg');
  // Clear initial persist flag and reset idle timer with a neutral wake
  engine.consumePersistRequest();
  engine.wakeScreen();
}

function testScreenSleepBehavior(): void {
  const startClock = 10 * 60; // 10:00 AM

  // 1. Intro must never turn screen off even past SCREEN_IDLE_TIMEOUT_MS
  const introEngine = new CthulhuEngine(silentAudio, 0x11111111, startClock);
  for (let i = 0; i < 7; i++) introEngine.tick(100, startClock);
  assert(introEngine.getSnapshot().mode === GameMode.INTRO_SPLASH, 'Intro test: expected INTRO_SPLASH');
  for (let ms = 0; ms < SCREEN_IDLE_TIMEOUT_MS + 5_000; ms += 100) {
    introEngine.tick(100, startClock);
  }
  assert(!introEngine.isScreenOff(), 'Screen must never turn off during INTRO_SPLASH');

  // 2. Jumpscare and DOOM_TOME must never turn screen off (even when starting right before timeout)
  const guardEngine = new CthulhuEngine(silentAudio, 0x22222222, startClock);
  advanceThroughIntroToHatchedBaby(guardEngine, startClock);

  // Advance to 100 ms before screen sleep, then trigger JUMPSCARE and tick well past timeout
  for (let ms = 0; ms < SCREEN_IDLE_TIMEOUT_MS - 100; ms += 100) {
    guardEngine.tick(100, startClock);
  }
  guardEngine.debugTriggerJumpscare();
  assert(guardEngine.getSnapshot().mode === GameMode.JUMPSCARE, 'Expected JUMPSCARE');
  for (let ms = 0; ms < 2_000; ms += 100) {
    guardEngine.tick(100, startClock);
    assert(!guardEngine.isScreenOff(), 'Screen must never turn off during JUMPSCARE');
  }

  // Wait for JUMPSCARE to finish, reset idle timer, advance to 100 ms before sleep, then enter DOOM_TOME
  for (let ms = 0; ms < 4_000 && guardEngine.getSnapshot().mode === GameMode.JUMPSCARE; ms += 100) {
    guardEngine.tick(100, startClock);
  }
  guardEngine.wakeScreen();
  for (let ms = 0; ms < SCREEN_IDLE_TIMEOUT_MS - 100; ms += 100) {
    guardEngine.tick(100, startClock);
  }
  assert(!guardEngine.isScreenOff(), 'Guard engine should still be ON right before timeout');
  guardEngine.debugTriggerDefendMind();
  assert(guardEngine.getSnapshot().mode === GameMode.EYE_TAKEOVER, 'Expected EYE_TAKEOVER');
  for (let ms = 0; ms < 5_000; ms += 100) {
    guardEngine.tick(100, startClock);
    assert(!guardEngine.isScreenOff(), 'Screen must never turn off during EYE_TAKEOVER / DOOM_TOME');
  }
  assert(guardEngine.getSnapshot().mode === GameMode.DOOM_TOME, 'Expected DOOM_TOME after EYE_TAKEOVER');
  for (let ms = 0; ms < 5_000 && guardEngine.getSnapshot().mode === GameMode.DOOM_TOME; ms += 100) {
    guardEngine.tick(100, startClock);
    assert(!guardEngine.isScreenOff(), 'Screen must never turn off during DOOM_TOME');
  }
  // Exit back to HOME and verify idle timer was reset while in DOOM_TOME (does not sleep after 100ms)
  guardEngine.exitDoomTome();
  guardEngine.tick(100, startClock);
  assert(!guardEngine.isScreenOff(), 'Screen idle timer must stay reset after exiting DOOM_TOME');

  // 3. Normal HOME screen turns off after SCREEN_IDLE_TIMEOUT_MS and triggers save
  const sleepEngine = new CthulhuEngine(silentAudio, 0x33333333, startClock);
  advanceThroughIntroToHatchedBaby(sleepEngine, startClock);
  assert(!sleepEngine.isScreenOff(), 'Screen should start ON');

  for (let ms = 0; ms < SCREEN_IDLE_TIMEOUT_MS - 100; ms += 100) {
    sleepEngine.tick(100, startClock);
  }
  assert(!sleepEngine.isScreenOff(), 'Screen should still be ON just before timeout');

  sleepEngine.tick(100, startClock);
  assert(sleepEngine.isScreenOff(), 'Screen should turn OFF at SCREEN_IDLE_TIMEOUT_MS');
  assert(sleepEngine.consumePersistRequest(), 'Turning screen off must trigger persist request');

  // 4. Engine does not render while screen is off
  sleepEngine.framebuffer.fill(0);
  sleepEngine.tick(100, startClock);
  sleepEngine.catchUp(1_000, startClock);
  assert(
    sleepEngine.framebuffer.every((px) => px === 0),
    'Engine must not render while screen is off',
  );

  // 5. Wake touch is consumed and does NOT trigger Ledger (top arc y=20)
  sleepEngine.onTouchDown(AMOLED_CENTER, 20);
  sleepEngine.onTouchUp(AMOLED_CENTER, 20);
  assert(!sleepEngine.isScreenOff(), 'Touch must wake the screen');
  assert(
    sleepEngine.getSnapshot().mode === GameMode.HOME,
    'Wake touch must be consumed and not open LEDGER',
  );

  // Put back to sleep and verify button press wakes without triggering game action
  for (let ms = 0; ms < SCREEN_IDLE_TIMEOUT_MS; ms += 100) {
    sleepEngine.tick(100, startClock);
  }
  assert(sleepEngine.isScreenOff(), 'Screen should sleep again after idle timeout');
  sleepEngine.setButtonState(ButtonId.B, true);
  sleepEngine.setButtonState(ButtonId.B, false);
  sleepEngine.tick(100, startClock);
  assert(!sleepEngine.isScreenOff(), 'Button press must wake the screen');
  assert(
    sleepEngine.getSnapshot().mode === GameMode.HOME,
    'Wake button press must be consumed and not open care menu',
  );

  // Put back to sleep and verify shake wakes without triggering shake action
  for (let ms = 0; ms < SCREEN_IDLE_TIMEOUT_MS; ms += 100) {
    sleepEngine.tick(100, startClock);
  }
  assert(sleepEngine.isScreenOff(), 'Screen should sleep before shake wake test');
  sleepEngine.triggerImuShake();
  assert(!sleepEngine.isScreenOff(), 'IMU shake must wake the screen');
  assert(sleepEngine.getSnapshot().mode === GameMode.HOME, 'Wake shake keeps mode HOME');

  // 6. needsAttention() flags low hunger / waste / blight / sanity < 30 without auto-waking
  for (let ms = 0; ms < SCREEN_IDLE_TIMEOUT_MS; ms += 100) {
    sleepEngine.tick(100, startClock);
  }
  assert(sleepEngine.isScreenOff(), 'Screen should be OFF for needsAttention test');
  assert(!sleepEngine.needsAttention(), 'Fresh baby should not need attention yet');
  sleepEngine.debugDropWaste();
  assert(sleepEngine.needsAttention(), 'needsAttention() must be true when waste is present');
  assert(sleepEngine.isScreenOff(), 'needsAttention() must never wake the screen automatically');
}

function testTwelveHoursParity(): void {
  const SEED = 0x5f3759df;
  const START_CLOCK_MIN = 10 * 60; // 10:00 AM -> 22:00 PM (crosses 21:00 bedtime too)
  const TWELVE_HOURS_MS = 12 * 3600_000;

  // Run A: 12 simulated hours with normal 100 ms ticks (screen stays ON)
  const engineNormal = new CthulhuEngine(silentAudio, SEED, START_CLOCK_MIN);
  advanceThroughIntroToHatchedBaby(engineNormal, START_CLOCK_MIN);
  engineNormal.setAlwaysOn(true);

  const totalTicks = TWELVE_HOURS_MS / 100;
  for (let step = 1; step <= totalTicks; step++) {
    const elapsedMs = step * 100;
    const clockMin = (START_CLOCK_MIN + Math.floor(elapsedMs / 60_000)) % 1440;
    engineNormal.tick(100, clockMin);
  }
  assert(!engineNormal.isScreenOff(), 'Run A (ALWAYS_ON) should keep screen ON');

  // Run B: 12 simulated hours with screen turning off after idle timeout, then catchUp every 1s
  const engineSleep = new CthulhuEngine(silentAudio, SEED, START_CLOCK_MIN);
  advanceThroughIntroToHatchedBaby(engineSleep, START_CLOCK_MIN);

  // Advance until screen sleeps naturally (SCREEN_IDLE_TIMEOUT_MS = 30s)
  const sleepTicks = SCREEN_IDLE_TIMEOUT_MS / 100;
  for (let step = 1; step <= sleepTicks; step++) {
    const elapsedMs = step * 100;
    const clockMin = (START_CLOCK_MIN + Math.floor(elapsedMs / 60_000)) % 1440;
    engineSleep.tick(100, clockMin);
  }
  assert(engineSleep.isScreenOff(), 'Run B screen must turn OFF after SCREEN_IDLE_TIMEOUT_MS');
  assert(engineSleep.consumePersistRequest(), 'Run B screen-off must trigger persist');

  // Verify no drawing occurs while screen is off during 12h catch-up
  engineSleep.framebuffer.fill(0);

  const startSec = SCREEN_IDLE_TIMEOUT_MS / 1000;
  const totalSec = TWELVE_HOURS_MS / 1000;
  for (let sec = startSec + 1; sec <= totalSec; sec++) {
    const clockMin = (START_CLOCK_MIN + Math.floor((sec * 1000) / 60_000)) % 1440;
    engineSleep.catchUp(1_000, clockMin);
  }

  assert(engineSleep.isScreenOff(), 'Run B must stay screen-off for all 12 hours (no auto-wake)');
  assert(
    engineSleep.framebuffer.every((px) => px === 0),
    'Run B must not render while screen is off',
  );
  assert(engineSleep.needsAttention(), 'Run B should need attention after 12 unattended hours');

  const saveA = engineNormal.exportSaveState(0);
  const saveB = engineSleep.exportSaveState(0);

  console.log('12-Hour Simulation Parity Results:');
  console.log(
    `  Normal 100ms ticks -> hunger=${saveA.hunger.toFixed(3)}, sanity=${saveA.sanity.toFixed(3)}, waste=${saveA.ectoplasmCount}, careMisses=${saveA.careMisses}, blight=${saveA.blightLevel}`,
  );
  console.log(
    `  Screen-off catchUp -> hunger=${saveB.hunger.toFixed(3)}, sanity=${saveB.sanity.toFixed(3)}, waste=${saveB.ectoplasmCount}, careMisses=${saveB.careMisses}, blight=${saveB.blightLevel}`,
  );

  assertWithinOnePercent('hunger', saveB.hunger, saveA.hunger);
  assertWithinOnePercent('sanity', saveB.sanity, saveA.sanity);
  assertWithinOnePercent('waste', saveB.ectoplasmCount, saveA.ectoplasmCount);
  assertWithinOnePercent('careMisses', saveB.careMisses, saveA.careMisses);
}

testScreenSleepBehavior();
testTwelveHoursParity();
console.log('ALL SCREEN SLEEP & 12-HOUR PARITY TESTS PASSED');
