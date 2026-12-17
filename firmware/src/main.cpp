#include <Arduino.h>
#include "cthulhu_engine.h"
#include "hal_waveshare_175.h"

namespace {

Waveshare175HAL g_hal;
CthulhuEngine* g_engine = nullptr;

uint32_t g_lastFrameMs = 0;
uint32_t g_lastSaveMs = 0;
uint32_t g_lastLogMs = 0;
uint32_t g_frameCount = 0;
uint32_t g_maxFrameUs = 0;
bool g_dirtySave = false;
char g_cmdBuf[64];
size_t g_cmdLen = 0;
bool g_bootBtnHeld = false;
uint32_t g_bootHoldStartMs = 0;
uint32_t g_bootLastReleaseMs = 0;
int g_bootClickCount = 0;
int g_bootLastStage = -1;
bool g_bootShowedHoldBanner = false;

void triggerFactoryReset() {
  if (g_engine) {
    g_engine->showBanner("RESETTING ALTAR...", COL::CRIMSON_HOT, 1000.0f);
    g_engine->tick(16.0f, g_hal.getWallClockMinutes());
    g_hal.presentFrame(*g_engine);
  }
  g_hal.audio().playSound(SoundId::POWER_OFF);
  g_hal.clearSave();
  if (Serial && Serial.availableForWrite() >= 64) {
    Serial.println("[NVS] Save cleared - rebooting to fresh boot...");
  }
  delay(220);
  ESP.restart();
}

void pollBootResetButton(uint32_t now) {
  bool pressed = (digitalRead(BoardPins::BTN_BOOT) == LOW);
  if (pressed) {
    if (!g_bootBtnHeld) {
      g_bootBtnHeld = true;
      g_bootHoldStartMs = now;
      g_bootLastStage = -1;
      g_bootShowedHoldBanner = false;
      g_hal.audio().playSound(SoundId::BTN_CLICK);
    }
    uint32_t heldMs = now - g_bootHoldStartMs;
    if (heldMs >= 2500) {
      triggerFactoryReset();
      return;
    }
    if (heldMs >= 450) {
      g_bootClickCount = 0;
      g_bootShowedHoldBanner = true;
      int stage = (heldMs < 1150) ? 3 : (heldMs < 1850 ? 2 : 1);
      if (stage != g_bootLastStage && g_engine) {
        g_bootLastStage = stage;
        char buf[32];
        snprintf(buf, sizeof(buf), "HOLD BOOT: RESET %d", stage);
        g_engine->showBanner(buf, COL::CRIMSON_HOT, 1000.0f);
      }
    }
  } else if (g_bootBtnHeld) {
    uint32_t heldMs = now - g_bootHoldStartMs;
    g_bootBtnHeld = false;
    g_bootLastStage = -1;
    if (g_bootShowedHoldBanner) {
      g_bootShowedHoldBanner = false;
      g_bootClickCount = 0;
      if (g_engine) {
        g_engine->showBanner("RESET CANCELLED", COL::SLATE_LIGHT, 700.0f);
      }
    } else if (heldMs >= 25 && heldMs < 450) {
      if (g_bootClickCount == 1 && (now - g_bootLastReleaseMs) <= 450) {
        g_bootClickCount = 0;
        if (g_engine) {
          EngineSnapshot snap = g_engine->getSnapshot();
          if (snap.mode != GameMode::DOOM_TOME && snap.mode != GameMode::EYE_TAKEOVER) {
            g_engine->debugTriggerDefendMind();
            if (Serial && Serial.availableForWrite() >= 48) {
              Serial.println("[BTN] BOOT double-click -> DEFEND YOUR MIND (Doom)");
            }
          }
        }
      } else {
        g_bootClickCount = 1;
        g_bootLastReleaseMs = now;
      }
    }
  } else if (g_bootClickCount > 0 && (now - g_bootLastReleaseMs) > 450) {
    g_bootClickCount = 0;
  }
}

void persistNow(const char* reason) {
  if (!g_engine) return;
  PetSaveData payload = g_engine->exportSaveState(g_hal.getEpochMs());
  bool ok = g_hal.storeSave(payload);
  g_dirtySave = false;
  if (Serial && Serial.availableForWrite() >= 64) {
    Serial.printf("[NVS] Save (%s): %s (%u bytes)\n",
                  reason, ok ? "OK" : "FAIL", static_cast<unsigned>(sizeof(PetSaveData)));
  }
}

void pollSerialCommands() {
  while (Serial.available() > 0) {
    char c = static_cast<char>(Serial.read());
    if (c == '\r' || c == '\n') {
      if (g_cmdLen > 0) {
        g_cmdBuf[g_cmdLen] = '\0';
        int yr = 0, mo = 0, dy = 0, hh = 0, mm = 0, ss = 0;
        if (sscanf(g_cmdBuf, "TIME %d-%d-%d %d:%d:%d", &yr, &mo, &dy, &hh, &mm, &ss) == 6) {
          bool ok = g_hal.setRtcDateTime(yr, mo, dy, hh, mm, ss);
          if (Serial && Serial.availableForWrite() >= 64) {
            Serial.printf("[RTC] Set %04d-%02d-%02d %02d:%02d:%02d: %s\n",
                          yr, mo, dy, hh, mm, ss, ok ? "OK" : "ERR");
          }
        } else if (strcmp(g_cmdBuf, "RESET") == 0) {
          triggerFactoryReset();
        } else if (strcmp(g_cmdBuf, "DOOM") == 0 && g_engine) {
          g_engine->debugTriggerDefendMind();
          if (Serial && Serial.availableForWrite() >= 48) {
            Serial.println("[CMD] Triggered DEFEND YOUR MIND (Doom)");
          }
        } else if (strcmp(g_cmdBuf, "JUMPSCARE") == 0 && g_engine) {
          g_engine->debugTriggerJumpscare();
        } else if (strcmp(g_cmdBuf, "STAGE") == 0 && g_engine) {
          g_engine->debugAdvanceStage();
        } else if (strcmp(g_cmdBuf, "BLIGHT") == 0 && g_engine) {
          g_engine->debugInflictBlight();
        } else if (strcmp(g_cmdBuf, "WASTE") == 0 && g_engine) {
          g_engine->debugDropWaste();
        } else if (strcmp(g_cmdBuf, "BEEP") == 0) {
          g_hal.audio().playSound(SoundId::EVOLVE);
          if (Serial && Serial.availableForWrite() >= 32) {
            Serial.println("[CMD] Playing test chime");
          }
        }
        g_cmdLen = 0;
      }
    } else if (g_cmdLen + 1 < sizeof(g_cmdBuf)) {
      g_cmdBuf[g_cmdLen++] = c;
    }
  }
}

} // namespace

void setup() {
  Serial.begin(115200);
  // CRITICAL: Never block the main game loop on USB-Serial/JTAG TX when no host monitor is reading!
  Serial.setTxTimeoutMs(0);
  uint32_t t0 = millis();
  while (!Serial && (millis() - t0) < 1200) {
    delay(10);
  }
  delay(150);

  Serial.println("\n====================================================");
  Serial.println("  POCKET CTHULHU - WAVESHARE ESP32-S3-AMOLED-1.75");
  Serial.println("====================================================");

  HalInitStatus st = g_hal.begin();
  pinMode(BoardPins::BTN_BOOT, INPUT_PULLUP);

  int wallClockMin = g_hal.getWallClockMinutes();
  g_engine = new CthulhuEngine(&g_hal.audio(), esp_random(), wallClockMin);
  g_hal.updatePowerTelemetry(*g_engine, true);

  PetSaveData saved{};
  if (g_hal.loadSave(saved)) {
    g_engine->importSaveState(saved, g_hal.getEpochMs(), wallClockMin);
    Serial.printf("[NVS] Restored save v%lu (Stage=%u, Gen=%ld, Sanity=%.0f%%, Hunger=%.0f%%)\n",
                  static_cast<unsigned long>(saved.version), saved.stage,
                  static_cast<long>(saved.generation), saved.sanity, saved.hunger);
  } else {
    Serial.println("[NVS] No prior save found - starting fresh dedication boot");
    persistNow("initial");
  }

  EngineSnapshot snap = g_engine->getSnapshot();
  Serial.printf("[BOOT] Summary: PSRAM=%s PMU=%s DISP=%s TOUCH=%s IMU=%s RTC=%s AUDIO=%s NVS=%s\n",
                st.psramOk ? "OK" : "ERR",
                st.pmuOk ? "OK" : "ERR",
                st.displayOk ? "OK" : "ERR",
                st.touchOk ? "OK" : "ERR",
                st.imuOk ? "OK" : "ERR",
                st.rtcOk ? "OK" : "ERR",
                st.audioOk ? "OK" : "ERR",
                st.nvsOk ? "OK" : "ERR");
  Serial.printf("[BOOT] State: Mode=%u Stage=%s Bat=%d%% (%s %s) RTC=%s FreePSRAM=%u\n",
                static_cast<unsigned>(snap.mode),
                snap.stageLabel.c_str(),
                snap.batteryPct,
                snap.batteryVoltageText.c_str(),
                snap.isCharging ? "CHG" : "BAT",
                snap.wallClockText.c_str(),
                static_cast<unsigned>(ESP.getFreePsram()));

  g_hal.presentFrame(*g_engine);
  g_lastFrameMs = millis();
  g_lastSaveMs = g_lastFrameMs;
  g_lastLogMs = g_lastFrameMs;
}

void loop() {
  if (!g_engine) {
    delay(100);
    return;
  }

  uint32_t now = millis();
  float dtMs = static_cast<float>(now - g_lastFrameMs);
  g_lastFrameMs = now;

  uint32_t tPoll0 = micros();
  pollSerialCommands();
  pollBootResetButton(now);
  // Poll CST9217 touch, QMI8658 IMU shake, and AXP2101 PMU telemetry
  g_hal.pollInputs(*g_engine);
  uint32_t tTick0 = micros();

  // Advance simulation with PCF85063 wall-clock minutes
  g_engine->tick(dtMs, g_hal.getWallClockMinutes());
  uint32_t tPres0 = micros();

  // Upscale 233x233 -> 466x466 via DMA strip streaming to CO5300 AMOLED over QSPI
  g_hal.presentFrame(*g_engine);
  uint32_t frameUs = micros() - tPoll0;
  if (frameUs > g_maxFrameUs) g_maxFrameUs = frameUs;
  g_frameCount++;

  // Coalesce NVS saves so rapid taps never stall flash cache (at most once every 4s on events, 60s periodic)
  if (g_engine->consumePersistRequest()) {
    g_dirtySave = true;
  }
  if ((g_dirtySave && (now - g_lastSaveMs >= 4000)) || (now - g_lastSaveMs >= 60000)) {
    persistNow(g_dirtySave ? "event" : "periodic");
    g_lastSaveMs = now;
  }

  // Non-blocking Serial telemetry every 5 seconds (only if host buffer has room)
  if (now - g_lastLogMs >= 5000) {
    float fps = (g_frameCount * 1000.0f) / static_cast<float>(now - g_lastLogMs);
    float maxMs = g_maxFrameUs / 1000.0f;
    g_frameCount = 0;
    g_maxFrameUs = 0;
    g_lastLogMs = now;
    if (Serial && Serial.availableForWrite() >= 128) {
      EngineSnapshot snap = g_engine->getSnapshot();
      Serial.printf("[STAT] FPS=%.1f maxFrame=%.1fms (poll=%.1fms tick=%.1fms up=%.1fms qspi=%.1fms) Mode=%u Stage=%s Bat=%d%%(%s) FreeHeap=%u\n",
                    fps,
                    maxMs,
                    (tTick0 - tPoll0) / 1000.0f,
                    (tPres0 - tTick0) / 1000.0f,
                    g_hal.lastUpscaleUs / 1000.0f,
                    g_hal.lastQspiUs / 1000.0f,
                    static_cast<unsigned>(snap.mode),
                    snap.stageLabel.c_str(),
                    snap.batteryPct,
                    snap.isCharging ? "CHG" : "BAT",
                    static_cast<unsigned>(ESP.getFreeHeap()));
    }
  }

  yield();
}
