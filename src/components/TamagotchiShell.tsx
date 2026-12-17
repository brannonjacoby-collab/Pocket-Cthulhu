import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { Power, Zap } from 'lucide-react';
import cthulhuBackPreview from '../assets/cthulhu_back_preview.png';
import {
  AMOLED_HEIGHT,
  AMOLED_WIDTH,
  EngineSnapshot,
  GameMode,
  LifeStage,
} from '../game/cthulhuEngine';

export interface TamagotchiShellHandle {
  drawFrame: (
    framebuffer: Uint16Array,
    displayContrast: number,
    displayInverted: boolean,
    displayFlashWhite: boolean,
  ) => void;
}

interface TamagotchiShellProps {
  framebuffer: Uint16Array;
  snapshot: EngineSnapshot;
  isFlipped: boolean;
  phosphorGlow: boolean;
  manualInvert: boolean;
  onTouchDown: (x: number, y: number) => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchUp: (x: number, y: number) => void;
  onPowerPress: () => void;
  onToggleCharging: () => void;
}

export const TamagotchiShell = forwardRef<TamagotchiShellHandle, TamagotchiShellProps>(({
  framebuffer,
  snapshot,
  isFlipped,
  phosphorGlow,
  manualInvert,
  onTouchDown,
  onTouchMove,
  onTouchUp,
  onPowerPress,
  onToggleCharging,
}, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const manualInvertRef = useRef(manualInvert);
  manualInvertRef.current = manualInvert;

  const lastDrawStateRef = useRef({
    framebuffer,
    displayContrast: snapshot.displayContrast,
    displayInverted: snapshot.displayInverted,
    displayFlashWhite: snapshot.displayFlashWhite,
  });

  const isEyeAlert =
    snapshot.mode === GameMode.EYE_TAKEOVER || snapshot.mode === GameMode.DOOM_TOME;
  const isStaring =
    isEyeAlert ||
    (snapshot.sanity < 50 && snapshot.stage !== LifeStage.EGG && !snapshot.isSleeping);

  // Blit the 233x233 16-bit RGB565 framebuffer directly to ImageData (2x upscaled to 466x466)
  const drawFrame = useCallback(
    (
      fb: Uint16Array,
      displayContrast: number,
      displayInverted: boolean,
      displayFlashWhite: boolean,
    ) => {
      lastDrawStateRef.current = {
        framebuffer: fb,
        displayContrast,
        displayInverted,
        displayFlashWhite,
      };

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      if (!imageDataRef.current) {
        imageDataRef.current = ctx.createImageData(AMOLED_WIDTH, AMOLED_HEIGHT);
      }

      const img = imageDataRef.current;
      const data = img.data;
      const contrast = Math.max(0, Math.min(1, displayContrast));

      if (displayFlashWhite) {
        for (let i = 0; i < data.length; i += 4) {
          data[i] = 255;
          data[i + 1] = 255;
          data[i + 2] = 255;
          data[i + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        return;
      }

      const effectiveInvert = displayInverted !== manualInvertRef.current;
      const total = AMOLED_WIDTH * AMOLED_HEIGHT;
      for (let i = 0; i < total; i++) {
        const c = fb[i];
        let r = ((c >> 11) & 0x1f) * 8.2258;
        let g = ((c >> 5) & 0x3f) * 4.0476;
        let b = (c & 0x1f) * 8.2258;

        if (effectiveInvert) {
          r = 255 - r;
          g = 255 - g;
          b = 255 - b;
        }

        const p = i * 4;
        data[p] = (r * contrast) | 0;
        data[p + 1] = (g * contrast) | 0;
        data[p + 2] = (b * contrast) | 0;
        data[p + 3] = 255;
      }

      ctx.putImageData(img, 0, 0);
    },
    [],
  );

  useImperativeHandle(ref, () => ({ drawFrame }), [drawFrame]);

  // Initial paint on mount and immediate redraw when user toggles manualInvert
  useEffect(() => {
    const s = lastDrawStateRef.current;
    drawFrame(s.framebuffer, s.displayContrast, s.displayInverted, s.displayFlashWhite);
  }, [drawFrame, manualInvert]);

  // Convert DOM pointer event to 233x233 virtual AMOLED coordinates (CST816S touch HAL)
  const getTouchCoords = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(
      0,
      Math.min(AMOLED_WIDTH - 1, Math.floor(((e.clientX - rect.left) / rect.width) * AMOLED_WIDTH)),
    );
    const y = Math.max(
      0,
      Math.min(AMOLED_HEIGHT - 1, Math.floor(((e.clientY - rect.top) / rect.height) * AMOLED_HEIGHT)),
    );
    return [x, y];
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isFlipped) return;
    e.preventDefault();
    activePointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = getTouchCoords(e);
    onTouchDown(x, y);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isFlipped || activePointerRef.current !== e.pointerId) return;
    e.preventDefault();
    const [x, y] = getTouchCoords(e);
    onTouchMove(x, y);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.preventDefault();
    activePointerRef.current = null;
    const [x, y] = getTouchCoords(e);
    onTouchUp(x, y);
  };

  return (
    <div
      className={`relative flex flex-col items-center select-none ${
        snapshot.vibrateIntensity > 0 ? 'animate-coin-motor' : ''
      }`}
    >
      {/* 3D Perspective Container for Circular 3D-Printed Purple Puck */}
      <div className="puck-perspective w-[346px] h-[346px] sm:w-[566px] sm:h-[566px]">
        <div
          className={`puck-flipper relative w-full h-full ${
            isFlipped ? 'puck-flipper-back' : ''
          }`}
        >
          {/* ============================================================== */}
          {/* FRONT FACE: 3D-Printed Domed Purple Puck + Flush 466x466 AMOLED */}
          {/* ============================================================== */}
          <div
            aria-hidden={isFlipped}
            className="puck-face absolute inset-0 rounded-full flex items-center justify-center shadow-[0_34px_84px_rgba(0,0,0,0.88),0_10px_28px_rgba(58,18,122,0.45),inset_0_4px_10px_rgba(220,185,255,0.42),inset_0_-18px_36px_rgba(24,5,54,0.88)]"
            style={{
              background:
                'radial-gradient(circle at 31% 24%, #b277ff 0%, #8338ec 24%, #6421c4 56%, #411288 82%, #240852 100%)',
            }}
          >
            {/* Concentric FDM 3D-Printed Filament Wall Loops */}
            <div
              className="pointer-events-none absolute inset-0 rounded-full fdm-layer-rings opacity-80"
              aria-hidden="true"
            />

            {/* Domed Outer Chamfer Specular Rim Highlight */}
            <div
              className="pointer-events-none absolute inset-[2px] rounded-full border border-[#d6b3ff]/35"
              style={{
                background:
                  'linear-gradient(142deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 34%, rgba(18,4,38,0.18) 70%, rgba(10,2,24,0.46) 100%)',
              }}
              aria-hidden="true"
            />

            {/* Interactive Top USB-C Charging Port, Plugged Cable & Recessed Charge LED */}
            <div className="absolute -top-[18px] sm:-top-[22px] left-1/2 -translate-x-1/2 z-30 flex flex-col items-center">
              <button
                type="button"
                onClick={onToggleCharging}
                disabled={isFlipped}
                aria-pressed={snapshot.isCharging}
                aria-label={
                  snapshot.isCharging
                    ? `Unplug USB-C charger (${snapshot.batteryPct}%)`
                    : `Plug in USB-C charger (${snapshot.batteryPct}%)`
                }
                title={
                  snapshot.isCharging
                    ? `USB-C Connected · ${snapshot.batteryPct}% (Click to unplug)`
                    : `USB-C Port · ${snapshot.batteryPct}% (Click to charge)`
                }
                className="group relative flex flex-col items-center justify-end w-[84px] h-[44px] sm:w-[100px] sm:h-[52px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4ad8f0] rounded-lg"
              >
                {/* Plugged-In Dark USB-C Cable Cord + Boot Hood */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none flex flex-col items-center transition-all duration-150 ${
                    snapshot.isCharging
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-0 -translate-y-2'
                  }`}
                >
                  <span className="w-1.5 sm:w-2 h-3.5 sm:h-4 rounded-t-sm bg-gradient-to-b from-[#17151f] via-[#2b2738] to-[#1d1a26] border-x border-[#49425e]/50" />
                  <span className="w-5 sm:w-6 h-3.5 sm:h-4 rounded-t-[4px] rounded-b-[2px] bg-gradient-to-b from-[#332e42] to-[#181521] border border-[#655b80]/55 shadow-[0_3px_8px_rgba(0,0,0,0.8)] flex items-center justify-center">
                    <Zap className="w-2.5 h-2.5 text-[#4ad8f0]" />
                  </span>
                </span>

                {/* Recessed Top USB-C Port Slot + Recessed Hardware Charge LED */}
                <span className="relative mt-[2px] sm:mt-[3px] flex items-center gap-1.5">
                  <span
                    className={`block w-10 sm:w-14 h-2.5 sm:h-3.5 rounded-full bg-[#15042e] border transition-colors shadow-[inset_0_2px_5px_rgba(0,0,0,0.94)] ${
                      snapshot.isCharging
                        ? 'border-[#4ad8f0]/80 shadow-[inset_0_2px_5px_rgba(0,0,0,0.95),0_0_8px_rgba(74,216,240,0.35)]'
                        : 'border-[#9558eb]/40 group-hover:border-[#c9a3ff]/80'
                    }`}
                  />
                  {/* Recessed Pinhead Charge Indicator LED */}
                  <span
                    aria-hidden="true"
                    className={`block w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full border border-black/70 transition-all duration-150 ${
                      snapshot.isCharging
                        ? snapshot.batteryPct >= 100
                          ? 'bg-[#34d399] shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                          : 'bg-[#f59e0b] shadow-[0_0_8px_rgba(245,158,11,0.9)]'
                        : snapshot.batteryPct <= 20 && !snapshot.isPoweredOff
                          ? 'bg-[#e83858] shadow-[0_0_6px_rgba(232,56,88,0.8)]'
                          : 'bg-[#1a0a33]'
                    }`}
                  />
                </span>
              </button>
            </div>

            {/* Tactile Right-Bezel Hardware Power Switch */}
            <button
              type="button"
              onClick={onPowerPress}
              disabled={isFlipped}
              aria-pressed={!snapshot.isPoweredOff}
              aria-label={
                snapshot.isPoweredOff
                  ? 'Power on Pocket Cthulhu'
                  : 'Power off Pocket Cthulhu and save status'
              }
              title={
                snapshot.isPoweredOff
                  ? 'Power On'
                  : 'Power Off (Saves Pet in Stasis)'
              }
              className="group absolute -right-[14px] sm:-right-[18px] top-[34%] -translate-y-1/2 z-30 flex items-center justify-start w-[44px] h-[64px] sm:w-[48px] sm:h-[76px] pl-[18px] sm:pl-[20px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4ed8a0] rounded-r-xl"
            >
              <span
                className={`relative flex items-center justify-center w-[16px] sm:w-[20px] h-[46px] sm:h-[58px] rounded-r-lg rounded-l-[3px] border transition-all duration-150 group-active:-translate-x-[2px] shadow-[3px_4px_12px_rgba(0,0,0,0.75),inset_1px_1px_2px_rgba(230,200,255,0.3)] ${
                  snapshot.isPoweredOff
                    ? 'bg-gradient-to-b from-[#3b1575] via-[#270b52] to-[#1a0638] border-[#6b39b8]/55 group-hover:border-[#9e66f0]'
                    : 'bg-gradient-to-b from-[#6a2bc7] via-[#4a1894] to-[#2e0c63] border-[#4ed8a0]/70 shadow-[3px_4px_12px_rgba(0,0,0,0.75),0_0_10px_rgba(78,216,160,0.22)]'
                }`}
              >
                <Power
                  className={`w-3 h-3 sm:w-3.5 sm:h-3.5 transition-colors ${
                    snapshot.isPoweredOff
                      ? 'text-[#9d85c4] group-hover:text-[#e6d6ff]'
                      : 'text-[#6cf0b8]'
                  }`}
                />
              </span>
            </button>

            {/* Printed Inner Bezel Step Lip */}
            <div
              className="relative z-10 p-[7px] sm:p-[11px] rounded-full shadow-[inset_0_5px_14px_rgba(12,2,28,0.92),0_2px_4px_rgba(218,182,255,0.22)]"
              style={{
                background:
                  'radial-gradient(circle at 50% 50%, #09040f 78%, #2e0d61 94%, #531da6 100%)',
              }}
            >
              {/* Flush Recessed 466x466 Round Capacitive AMOLED Screen */}
              <div
                className={`relative overflow-hidden rounded-full bg-black border border-[#1d0c35] transition-shadow duration-200 ${
                  phosphorGlow && !(snapshot.isPoweredOff && snapshot.displayContrast <= 0.01)
                    ? isStaring
                      ? 'shadow-[0_0_26px_rgba(225,52,86,0.34),inset_0_0_16px_rgba(160,64,210,0.18)]'
                      : snapshot.torchesOff
                        ? 'shadow-[0_0_18px_rgba(104,76,188,0.24),inset_0_0_12px_rgba(64,52,130,0.14)]'
                        : 'shadow-[0_0_26px_rgba(92,196,158,0.22),inset_0_0_14px_rgba(128,84,210,0.14)]'
                    : ''
                }`}
              >
                {/* Exact 2x integer upscale on desktop (233x233 -> 466x466), crisp nearest-neighbor */}
                <canvas
                  ref={canvasRef}
                  width={AMOLED_WIDTH}
                  height={AMOLED_HEIGHT}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  aria-label="Pocket Cthulhu 466x466 Round AMOLED Touchscreen"
                  className={`block pixelated rounded-full touch-none w-[280px] h-[280px] sm:w-[466px] sm:h-[466px] ${
                    isFlipped ? 'pointer-events-none' : 'cursor-pointer'
                  }`}
                />

                {/* Subtle AMOLED micro-grid / curved cover-glass sheen */}
                {phosphorGlow && (
                  <div
                    className="pointer-events-none absolute inset-0 rounded-full oled-scanlines opacity-35"
                    aria-hidden="true"
                  />
                )}
                <div
                  className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-br from-white/[0.06] via-transparent to-black/25"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          {/* ============================================================== */}
          {/* BACK FACE: 3D-Printed Purple Embossed Cthulhu Bas-Relief Plate */}
          {/* ============================================================== */}
          <div
            aria-hidden={!isFlipped}
            aria-label="Embossed 3D-Printed Purple Cthulhu Back Plate"
            className="puck-face-back absolute inset-0 rounded-full flex items-center justify-center shadow-[0_34px_84px_rgba(0,0,0,0.88),0_10px_28px_rgba(58,18,122,0.45),inset_0_4px_10px_rgba(220,185,255,0.42),inset_0_-18px_36px_rgba(24,5,54,0.88)]"
            style={{
              background:
                'radial-gradient(circle at 31% 24%, #b277ff 0%, #8338ec 26%, #611fc0 58%, #3e1082 84%, #22074d 100%)',
            }}
          >
            {/* Concentric FDM 3D-Printed Outer Dome Rings */}
            <div
              className="pointer-events-none absolute inset-0 rounded-full fdm-layer-rings opacity-80"
              aria-hidden="true"
            />

            {/* Domed Outer Chamfer Highlight */}
            <div
              className="pointer-events-none absolute inset-[2px] rounded-full border border-[#d6b3ff]/35"
              style={{
                background:
                  'linear-gradient(142deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0.02) 34%, rgba(16,3,36,0.2) 72%, rgba(8,2,20,0.48) 100%)',
              }}
              aria-hidden="true"
            />

            {/* Recessed Circular Cthulhu Bas-Relief Medallion (BackMoreRoom_Cthulhu.stl) */}
            <img
              src={cthulhuBackPreview}
              alt="Embossed Cthulhu relief medallion with wings and tentacles"
              draggable={false}
              referrerPolicy="no-referrer"
              className="relative z-10 w-[86%] h-[86%] rounded-full object-cover border-2 border-[#23064f] shadow-[0_3px_14px_rgba(14,2,32,0.75)]"
            />
          </div>
        </div>
      </div>
    </div>
  );
});

TamagotchiShell.displayName = 'TamagotchiShell';
