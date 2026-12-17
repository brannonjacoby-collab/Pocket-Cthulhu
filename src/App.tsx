import { useCallback, useEffect, useRef, useState } from 'react';
import { Contrast, Monitor, Rotate3d, Volume2, VolumeX } from 'lucide-react';
import { WebAudioDriver } from './audio/webAudioDriver';
import { DevDrawer } from './components/DevDrawer';
import { TamagotchiShell, TamagotchiShellHandle } from './components/TamagotchiShell';
import {
  ButtonId,
  CthulhuEngine,
  EngineSnapshot,
  PacingMode,
  PetSaveData,
} from './game/cthulhuEngine';

const DEV_TOOLS = false;
const SAVE_STORAGE_KEY = 'pocket_cthulhu_save_v2';

const KEY_TO_BUTTON: Record<string, ButtonId> = {
  ArrowLeft: ButtonId.A,
  ArrowDown: ButtonId.B,
  Enter: ButtonId.B,
  ArrowRight: ButtonId.C,
  KeyW: ButtonId.L,
  Space: ButtonId.R,
};

function loadSavedPet(): PetSaveData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PetSaveData;
    if (parsed && parsed.version === 2) {
      return parsed;
    }
  } catch {
    // Ignore corrupted storage entries
  }
  return null;
}

function persistPet(engine: CthulhuEngine | null): void {
  if (!engine || typeof window === 'undefined') return;
  try {
    const payload = engine.exportSaveState(Date.now());
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function getLocalWallClockMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export default function App() {
  const audioRef = useRef<WebAudioDriver | null>(null);
  const engineRef = useRef<CthulhuEngine | null>(null);

  if (!audioRef.current) {
    audioRef.current = new WebAudioDriver();
  }
  if (!engineRef.current) {
    const wallClockMin = getLocalWallClockMinutes();
    const engine = new CthulhuEngine(audioRef.current, Date.now() & 0xffffffff, wallClockMin);
    const saved = loadSavedPet();
    if (saved) {
      const migratedSave =
        !DEV_TOOLS && saved.pacingMode !== PacingMode.REALTIME
          ? { ...saved, pacingMode: PacingMode.REALTIME }
          : saved;
      engine.importSaveState(migratedSave, Date.now(), wallClockMin);
      if (migratedSave !== saved) {
        persistPet(engine);
      }
    }
    engineRef.current = engine;
  }

  const shellRef = useRef<TamagotchiShellHandle | null>(null);
  const [snapshot, setSnapshot] = useState<EngineSnapshot>(() =>
    engineRef.current!.getSnapshot(),
  );

  const [isFlipped, setIsFlipped] = useState(false);
  const [phosphorGlow, setPhosphorGlow] = useState(true);
  const [manualInvert, setManualInvert] = useState(false);
  const [muted, setMuted] = useState(false);
  const [devOpen, setDevOpen] = useState(false);

  const handleSilentKeyInput = useCallback((btn: ButtonId, down: boolean) => {
    const audio = audioRef.current;
    const engine = engineRef.current;
    if (!engine) return;
    if (down && audio) {
      audio.unlock();
    }
    engine.setButtonState(btn, down);
  }, []);

  const handleShakeDevice = useCallback(() => {
    audioRef.current?.unlock();
    engineRef.current?.triggerImuShake();
    persistPet(engineRef.current);
  }, []);

  const handleTouchDown = useCallback((x: number, y: number) => {
    audioRef.current?.unlock();
    engineRef.current?.onTouchDown(x, y);
  }, []);

  const handleTouchMove = useCallback((x: number, y: number) => {
    engineRef.current?.onTouchMove(x, y);
  }, []);

  const handleTouchUp = useCallback((x: number, y: number) => {
    engineRef.current?.onTouchUp(x, y);
  }, []);

  const handlePowerPress = useCallback(() => {
    audioRef.current?.unlock();
    const engine = engineRef.current;
    if (!engine) return;
    engine.pressPowerButton();
    persistPet(engine);
    setSnapshot(engine.getSnapshot());
  }, []);

  const handleToggleCharging = useCallback(() => {
    audioRef.current?.unlock();
    const engine = engineRef.current;
    if (!engine) return;
    engine.toggleCharging();
    persistPet(engine);
    setSnapshot(engine.getSnapshot());
  }, []);

  // Main animation loop driving the ESP32-S3 portable RGB565 engine
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastSnapshotTime = lastTime;
    let wasScreenOff = engineRef.current?.isScreenOff() ?? false;
    let screenOffSince = lastTime;

    const loop = (now: number) => {
      const dt = now - lastTime;
      lastTime = now;
      const engine = engineRef.current;
      if (engine) {
        const screenOffNow = engine.isScreenOff();

        if (screenOffNow) {
          if (!wasScreenOff) {
            wasScreenOff = true;
            screenOffSince = now;
            shellRef.current?.drawFrame(
              engine.framebuffer,
              0,
              engine.displayInverted,
              false,
            );
            if (engine.consumePersistRequest()) {
              persistPet(engine);
            }
            lastSnapshotTime = now;
            setSnapshot(engine.getSnapshot());
          }
        } else {
          const wallClock = getLocalWallClockMinutes();
          if (wasScreenOff) {
            wasScreenOff = false;
            const offElapsedMs = Math.max(0, now - screenOffSince);
            engine.catchUp(offElapsedMs, wallClock);
            engine.tick(0, wallClock);
          } else {
            engine.tick(dt, wallClock);
          }

          if (engine.isScreenOff()) {
            wasScreenOff = true;
            screenOffSince = now;
            shellRef.current?.drawFrame(
              engine.framebuffer,
              0,
              engine.displayInverted,
              false,
            );
          } else {
            shellRef.current?.drawFrame(
              engine.framebuffer,
              engine.displayContrast,
              engine.displayInverted,
              engine.displayFlashWhite,
            );
          }

          const persistRequested = engine.consumePersistRequest();
          if (persistRequested) {
            persistPet(engine);
          }
          if (persistRequested || now - lastSnapshotTime >= 200) {
            lastSnapshotTime = now;
            setSnapshot(engine.getSnapshot());
          }
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Local RTC persistence (mirrors ESP32 NVS flash save/restore)
  useEffect(() => {
    const persistIfAwake = () => {
      const engine = engineRef.current;
      if (engine && !engine.isScreenOff()) {
        persistPet(engine);
      }
    };

    const saveTimer = window.setInterval(persistIfAwake, 4500);

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        persistIfAwake();
      }
    };
    const handleBeforeUnload = () => {
      persistIfAwake();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.clearInterval(saveTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      persistIfAwake();
    };
  }, []);

  // Silent desktop keyboard bindings kept active behind the scenes for testing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.code === 'Escape') {
        engineRef.current?.exitDoomTome();
        return;
      }

      if (e.code === 'KeyS') {
        e.preventDefault();
        if (!e.repeat) {
          handleShakeDevice();
        }
        return;
      }

      if (e.code === 'KeyQ' || e.code === 'KeyE' || e.code === 'Tab') {
        e.preventDefault();
        if (!e.repeat) {
          audioRef.current?.unlock();
          engineRef.current?.swapDoomWeapon();
        }
        return;
      }

      const btn = KEY_TO_BUTTON[e.code];
      if (btn === undefined) return;

      e.preventDefault();
      if (!e.repeat) {
        handleSilentKeyInput(btn, true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const btn = KEY_TO_BUTTON[e.code];
      if (btn === undefined) return;
      e.preventDefault();
      handleSilentKeyInput(btn, false);
    };

    const onBlur = () => {
      const engine = engineRef.current;
      if (!engine) return;
      ([ButtonId.A, ButtonId.B, ButtonId.C, ButtonId.L, ButtonId.R] as const).forEach((b) => {
        engine.setButtonState(b, false);
      });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleSilentKeyInput, handleShakeDevice]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioRef.current?.setMuted(next);
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-between px-4 py-5 sm:py-7 text-[#ddd9e8]"
      style={{
        background:
          'radial-gradient(ellipse at 50% 34%, #181326 0%, #0b0911 54%, #050508 100%)',
      }}
    >
      {/* Minimal Header & Display Hardware Toggles */}
      <header className="w-full max-w-[880px] flex flex-wrap items-center justify-between gap-3 pb-2">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-lg sm:text-xl font-bold tracking-wider text-[#ebe6f5] whitespace-nowrap">
            Pocket Cthulhu
          </h1>
          <span className="hidden sm:inline text-xs text-[#8f85a6] whitespace-nowrap">
            466×466 Round AMOLED · All-Touch Puck
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsFlipped((f) => !f)}
            aria-pressed={isFlipped}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isFlipped
                ? 'bg-[#2c1552] border-[#7843d6] text-[#e8d9ff]'
                : 'bg-[#171124] border-[#3d2569] text-[#ccb8f0] hover:border-[#6c3cc4] hover:text-[#f0e6ff]'
            }`}
          >
            <Rotate3d className="w-3.5 h-3.5" />
            <span>{isFlipped ? 'Flip to Screen' : 'Flip to Back'}</span>
          </button>

          <button
            type="button"
            onClick={() => setPhosphorGlow((g) => !g)}
            aria-pressed={phosphorGlow}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              phosphorGlow
                ? 'bg-[#172622] border-[#2e4d42] text-[#c7e6d9]'
                : 'bg-[#12101a] border-[#262234] text-[#8d869e] hover:text-[#dad5e8]'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>AMOLED Glow</span>
          </button>

          <button
            type="button"
            onClick={() => setManualInvert((i) => !i)}
            aria-pressed={manualInvert}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              manualInvert
                ? 'bg-[#221a30] border-[#4b386e] text-[#e6dcf5]'
                : 'bg-[#12101a] border-[#262234] text-[#8d869e] hover:text-[#dad5e8]'
            }`}
          >
            <Contrast className="w-3.5 h-3.5" />
            <span>Invert</span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-pressed={muted}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border bg-[#12101a] border-[#262234] text-[#a39bb8] hover:text-[#e6e0f2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#d17a7a]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#7cb89e]" />
            )}
            <span>{muted ? 'Muted' : 'Audio'}</span>
          </button>
        </div>
      </header>

      {/* Primary Focal Anchor: 3D-Printed Purple Circular Puck (Buttonless All-Touch) */}
      <main className="flex-1 w-full flex flex-col items-center justify-center py-3 sm:py-5 gap-5">
        <TamagotchiShell
          ref={shellRef}
          framebuffer={engineRef.current.framebuffer}
          snapshot={snapshot}
          isFlipped={isFlipped}
          phosphorGlow={phosphorGlow}
          manualInvert={manualInvert}
          onTouchDown={handleTouchDown}
          onTouchMove={handleTouchMove}
          onTouchUp={handleTouchUp}
          onPowerPress={handlePowerPress}
          onToggleCharging={handleToggleCharging}
        />

        {/* Quiet Unboxed Touch & Case Reference */}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-mono text-[#8b82a3] text-center">
          <span>Top Port (USB-C)</span>
          <span aria-hidden="true">·</span>
          <span>Side Switch (Power)</span>
          <span aria-hidden="true">·</span>
          <span>Top Arc (Ledger)</span>
          <span aria-hidden="true">·</span>
          <span>S (IMU Shake)</span>
        </div>

        {/* Collapsible Debug Panel (gated behind DEV_TOOLS flag) */}
        {DEV_TOOLS && (
          <DevDrawer
            open={devOpen}
            onToggle={() => setDevOpen((o) => !o)}
            snapshot={snapshot}
            onTogglePacing={() => {
              audioRef.current?.unlock();
              const engine = engineRef.current;
              if (!engine) return;
              const nextMode =
                snapshot.pacingMode === PacingMode.TEST_FAST
                  ? PacingMode.REALTIME
                  : PacingMode.TEST_FAST;
              engine.setPacingMode(nextMode, getLocalWallClockMinutes());
              persistPet(engine);
              setSnapshot(engine.getSnapshot());
            }}
            onAdvanceStage={() => {
              audioRef.current?.unlock();
              engineRef.current?.debugAdvanceStage();
              persistPet(engineRef.current);
            }}
            onFastForwardHours={() => {
              audioRef.current?.unlock();
              engineRef.current?.debugFastForwardHours(4);
              persistPet(engineRef.current);
            }}
            onShakeDevice={handleShakeDevice}
            onToggleNight={() => {
              audioRef.current?.unlock();
              engineRef.current?.debugToggleNight();
              persistPet(engineRef.current);
            }}
            onInflictBlight={() => {
              audioRef.current?.unlock();
              engineRef.current?.debugInflictBlight();
            }}
            onDropWaste={() => {
              audioRef.current?.unlock();
              engineRef.current?.debugDropWaste();
            }}
            onDrainSanity={() => {
              audioRef.current?.unlock();
              engineRef.current?.debugDrainSanity(25);
            }}
            onDrainBattery={() => {
              audioRef.current?.unlock();
              engineRef.current?.debugDrainBattery(25);
              persistPet(engineRef.current);
            }}
            onChargeBattery={() => {
              audioRef.current?.unlock();
              engineRef.current?.debugChargeFull();
              persistPet(engineRef.current);
            }}
            onTriggerDefendMind={() => {
              audioRef.current?.unlock();
              engineRef.current?.debugTriggerDefendMind();
            }}
            onTriggerJumpscare={() => {
              audioRef.current?.unlock();
              engineRef.current?.debugTriggerJumpscare();
            }}
            onExitDoom={() => {
              audioRef.current?.unlock();
              engineRef.current?.exitDoomTome();
            }}
            onResetNewEgg={() => {
              audioRef.current?.unlock();
              engineRef.current?.debugResetNewEgg();
              persistPet(engineRef.current);
            }}
            onFreshBoot={() => {
              audioRef.current?.unlock();
              engineRef.current?.debugFreshBoot();
              persistPet(engineRef.current);
            }}
            onReplayIntro={() => {
              audioRef.current?.unlock();
              engineRef.current?.replayIntroSplash();
            }}
          />
        )}
      </main>
    </div>
  );
}
