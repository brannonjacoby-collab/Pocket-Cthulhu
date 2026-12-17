#pragma once

#include <Arduino.h>
#include <stdint.h>
#include "cthulhu_engine.h"

// ============================================================================
// WAVESHARE ESP32-S3-Touch-AMOLED-1.75 HARDWARE PINOUT
// ============================================================================
namespace BoardPins {
  // Shared I2C Bus (CST9217, QMI8658, PCF85063, AXP2101, ES8311)
  constexpr int I2C_SDA = 15;
  constexpr int I2C_SCL = 14;

  // CO5300 466x466 QSPI AMOLED Display
  constexpr int LCD_CS   = 12;
  constexpr int LCD_SCK  = 38;
  constexpr int LCD_D0   = 4;
  constexpr int LCD_D1   = 5;
  constexpr int LCD_D2   = 6;
  constexpr int LCD_D3   = 7;
  constexpr int LCD_RST  = 39;

  // CST9217 Capacitive Touch
  constexpr int TP_INT   = 11;
  constexpr int TP_RST   = 40;

  // ES8311 I2S Audio Codec + NS4150B Speaker Amplifier (Waveshare 1.75" rev pinout)
  constexpr int I2S_MCLK = 42;
  constexpr int I2S_BCLK = 9;
  constexpr int I2S_LRCK = 45;
  constexpr int I2S_DOUT = 8;
  constexpr int I2S_DIN  = 10;
  constexpr int PA_CTRL  = 46;

  // MicroSD 1-bit SDMMC
  constexpr int SD_CMD   = 1;
  constexpr int SD_CLK   = 2;
  constexpr int SD_D0    = 3;
  constexpr int SD_D3    = 41;

  // Onboard BOOT button (active LOW)
  constexpr int BTN_BOOT = 0;
} // namespace BoardPins

constexpr int PANEL_WIDTH  = 466;
constexpr int PANEL_HEIGHT = 466;

class WaveshareAudioHAL : public AudioHAL {
public:
  WaveshareAudioHAL() = default;
  bool begin(bool sdMounted);
  void playSound(SoundId soundId) override;
  void stopAll() override;
  bool isCodecReady() const { return codecReady_; }
  bool isI2sReady() const { return i2sReady_; }

private:
  static void audioTaskEntry(void* arg);
  void audioTaskLoop();
  bool initEs8311();
  bool playSdTrack(SoundId id);
  void playSynthFallback(SoundId id);
  void emitTone(float startHz, float endHz, int durationMs, float gain, uint8_t waveType);
  void emitNoise(int durationMs, float gain);

  bool codecReady_ = false;
  bool i2sReady_ = false;
  bool sdMounted_ = false;
  volatile bool stopRequested_ = false;
  QueueHandle_t soundQueue_ = nullptr;
  TaskHandle_t audioTask_ = nullptr;
};

struct HalInitStatus {
  bool psramOk = false;
  bool pmuOk = false;
  bool displayOk = false;
  bool touchOk = false;
  bool imuOk = false;
  bool rtcOk = false;
  bool audioOk = false;
  bool sdOk = false;
  bool nvsOk = false;
  size_t psramFreeBytes = 0;
  int i2cDeviceCount = 0;
};

class Waveshare175HAL {
public:
  Waveshare175HAL() = default;
  ~Waveshare175HAL();

  HalInitStatus begin();

  // Display push (2x nearest-neighbor upscale 233x233 -> 466x466 PSRAM buffer -> CO5300 QSPI)
  void presentFrame(const CthulhuEngine& engine);

  // Peripherals polling (touch, IMU shake, AXP2101 battery & power key, PCF85063 RTC)
  void pollInputs(CthulhuEngine& engine);
  void updatePowerTelemetry(CthulhuEngine& engine, bool force = false);

  // Time helpers from PCF85063 RTC (or uptime fallback)
  int getWallClockMinutes();
  uint64_t getEpochMs();
  bool setRtcDateTime(int year, int month, int day, int hour, int minute, int second);

  // NVS Save / Restore via Preferences
  bool loadSave(PetSaveData& outData);
  bool storeSave(const PetSaveData& data);
  bool clearSave();

  WaveshareAudioHAL& audio() { return audioHal_; }
  const HalInitStatus& status() const { return status_; }

private:
  void disableRadios();
  int scanI2cBus();
  bool initPmu();
  bool initDisplay();
  bool initTouch();
  bool initImu();
  bool initRtc();
  bool initSdCard();
  bool initNvs();

  HalInitStatus status_{};
  WaveshareAudioHAL audioHal_;

  uint16_t* panelBuffer_ = nullptr; // 466x466 RGB565 in OPI PSRAM
  uint16_t* stripBuffer_ = nullptr; // 16x466 DMA-capable internal SRAM strip buffer for fast QSPI streaming
  uint8_t lastBrightness_ = 255;

  // Touch state tracking
  bool touchDown_ = false;
  int lastTouchX_ = 0;
  int lastTouchY_ = 0;
  uint32_t touchReleaseMissCount_ = 0;

  // IMU gravity low-pass filter for linear acceleration shake detection (> 2.2g)
  uint8_t imuWarmupSamples_ = 0;
  float gravX_ = 0.0f;
  float gravY_ = 0.0f;
  float gravZ_ = 1.0f;
  uint32_t lastShakeMs_ = 0;

  // Periodic telemetry timestamps
  uint32_t lastPmuPollMs_ = 0;
  uint32_t lastRtcPollMs_ = 0;
  uint32_t lastImuPollMs_ = 0;
  uint32_t lastTouchPollMs_ = 0;
  int cachedWallClockMin_ = 12 * 60;
  uint64_t cachedEpochMs_ = 0;

public:
  uint32_t lastUpscaleUs = 0;
  uint32_t lastQspiUs = 0;
};
