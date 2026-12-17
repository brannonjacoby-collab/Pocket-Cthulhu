import React from 'react';
import {
  Activity,
  BatteryCharging,
  BatteryLow,
  ChevronDown,
  ChevronUp,
  Droplets,
  Eye,
  FastForward,
  Heart,
  Moon,
  Power,
  RotateCcw,
  Skull,
  Smartphone,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import {
  ActiveHex,
  EngineSnapshot,
  GameMode,
  PacingMode,
} from '../game/cthulhuEngine';

interface DevDrawerProps {
  open: boolean;
  onToggle: () => void;
  snapshot: EngineSnapshot;
  onTogglePacing: () => void;
  onAdvanceStage: () => void;
  onFastForwardHours: () => void;
  onShakeDevice: () => void;
  onToggleNight: () => void;
  onInflictBlight: () => void;
  onDropWaste: () => void;
  onDrainSanity: () => void;
  onDrainBattery: () => void;
  onChargeBattery: () => void;
  onTriggerDefendMind: () => void;
  onTriggerJumpscare: () => void;
  onExitDoom: () => void;
  onResetNewEgg: () => void;
  onFreshBoot: () => void;
  onReplayIntro: () => void;
}

const HEX_LABELS: Record<ActiveHex, string> = {
  [ActiveHex.NONE]: 'None',
  [ActiveHex.INVERT_DISPLAY]: 'Inverted AMOLED',
  [ActiveHex.CORRUPT_TEXT]: 'Corrupted Text',
  [ActiveHex.SWAP_AC]: 'A / C Swapped',
};

export const DevDrawer: React.FC<DevDrawerProps> = ({
  open,
  onToggle,
  snapshot,
  onTogglePacing,
  onAdvanceStage,
  onFastForwardHours,
  onShakeDevice,
  onToggleNight,
  onInflictBlight,
  onDropWaste,
  onDrainSanity,
  onDrainBattery,
  onChargeBattery,
  onTriggerDefendMind,
  onTriggerJumpscare,
  onExitDoom,
  onResetNewEgg,
  onFreshBoot,
  onReplayIntro,
}) => {
  return (
    <section
      aria-label="Debug and Developer Panel"
      className="w-full max-w-[600px] border border-[#1d2728] rounded-xl bg-[#0e1314]"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-[#9eb2aa] hover:text-[#dce7e2] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69a68f] rounded-xl"
      >
        <span className="whitespace-nowrap">Debug Tools</span>
        <span className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#6d8079] truncate">
          <span className="text-[#9cb8ae]">
            {snapshot.isPoweredOff
              ? 'Powered Off'
              : !snapshot.hasInProgressPet
                ? 'Start Screen'
                : snapshot.formName}
          </span>
          <span aria-hidden="true">·</span>
          <span
            className={
              snapshot.isCharging
                ? 'text-[#5cd8f0]'
                : snapshot.batteryPct <= 20
                  ? 'text-[#e85d75]'
                  : ''
            }
          >
            {snapshot.batteryPct}%{snapshot.isCharging ? ' CHG' : ''}
          </span>
          <span aria-hidden="true">·</span>
          <span>San {snapshot.sanity}%</span>
          {open ? (
            <ChevronUp className="w-4 h-4 ml-1 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 ml-1 shrink-0" />
          )}
        </span>
      </button>

      {open && (
        <div className="px-4 pb-4 pt-3 border-t border-[#192223] space-y-4">
          {/* Tamagotchi Care & Hardware Simulation Controls */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onTogglePacing}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#d8d0f0] bg-[#191529] hover:bg-[#231d38] border border-[#342954] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-[#a78bfa]" />
              <span>
                {snapshot.pacingMode === PacingMode.TEST_FAST ? 'Mode: Test Fast' : 'Mode: Real-Time'}
              </span>
            </button>

            <button
              type="button"
              onClick={onAdvanceStage}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#d2ebe0] bg-[#142520] hover:bg-[#1b322b] border border-[#27453b] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#70c49f]" />
              <span>Next Stage</span>
            </button>

            <button
              type="button"
              onClick={onFastForwardHours}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#cfe0d9] bg-[#161f20] hover:bg-[#1e2a2c] border border-[#253334] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-[#7eb09c]" />
              <span>Skip +4h RTC</span>
            </button>

            <button
              type="button"
              onClick={onShakeDevice}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#e0d0f5] bg-[#1e1529] hover:bg-[#2a1d38] border border-[#3d2954] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#b77cf2]" />
              <span>Shake Device (S)</span>
            </button>

            <button
              type="button"
              onClick={onToggleNight}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#cfe0d9] bg-[#161f20] hover:bg-[#1e2a2c] border border-[#253334] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {snapshot.isNight ? (
                <Sun className="w-3.5 h-3.5 text-[#d8b46a]" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[#988ee0]" />
              )}
              <span>{snapshot.isNight ? 'Set Daytime' : 'Set Nighttime'}</span>
            </button>

            <button
              type="button"
              onClick={onInflictBlight}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#dfc8f0] bg-[#1c1524] hover:bg-[#261c30] border border-[#372745] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5 text-[#b87be6]" />
              <span>Inflict Blight</span>
            </button>

            <button
              type="button"
              onClick={onDropWaste}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#cce6d4] bg-[#14211b] hover:bg-[#1b2c24] border border-[#253c31] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Droplets className="w-3.5 h-3.5 text-[#66c289]" />
              <span>Drop Ectoplasm</span>
            </button>

            <button
              type="button"
              onClick={onDrainSanity}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#e6c7b8] bg-[#211917] hover:bg-[#2c211e] border border-[#3a2824] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-[#d47a57]" />
              <span>Drain Sanity -25%</span>
            </button>

            <button
              type="button"
              onClick={onDrainBattery}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#f0d8b4] bg-[#211b13] hover:bg-[#2c2419] border border-[#3d301e] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BatteryLow className="w-3.5 h-3.5 text-[#e6a545]" />
              <span>Drain Battery -25%</span>
            </button>

            <button
              type="button"
              onClick={onChargeBattery}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#c6f0df] bg-[#13231d] hover:bg-[#1a3027] border border-[#234538] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BatteryCharging className="w-3.5 h-3.5 text-[#34d399]" />
              <span>Charge 100%</span>
            </button>

            <button
              type="button"
              onClick={onTriggerDefendMind}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#f5c6ce] bg-[#291418] hover:bg-[#381b21] border border-[#4d222b] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#e65c73]" />
              <span>Defend Mind</span>
            </button>

            <button
              type="button"
              onClick={onTriggerJumpscare}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#f0c7c7] bg-[#261617] hover:bg-[#331d1f] border border-[#452427] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Skull className="w-3.5 h-3.5 text-[#dc6b6b]" />
              <span>Jumpscare</span>
            </button>

            {snapshot.mode === GameMode.DOOM_TOME ? (
              <button
                type="button"
                onClick={onExitDoom}
                className="col-span-2 sm:col-span-3 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#cfe0d9] bg-[#161f20] hover:bg-[#1e2a2c] border border-[#253334] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5 text-[#8ea39b]" />
                <span>Bail Out of Mind Defense</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#f5d0de] bg-[#24131c] hover:bg-[#311926] border border-[#4a2337] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Heart className="w-3.5 h-3.5 text-[#f0658a]" />
                  <span>Replay Intro</span>
                </button>
                <button
                  type="button"
                  onClick={onFreshBoot}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#d4e7f5] bg-[#131d26] hover:bg-[#1a2835] border border-[#253a4d] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Power className="w-3.5 h-3.5 text-[#5cd8f0]" />
                  <span>Fresh Boot</span>
                </button>
                <button
                  type="button"
                  onClick={onResetNewEgg}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#cfe0d9] bg-[#161f20] hover:bg-[#1e2a2c] border border-[#253334] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#8ea39b]" />
                  <span>Reset Egg</span>
                </button>
              </>
            )}
          </div>

          {/* Unboxed Pet & Hardware State Readout */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-[#788d85] pt-1">
            <span>
              Charge {snapshot.batteryPct}% ({snapshot.batteryVoltageText}
              {snapshot.isCharging ? ' · USB-C' : ''})
            </span>
            <span aria-hidden="true">·</span>
            <span>RTC {snapshot.wallClockText} ({snapshot.scheduleLabel})</span>
            <span aria-hidden="true">·</span>
            <span>Next {snapshot.nextStageRemainingText} ({snapshot.stageProgressPct}%)</span>
            <span aria-hidden="true">·</span>
            <span>Gen {snapshot.generation}</span>
            <span aria-hidden="true">·</span>
            <span>Misses {snapshot.careMisses}</span>
            <span aria-hidden="true">·</span>
            <span>Chants {snapshot.chantTraining}</span>
            {snapshot.chantLockoutSec > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#e07a7a]">
                  Chant Lock {Math.floor(snapshot.chantLockoutSec / 60)}:
                  {String(snapshot.chantLockoutSec % 60).padStart(2, '0')}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>Waste {snapshot.ectoplasmCount}</span>
            <span aria-hidden="true">·</span>
            <span>Blight {snapshot.blightLevel}</span>
            <span aria-hidden="true">·</span>
            <span>Hex: {HEX_LABELS[snapshot.activeHex]}</span>
          </div>
        </div>
      )}
    </section>
  );
};
