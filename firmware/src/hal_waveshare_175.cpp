#include "hal_waveshare_175.h"

#include <Wire.h>
#include <WiFi.h>
#include <Preferences.h>
#include <SD_MMC.h>
#include <ESP_I2S.h>
#include <Arduino_GFX_Library.h>

#define XPOWERS_CHIP_AXP2101
#include <XPowersLib.h>

#include <touch/TouchDrvCST92xx.hpp>
#include <SensorQMI8658.hpp>
#include <time/pcf85063/SensorPCF85063.hpp>

#include <cmath>
#include <cstdio>
#include <cstring>
#include <ctime>

#include "esp32-hal-bt.h"

namespace {

constexpr uint8_t ES8311_I2C_ADDR = 0x18;
constexpr uint32_t AUDIO_SAMPLE_RATE = 22050;
constexpr float PI_F = 3.14159265358979323846f;

// Hardware driver instances (owned by HAL)
XPowersAXP2101 g_pmu;
Arduino_DataBus* g_bus = nullptr;
Arduino_CO5300* g_gfx = nullptr;
TouchDrvCST92xx g_touch;
SensorQMI8658 g_imu;
SensorPCF85063 g_rtc;
Preferences g_prefs;
I2SClass g_i2s;
volatile bool g_touchIrq = false;

void IRAM_ATTR onTouchInterrupt() {
  g_touchIrq = true;
}

bool es8311WriteReg(uint8_t reg, uint8_t val) {
  Wire.beginTransmission(ES8311_I2C_ADDR);
  Wire.write(reg);
  Wire.write(val);
  return Wire.endTransmission() == 0;
}

bool es8311ReadReg(uint8_t reg, uint8_t& val) {
  Wire.beginTransmission(ES8311_I2C_ADDR);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(ES8311_I2C_ADDR, static_cast<uint8_t>(1)) != 1) return false;
  val = Wire.read();
  return true;
}

int parseCompileMonth(const char* m) {
  static const char* months[12] = {
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  };
  for (int i = 0; i < 12; ++i) {
    if (strncmp(m, months[i], 3) == 0) return i + 1;
  }
  return 1;
}

} // namespace

// ============================================================================
// ES8311 I2S + NS4150B AUDIO HAL (SD WAV/MP3 + SYNTH FALLBACK ON CORE 0)
// ============================================================================
bool WaveshareAudioHAL::initEs8311() {
  uint8_t id1 = 0, id2 = 0;
  if (!es8311ReadReg(0xFD, id1) || !es8311ReadReg(0xFE, id2)) {
    Serial.println("[AUDIO] ES8311 not detected at 0x18");
    return false;
  }
  Serial.printf("[AUDIO] ES8311 detected (ID=0x%02X%02X)\n", id1, id2);

  // Reset & power up ES8311 in 16-bit I2S slave mode driven by ESP32 MCLK (GPIO 42, 256*Fs)
  bool ok = true;
  ok &= es8311WriteReg(0x44, 0x08); // I2C noise immunity (Espressif SDK requirement, write twice)
  ok &= es8311WriteReg(0x44, 0x08);
  ok &= es8311WriteReg(0x00, 0x1F); // Soft reset
  delay(20);
  ok &= es8311WriteReg(0x00, 0x80); // Power up CSM
  ok &= es8311WriteReg(0x01, 0x3F); // MCLK from MCLK pin, enable all internal clocks
  ok &= es8311WriteReg(0x02, 0x00); // Pre-div=1, pre-mult=1x (256*Fs)
  ok &= es8311WriteReg(0x03, 0x10); // ADC OSR
  ok &= es8311WriteReg(0x04, 0x10); // DAC OSR
  ok &= es8311WriteReg(0x05, 0x00); // ADC/DAC div=1
  ok &= es8311WriteReg(0x06, 0x03); // BCLK div=4
  ok &= es8311WriteReg(0x07, 0x00); // LRCK H
  ok &= es8311WriteReg(0x08, 0xFF); // LRCK L (256)
  ok &= es8311WriteReg(0x09, 0x0C); // SDP IN: 16-bit standard I2S, unmuted
  ok &= es8311WriteReg(0x0A, 0x0C); // SDP OUT: 16-bit standard I2S
  ok &= es8311WriteReg(0x0B, 0x00); // Power up ramp
  ok &= es8311WriteReg(0x0C, 0x00);
  ok &= es8311WriteReg(0x10, 0x1F);
  ok &= es8311WriteReg(0x11, 0x7F);
  ok &= es8311WriteReg(0x0D, 0x01); // Analog power up
  ok &= es8311WriteReg(0x0E, 0x02); // Enable analog bias
  ok &= es8311WriteReg(0x12, 0x00); // Power up DAC
  ok &= es8311WriteReg(0x13, 0x10); // Enable output to HP/SPK drive
  ok &= es8311WriteReg(0x14, 0x1A); // PGA config
  ok &= es8311WriteReg(0x1C, 0x6A); // ADC EQ
  ok &= es8311WriteReg(0x31, 0x00); // Unmute DAC
  ok &= es8311WriteReg(0x32, 0xC8); // DAC volume (+4.5 dB, clear & audible on mini speaker)
  ok &= es8311WriteReg(0x37, 0x08); // Bypass DAC EQ
  return ok;
}

bool WaveshareAudioHAL::begin(bool sdMounted) {
  sdMounted_ = sdMounted;

  // Configure I2S pins FIRST so MCLK (GPIO 42) / BCLK / LRCK are ticking before ES8311 I2C init!
  g_i2s.setPins(BoardPins::I2S_BCLK, BoardPins::I2S_LRCK, BoardPins::I2S_DOUT,
                BoardPins::I2S_DIN, BoardPins::I2S_MCLK);
  i2sReady_ = g_i2s.begin(I2S_MODE_STD, AUDIO_SAMPLE_RATE, I2S_DATA_BIT_WIDTH_16BIT,
                          I2S_SLOT_MODE_STEREO);
  if (!i2sReady_) {
    Serial.println("[AUDIO] ERROR: I2S begin failed");
    return false;
  }

  // Pump a short silence burst so I2S clocks are guaranteed active when ES8311 latches config
  static const int16_t initSilence[128] = {0};
  g_i2s.write(reinterpret_cast<const uint8_t*>(initSilence), sizeof(initSilence));
  delay(10);

  codecReady_ = initEs8311();

  // Pull PA_CTRL (GPIO 46) HIGH AFTER codec init to avoid speaker pop
  pinMode(BoardPins::PA_CTRL, OUTPUT);
  digitalWrite(BoardPins::PA_CTRL, HIGH);

  Serial.printf("[AUDIO] I2S=OK (%luHz, MCLK=GPIO%d), ES8311=%s, PA_CTRL=GPIO%d(HIGH), SD=%s\n",
                static_cast<unsigned long>(AUDIO_SAMPLE_RATE),
                BoardPins::I2S_MCLK,
                codecReady_ ? "OK" : "FALLBACK",
                BoardPins::PA_CTRL,
                sdMounted_ ? "MOUNTED" : "NONE (SYNTH)");

  soundQueue_ = xQueueCreate(8, sizeof(uint16_t));
  if (soundQueue_) {
    xTaskCreatePinnedToCore(audioTaskEntry, "cthulhu_audio", 6144, this, 1, &audioTask_, 0);
  }
  return i2sReady_;
}

void WaveshareAudioHAL::playSound(SoundId soundId) {
  if (!soundQueue_ || !i2sReady_) return;
  uint16_t raw = static_cast<uint16_t>(soundId);
  // Drop oldest if queue is full so gameplay UI never blocks
  if (xQueueSend(soundQueue_, &raw, 0) != pdTRUE) {
    uint16_t discard = 0;
    xQueueReceive(soundQueue_, &discard, 0);
    xQueueSend(soundQueue_, &raw, 0);
  }
}

void WaveshareAudioHAL::stopAll() {
  stopRequested_ = true;
  if (soundQueue_) {
    xQueueReset(soundQueue_);
  }
}

void WaveshareAudioHAL::audioTaskEntry(void* arg) {
  static_cast<WaveshareAudioHAL*>(arg)->audioTaskLoop();
}

void WaveshareAudioHAL::audioTaskLoop() {
  uint16_t rawId = 0;
  for (;;) {
    if (xQueueReceive(soundQueue_, &rawId, portMAX_DELAY) == pdTRUE) {
      stopRequested_ = false;
      SoundId id = static_cast<SoundId>(rawId);
      if (!sdMounted_ || !playSdTrack(id)) {
        playSynthFallback(id);
      }
      // Flush brief silence so amplifier does not click
      static const int16_t silence[128] = {0};
      g_i2s.write(reinterpret_cast<const uint8_t*>(silence), sizeof(silence));
    }
  }
}

bool WaveshareAudioHAL::playSdTrack(SoundId id) {
  char path[32];
  snprintf(path, sizeof(path), "/audio/%04u.wav", static_cast<unsigned>(id));
  if (SD_MMC.exists(path)) {
    File f = SD_MMC.open(path, FILE_READ);
    if (!f) return false;

    uint8_t hdr[44];
    if (f.read(hdr, 44) != 44 || memcmp(hdr, "RIFF", 4) != 0 || memcmp(hdr + 8, "WAVE", 4) != 0) {
      f.close();
      return false;
    }
    uint16_t channels = hdr[22] | (hdr[23] << 8);
    uint16_t bitsPerSample = hdr[34] | (hdr[35] << 8);
    if (bitsPerSample != 16) {
      f.close();
      return false;
    }

    // Locate "data" chunk if extra headers exist
    uint32_t dataPos = 12;
    f.seek(dataPos);
    bool foundData = false;
    while (f.available() >= 8) {
      uint8_t chunkHdr[8];
      if (f.read(chunkHdr, 8) != 8) break;
      uint32_t chunkSize = chunkHdr[4] | (chunkHdr[5] << 8) | (chunkHdr[6] << 16) | (chunkHdr[7] << 24);
      if (memcmp(chunkHdr, "data", 4) == 0) {
        foundData = true;
        break;
      }
      f.seek(f.position() + chunkSize);
    }
    if (!foundData) {
      f.close();
      return false;
    }

    int16_t inBuf[256];
    int16_t stereoBuf[512];
    while (f.available() && !stopRequested_) {
      size_t bytesRead = f.read(reinterpret_cast<uint8_t*>(inBuf), sizeof(inBuf));
      if (bytesRead == 0) break;
      if (channels == 1) {
        size_t samples = bytesRead / 2;
        for (size_t i = 0; i < samples; ++i) {
          stereoBuf[i * 2] = inBuf[i];
          stereoBuf[i * 2 + 1] = inBuf[i];
        }
        g_i2s.write(reinterpret_cast<const uint8_t*>(stereoBuf), samples * 4);
      } else {
        g_i2s.write(reinterpret_cast<const uint8_t*>(inBuf), bytesRead);
      }
    }
    f.close();
    return true;
  }

#if ARDUINO_HAS_MP3_DECODER
  snprintf(path, sizeof(path), "/audio/%04u.mp3", static_cast<unsigned>(id));
  if (SD_MMC.exists(path)) {
    File f = SD_MMC.open(path, FILE_READ);
    if (f) {
      size_t sz = f.size();
      if (sz > 0 && sz <= 512 * 1024) {
        uint8_t* mp3Buf = static_cast<uint8_t*>(ps_malloc(sz));
        if (mp3Buf) {
          size_t n = f.read(mp3Buf, sz);
          f.close();
          bool ok = (n == sz) ? g_i2s.playMP3(mp3Buf, sz) : false;
          free(mp3Buf);
          return ok;
        }
      }
      f.close();
    }
  }
#endif
  return false;
}

// waveType: 0 = sine, 1 = square, 2 = triangle, 3 = sawtooth
void WaveshareAudioHAL::emitTone(float startHz, float endHz, int durationMs, float gain, uint8_t waveType) {
  if (!i2sReady_ || durationMs <= 0 || stopRequested_) return;
  const int totalSamples = (AUDIO_SAMPLE_RATE * durationMs) / 1000;
  constexpr int CHUNK = 128;
  int16_t buf[CHUNK * 2];
  float phase = 0.0f;

  for (int i = 0; i < totalSamples && !stopRequested_; ) {
    int count = (totalSamples - i < CHUNK) ? (totalSamples - i) : CHUNK;
    for (int j = 0; j < count; ++j) {
      float t = static_cast<float>(i + j) / static_cast<float>(totalSamples);
      float freq = startHz + (endHz - startHz) * t;
      phase += freq / static_cast<float>(AUDIO_SAMPLE_RATE);
      if (phase >= 1.0f) phase -= floorf(phase);

      float s = 0.0f;
      if (waveType == 0) {
        s = sinf(phase * 2.0f * PI_F);
      } else if (waveType == 1) {
        s = (phase < 0.5f) ? 1.0f : -1.0f;
      } else if (waveType == 2) {
        s = (phase < 0.5f) ? (4.0f * phase - 1.0f) : (3.0f - 4.0f * phase);
      } else {
        s = 2.0f * phase - 1.0f;
      }

      // Smooth attack/release envelope to prevent speaker pops
      float env = 1.0f;
      if (t < 0.06f) env = t / 0.06f;
      else if (t > 0.80f) env = (1.0f - t) / 0.20f;

      float val = s * env * gain * 26000.0f;
      if (val > 30000.0f) val = 30000.0f;
      if (val < -30000.0f) val = -30000.0f;
      int16_t sample = static_cast<int16_t>(val);
      buf[j * 2] = sample;
      buf[j * 2 + 1] = sample;
    }
    g_i2s.write(reinterpret_cast<const uint8_t*>(buf), count * 4);
    i += count;
  }
}

void WaveshareAudioHAL::emitNoise(int durationMs, float gain) {
  if (!i2sReady_ || durationMs <= 0 || stopRequested_) return;
  const int totalSamples = (AUDIO_SAMPLE_RATE * durationMs) / 1000;
  constexpr int CHUNK = 128;
  int16_t buf[CHUNK * 2];
  uint32_t lfsr = 0xACE1u;

  for (int i = 0; i < totalSamples && !stopRequested_; ) {
    int count = (totalSamples - i < CHUNK) ? (totalSamples - i) : CHUNK;
    for (int j = 0; j < count; ++j) {
      float t = static_cast<float>(i + j) / static_cast<float>(totalSamples);
      lfsr ^= lfsr << 13;
      lfsr ^= lfsr >> 17;
      lfsr ^= lfsr << 5;
      float s = (static_cast<float>(lfsr & 0xFFFFu) / 32768.0f) - 1.0f;
      float env = (1.0f - t);
      float val = s * env * gain * 24000.0f;
      if (val > 30000.0f) val = 30000.0f;
      if (val < -30000.0f) val = -30000.0f;
      int16_t sample = static_cast<int16_t>(val);
      buf[j * 2] = sample;
      buf[j * 2 + 1] = sample;
    }
    g_i2s.write(reinterpret_cast<const uint8_t*>(buf), count * 4);
    i += count;
  }
}

void WaveshareAudioHAL::playSynthFallback(SoundId id) {
  switch (id) {
    case SoundId::BTN_CLICK:
      emitTone(1480, 1200, 32, 0.28f, 1);
      break;
    case SoundId::TOUCH_TAP:
      emitTone(960, 720, 35, 0.26f, 2);
      break;
    case SoundId::MENU_SELECT:
      emitTone(660, 660, 45, 0.30f, 1);
      emitTone(990, 990, 60, 0.30f, 1);
      break;
    case SoundId::MENU_BACK:
      emitTone(620, 420, 65, 0.26f, 1);
      break;
    case SoundId::RITUAL_STEP:
      emitTone(190, 310, 60, 0.35f, 2);
      break;
    case SoundId::RITUAL_SUCCESS:
      emitTone(293.66f, 293.66f, 90, 0.35f, 2);
      emitTone(369.99f, 369.99f, 90, 0.35f, 2);
      emitTone(440.0f, 440.0f, 180, 0.38f, 2);
      break;
    case SoundId::RITUAL_FAIL:
    case SoundId::ANGRY_ROAR:
      emitTone(132, 46, 260, 0.48f, 3);
      emitNoise(160, 0.36f);
      break;
    case SoundId::CLEANSE_HIT:
      emitNoise(55, 0.32f);
      emitTone(780, 260, 60, 0.28f, 3);
      break;
    case SoundId::CLEANSE_DONE:
      emitTone(523.25f, 523.25f, 80, 0.32f, 2);
      emitTone(659.25f, 659.25f, 80, 0.32f, 2);
      emitTone(1046.5f, 1046.5f, 160, 0.35f, 0);
      break;
    case SoundId::TOME_LOCKED:
      emitTone(140, 95, 80, 0.34f, 1);
      emitTone(120, 80, 95, 0.34f, 1);
      break;
    case SoundId::TOME_UNLOCK:
      emitTone(110, 110, 140, 0.38f, 3);
      emitTone(164.81f, 164.81f, 140, 0.38f, 3);
      emitTone(220.0f, 220.0f, 220, 0.42f, 3);
      break;
    case SoundId::DOOM_SHOOT:
      emitNoise(95, 0.52f);
      emitTone(170, 42, 130, 0.50f, 3);
      break;
    case SoundId::DOOM_PLASMA:
      emitTone(1240, 290, 110, 0.42f, 3);
      break;
    case SoundId::DOOM_HIT:
      emitTone(520, 140, 95, 0.38f, 3);
      break;
    case SoundId::DOOM_DOOR:
      emitTone(96, 68, 180, 0.38f, 2);
      break;
    case SoundId::DOOM_FIREBALL:
      emitTone(460, 140, 120, 0.34f, 3);
      break;
    case SoundId::DOOM_HURT:
      emitTone(165, 62, 170, 0.48f, 3);
      break;
    case SoundId::DOOM_PICKUP:
      emitTone(523.25f, 523.25f, 65, 0.34f, 2);
      emitTone(659.25f, 659.25f, 65, 0.34f, 2);
      emitTone(1046.5f, 1318.5f, 130, 0.36f, 0);
      break;
    case SoundId::DOOM_SWAP:
      emitTone(380, 740, 50, 0.28f, 1);
      break;
    case SoundId::DOOM_BOSS_ROAR:
      emitTone(84, 34, 420, 0.55f, 3);
      emitNoise(220, 0.42f);
      break;
    case SoundId::DOOM_WAVE_CLEAR:
      emitTone(293.66f, 293.66f, 80, 0.34f, 2);
      emitTone(392.0f, 392.0f, 80, 0.34f, 2);
      emitTone(587.33f, 587.33f, 180, 0.38f, 2);
      break;
    case SoundId::HEX_GLITCH:
      emitTone(240, 140, 40, 0.30f, 1);
      emitTone(620, 360, 40, 0.30f, 1);
      emitTone(410, 210, 45, 0.30f, 1);
      break;
    case SoundId::HEARTBEAT:
      emitTone(72, 36, 150, 0.55f, 0);
      delay(60);
      emitTone(60, 30, 180, 0.48f, 0);
      break;
    case SoundId::JUMPSCARE_SHRIEK:
      emitTone(320, 2100, 220, 0.55f, 3);
      emitNoise(320, 0.55f);
      emitTone(1100, 260, 360, 0.50f, 1);
      break;
    case SoundId::GAME_OVER:
      emitTone(240, 48, 520, 0.48f, 3);
      break;
    case SoundId::CHANT_TONE_A: emitTone(220.00f, 220.00f, 190, 0.36f, 2); break;
    case SoundId::CHANT_TONE_B: emitTone(277.18f, 277.18f, 190, 0.36f, 2); break;
    case SoundId::CHANT_TONE_C: emitTone(329.63f, 329.63f, 190, 0.36f, 2); break;
    case SoundId::CHANT_TONE_D: emitTone(415.30f, 415.30f, 190, 0.36f, 2); break;
    case SoundId::CHANT_TONE_E: emitTone(493.88f, 493.88f, 190, 0.36f, 2); break;
    case SoundId::CHANT_TONE_F: emitTone(587.33f, 587.33f, 190, 0.36f, 2); break;
    case SoundId::IMU_SHAKE:
      emitTone(320, 140, 90, 0.34f, 2);
      emitTone(520, 780, 90, 0.30f, 0);
      break;
    case SoundId::EGG_HATCH:
      emitNoise(45, 0.32f);
      emitTone(523.25f, 523.25f, 80, 0.34f, 2);
      emitTone(659.25f, 659.25f, 80, 0.34f, 2);
      emitTone(783.99f, 1046.5f, 170, 0.38f, 2);
      break;
    case SoundId::EVOLVE:
      emitTone(261.63f, 261.63f, 85, 0.34f, 2);
      emitTone(329.63f, 329.63f, 85, 0.34f, 2);
      emitTone(392.00f, 392.00f, 85, 0.34f, 2);
      emitTone(523.25f, 523.25f, 120, 0.38f, 2);
      emitTone(783.99f, 1046.5f, 220, 0.36f, 0);
      break;
    case SoundId::MEDICINE_CURE:
      emitTone(587.33f, 880.0f, 110, 0.32f, 0);
      emitTone(783.99f, 1174.66f, 150, 0.34f, 0);
      break;
    case SoundId::TORCH_TOGGLE:
      emitNoise(75, 0.25f);
      emitTone(340, 180, 75, 0.28f, 2);
      break;
    case SoundId::ASCENSION:
      emitTone(220, 440, 220, 0.34f, 0);
      emitTone(440, 880, 280, 0.36f, 2);
      break;
    case SoundId::EYE_TAKEOVER:
      emitTone(88, 38, 360, 0.52f, 3);
      emitTone(233, 466, 220, 0.38f, 1);
      break;
    case SoundId::POWER_ON:
      emitTone(196.0f, 293.66f, 110, 0.30f, 0);
      emitTone(293.66f, 440.0f, 120, 0.30f, 2);
      emitTone(587.33f, 587.33f, 160, 0.30f, 0);
      break;
    case SoundId::POWER_OFF:
      emitTone(440.0f, 220.0f, 120, 0.28f, 2);
      emitTone(220.0f, 110.0f, 160, 0.26f, 0);
      break;
    case SoundId::USB_CONNECT:
      emitTone(523.25f, 659.25f, 70, 0.28f, 0);
      emitTone(783.99f, 1046.5f, 100, 0.28f, 0);
      break;
    case SoundId::USB_DISCONNECT:
      emitTone(659.25f, 440.0f, 80, 0.26f, 0);
      break;
    case SoundId::BATTERY_LOW:
      emitTone(520, 460, 75, 0.28f, 1);
      emitTone(420, 360, 95, 0.28f, 1);
      break;
    case SoundId::SMILE_CHIME:
      emitTone(523.25f, 523.25f, 100, 0.28f, 0);
      emitTone(659.25f, 659.25f, 110, 0.28f, 2);
      emitTone(783.99f, 783.99f, 130, 0.28f, 0);
      emitTone(1046.5f, 1046.5f, 220, 0.30f, 0);
      break;
    default:
      // Subtle eldritch undertone for voice-line IDs when no SD WAV is installed
      emitTone(76, 54, 160, 0.16f, 0);
      break;
  }
}

// ============================================================================
// WAVESHARE ESP32-S3-Touch-AMOLED-1.75 BOARD HAL
// ============================================================================
Waveshare175HAL::~Waveshare175HAL() {
  if (stripBuffer_) {
    free(stripBuffer_);
    stripBuffer_ = nullptr;
  }
  if (panelBuffer_) {
    free(panelBuffer_);
    panelBuffer_ = nullptr;
  }
}

void Waveshare175HAL::disableRadios() {
  WiFi.mode(WIFI_OFF);
  btStop();
  Serial.println("[HAL] Wi-Fi & Bluetooth disabled for battery savings");
}

int Waveshare175HAL::scanI2cBus() {
  int found = 0;
  Serial.print("[I2C] Scan (SDA=15, SCL=14):");
  for (uint8_t addr = 0x08; addr < 0x78; ++addr) {
    Wire.beginTransmission(addr);
    if (Wire.endTransmission() == 0) {
      Serial.printf(" 0x%02X", addr);
      found++;
    }
  }
  Serial.printf(" (%d devices)\n", found);
  return found;
}

bool Waveshare175HAL::initPmu() {
  if (!g_pmu.begin(Wire, AXP2101_SLAVE_ADDRESS, BoardPins::I2C_SDA, BoardPins::I2C_SCL)) {
    Serial.println("[PMU] ERROR: AXP2101 not found at 0x34!");
    return false;
  }

  // Read existing OTP voltages, ensure ALDO1 / ALDO2 / ALDO3 / ALDO4 / BLDO1 / BLDO2 rails are enabled
  uint16_t vAldo1 = g_pmu.getALDO1Voltage();
  uint16_t vAldo2 = g_pmu.getALDO2Voltage();
  uint16_t vBldo1 = g_pmu.getBLDO1Voltage();

  if (vAldo1 < 1800) g_pmu.setALDO1Voltage(3300);
  if (vAldo2 < 1800) g_pmu.setALDO2Voltage(3300);
  if (vBldo1 < 1200) g_pmu.setBLDO1Voltage(1800);

  g_pmu.enableALDO1();
  g_pmu.enableALDO2();
  if (g_pmu.getALDO3Voltage() >= 1800) g_pmu.enableALDO3();
  if (g_pmu.getALDO4Voltage() >= 1800) g_pmu.enableALDO4();
  g_pmu.enableBLDO1();
  if (g_pmu.getBLDO2Voltage() >= 1200) g_pmu.enableBLDO2();

  // Enable live battery & USB VBUS telemetry ADCs
  g_pmu.enableBattDetection();
  g_pmu.enableBattVoltageMeasure();
  g_pmu.enableVbusVoltageMeasure();
  g_pmu.enableSystemVoltageMeasure();
  g_pmu.clearIrqStatus();

  Serial.printf("[PMU] AXP2101 OK: ALDO1=%umV ALDO2=%umV BLDO1=%umV | BattConn=%d Vbat=%umV Pct=%d%% Vbus=%d Chg=%d\n",
                g_pmu.getALDO1Voltage(),
                g_pmu.getALDO2Voltage(),
                g_pmu.getBLDO1Voltage(),
                g_pmu.isBatteryConnect() ? 1 : 0,
                g_pmu.getBattVoltage(),
                g_pmu.getBatteryPercent(),
                g_pmu.isVbusIn() ? 1 : 0,
                g_pmu.isCharging() ? 1 : 0);
  delay(20);
  return true;
}

bool Waveshare175HAL::initDisplay() {
  const size_t bufBytes = static_cast<size_t>(PANEL_WIDTH) * PANEL_HEIGHT * sizeof(uint16_t);
  panelBuffer_ = static_cast<uint16_t*>(ps_malloc(bufBytes));
  if (!panelBuffer_) {
    Serial.printf("[DISP] ERROR: ps_malloc(%u) failed!\n", static_cast<unsigned>(bufBytes));
    return false;
  }
  memset(panelBuffer_, 0, bufBytes);

  // 16 output rows (8 source rows) in DMA-capable internal SRAM for zero-PSRAM-stall QSPI streaming
  const size_t stripBytes = static_cast<size_t>(16) * PANEL_WIDTH * sizeof(uint16_t);
  stripBuffer_ = static_cast<uint16_t*>(heap_caps_aligned_alloc(16, stripBytes, MALLOC_CAP_DMA));
  if (!stripBuffer_) {
    Serial.println("[DISP] WARN: DMA stripBuffer alloc failed, falling back to PSRAM push");
  }

  g_bus = new Arduino_ESP32QSPI(
      BoardPins::LCD_CS,
      BoardPins::LCD_SCK,
      BoardPins::LCD_D0,
      BoardPins::LCD_D1,
      BoardPins::LCD_D2,
      BoardPins::LCD_D3);
  g_gfx = new Arduino_CO5300(
      g_bus,
      BoardPins::LCD_RST,
      0,            // rotation
      PANEL_WIDTH,  // 466
      PANEL_HEIGHT, // 466
      6,            // col_offset1 (Waveshare 1.75" CO5300 GRAM offset)
      0,            // row_offset1
      0,            // col_offset2
      0             // row_offset2
  );

  if (!g_gfx->begin(80000000)) {
    Serial.println("[DISP] ERROR: Arduino_CO5300 begin failed!");
    return false;
  }
  g_gfx->setBrightness(220);
  g_gfx->fillScreen(0x0000);
  Serial.printf("[DISP] CO5300 466x466 QSPI OK (PSRAM buffer=%u bytes)\n", static_cast<unsigned>(bufBytes));
  return true;
}

bool Waveshare175HAL::initTouch() {
  g_touch.setPins(BoardPins::TP_RST, BoardPins::TP_INT);
  bool ok = g_touch.begin(Wire, CST92XX_SLAVE_ADDRESS, BoardPins::I2C_SDA, BoardPins::I2C_SCL);
  if (!ok) {
    Serial.println("[TOUCH] ERROR: CST9217 not found at 0x5A!");
    return false;
  }
  g_touch.setMaxCoordinates(PANEL_WIDTH, PANEL_HEIGHT);
  g_touch.setSwapXY(false);
  g_touch.setMirrorXY(true, true); // CST9217 digitizer is mounted 180° opposite CO5300 panel
  pinMode(BoardPins::TP_INT, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(BoardPins::TP_INT), onTouchInterrupt, FALLING);
  Serial.printf("[TOUCH] %s OK (addr=0x5A, RST=%d, INT=%d, mirrorXY=1,1, IRQ)\n",
                g_touch.getModelName(), BoardPins::TP_RST, BoardPins::TP_INT);
  return true;
}

bool Waveshare175HAL::initImu() {
  bool ok = g_imu.begin(Wire, QMI8658_L_SLAVE_ADDRESS, BoardPins::I2C_SDA, BoardPins::I2C_SCL);
  uint8_t usedAddr = QMI8658_L_SLAVE_ADDRESS;
  if (!ok) {
    ok = g_imu.begin(Wire, QMI8658_H_SLAVE_ADDRESS, BoardPins::I2C_SDA, BoardPins::I2C_SCL);
    usedAddr = QMI8658_H_SLAVE_ADDRESS;
  }
  if (!ok) {
    Serial.println("[IMU] ERROR: QMI8658 not found at 0x6B/0x6A!");
    return false;
  }
  g_imu.configAccelerometer(
      SensorQMI8658::ACC_RANGE_8G,
      SensorQMI8658::ACC_ODR_125Hz,
      SensorQMI8658::LPF_MODE_0);
  g_imu.enableAccelerometer();
  Serial.printf("[IMU] QMI8658 OK (addr=0x%02X, ±8G 125Hz, shake>2.2g)\n", usedAddr);
  return true;
}

bool Waveshare175HAL::initRtc() {
  if (!g_rtc.begin(Wire, BoardPins::I2C_SDA, BoardPins::I2C_SCL)) {
    Serial.println("[RTC] ERROR: PCF85063 not found at 0x51!");
    return false;
  }
  RTC_DateTime dt = g_rtc.getDateTime();
  if (dt.getYear() < 2024 || dt.getYear() > 2099 || dt.getMonth() < 1 || dt.getMonth() > 12) {
    // Seed uninitialized RTC from firmware build timestamp
    char monStr[4] = {0};
    int day = 1, year = 2026, hh = 12, mm = 0, ss = 0;
    sscanf(__DATE__, "%3s %d %d", monStr, &day, &year);
    sscanf(__TIME__, "%d:%d:%d", &hh, &mm, &ss);
    int mon = parseCompileMonth(monStr);
    g_rtc.setDateTime(year, mon, day, hh, mm, ss);
    dt = g_rtc.getDateTime();
    Serial.printf("[RTC] PCF85063 seeded from build time: %04d-%02d-%02d %02d:%02d:%02d\n",
                  dt.getYear(), dt.getMonth(), dt.getDay(), dt.getHour(), dt.getMinute(), dt.getSecond());
  } else {
    Serial.printf("[RTC] PCF85063 OK: %04d-%02d-%02d %02d:%02d:%02d\n",
                  dt.getYear(), dt.getMonth(), dt.getDay(), dt.getHour(), dt.getMinute(), dt.getSecond());
  }
  cachedWallClockMin_ = dt.getHour() * 60 + dt.getMinute();
  return true;
}

bool Waveshare175HAL::initSdCard() {
  pinMode(BoardPins::SD_D3, OUTPUT);
  digitalWrite(BoardPins::SD_D3, HIGH);
  SD_MMC.setPins(BoardPins::SD_CLK, BoardPins::SD_CMD, BoardPins::SD_D0);
  if (!SD_MMC.begin("/sdcard", true, false, SDMMC_FREQ_DEFAULT, 5)) {
    Serial.println("[SD] No SD card detected (using built-in I2S synth audio)");
    return false;
  }
  Serial.printf("[SD] MicroSD mounted (%llu MB)\n", SD_MMC.cardSize() / (1024ULL * 1024ULL));
  return true;
}

bool Waveshare175HAL::initNvs() {
  bool ok = g_prefs.begin("cthulhu", false);
  if (!ok) {
    Serial.println("[NVS] ERROR: Preferences begin failed!");
    return false;
  }
  Serial.println("[NVS] Preferences namespace 'cthulhu' OK");
  return true;
}

HalInitStatus Waveshare175HAL::begin() {
  disableRadios();

  status_.psramOk = psramFound();
  status_.psramFreeBytes = ESP.getFreePsram();
  Serial.printf("[MEM] PSRAM=%s (Total=%u bytes, Free=%u bytes) | HeapFree=%u bytes\n",
                status_.psramOk ? "OK" : "MISSING",
                static_cast<unsigned>(ESP.getPsramSize()),
                static_cast<unsigned>(status_.psramFreeBytes),
                static_cast<unsigned>(ESP.getFreeHeap()));

  // Initialize shared I2C bus (SDA=15, SCL=14)
  Wire.begin(BoardPins::I2C_SDA, BoardPins::I2C_SCL, 400000);
  delay(20);

  // Power rails MUST come up first so AMOLED & Touch rails are active
  status_.pmuOk = initPmu();
  status_.i2cDeviceCount = scanI2cBus();
  status_.displayOk = initDisplay();
  status_.touchOk = initTouch();
  status_.imuOk = initImu();
  status_.rtcOk = initRtc();
  status_.sdOk = initSdCard();
  status_.audioOk = audioHal_.begin(status_.sdOk);
  status_.nvsOk = initNvs();

  return status_;
}

void Waveshare175HAL::presentFrame(const CthulhuEngine& engine) {
  if (!status_.displayOk || !panelBuffer_ || !g_gfx || !engine.framebuffer) return;

  // Map engine contrast (0..1) to CO5300 hardware brightness register
  uint8_t targetBri = static_cast<uint8_t>(engine.displayContrast * 220.0f);
  if (targetBri != lastBrightness_) {
    g_gfx->setBrightness(targetBri);
    lastBrightness_ = targetBri;
  }

  const uint16_t* src = engine.framebuffer;
  const bool inv = engine.displayInverted;
  const bool flashWhite = engine.displayFlashWhite;

  if (stripBuffer_ && g_bus) {
    // Ultra-fast direct streaming 2x nearest-neighbor upscale -> internal DMA SRAM -> CO5300 QSPI
    // Zero PSRAM round-trip, zero secondary pixel copy/byte-swap inside Arduino_GFX!
    uint32_t upAccUs = 0;
    uint32_t qspiAccUs = 0;

    g_gfx->startWrite();
    g_gfx->writeAddrWindow(0, 0, PANEL_WIDTH, PANEL_HEIGHT);

    constexpr int SRC_STRIP_ROWS = 8; // 8 source rows -> 16 output rows = 7456 pixels (< 8192 QSPI DMA max)
    for (int sy = 0; sy < AMOLED_HEIGHT; sy += SRC_STRIP_ROWS) {
      int rows = AMOLED_HEIGHT - sy;
      if (rows > SRC_STRIP_ROWS) rows = SRC_STRIP_ROWS;

      uint32_t tu0 = micros();
      for (int r = 0; r < rows; ++r) {
        const uint16_t* sRow = src + (sy + r) * AMOLED_WIDTH;
        uint16_t* dRow0 = stripBuffer_ + (r * 2) * PANEL_WIDTH;
        uint16_t* dRow1 = dRow0 + PANEL_WIDTH;
        uint32_t* dPair = reinterpret_cast<uint32_t*>(dRow0);

        if (flashWhite) {
          memset(dRow0, 0xFF, PANEL_WIDTH * sizeof(uint16_t));
        } else if (inv) {
          for (int x = 0; x < AMOLED_WIDTH; ++x) {
            uint16_t c = static_cast<uint16_t>(~sRow[x]);
            uint32_t be = static_cast<uint16_t>((c >> 8) | (c << 8));
            dPair[x] = (be << 16) | be;
          }
        } else {
          for (int x = 0; x < AMOLED_WIDTH; ++x) {
            uint16_t c = sRow[x];
            uint32_t be = static_cast<uint16_t>((c >> 8) | (c << 8));
            dPair[x] = (be << 16) | be;
          }
        }
        memcpy(dRow1, dRow0, PANEL_WIDTH * sizeof(uint16_t));
      }
      uint32_t tu1 = micros();
      upAccUs += (tu1 - tu0);

      g_bus->writeBytes(reinterpret_cast<uint8_t*>(stripBuffer_),
                        static_cast<uint32_t>(rows * 2) * PANEL_WIDTH * sizeof(uint16_t));
      qspiAccUs += (micros() - tu1);
    }

    g_gfx->endWrite();
    lastUpscaleUs = upAccUs;
    lastQspiUs = qspiAccUs;
    return;
  }

  // Fallback: full-frame PSRAM 2x nearest-neighbor buffer push
  uint32_t t0 = micros();
  for (int y = 0; y < AMOLED_HEIGHT; ++y) {
    const uint16_t* sRow = src + y * AMOLED_WIDTH;
    uint16_t* dRow0 = panelBuffer_ + (y * 2) * PANEL_WIDTH;
    uint16_t* dRow1 = dRow0 + PANEL_WIDTH;
    uint32_t* dPair = reinterpret_cast<uint32_t*>(dRow0);

    if (flashWhite) {
      memset(dRow0, 0xFF, PANEL_WIDTH * sizeof(uint16_t));
    } else if (inv) {
      for (int x = 0; x < AMOLED_WIDTH; ++x) {
        uint32_t c = static_cast<uint16_t>(~sRow[x]);
        dPair[x] = (c << 16) | c;
      }
    } else {
      for (int x = 0; x < AMOLED_WIDTH; ++x) {
        uint32_t c = sRow[x];
        dPair[x] = (c << 16) | c;
      }
    }
    memcpy(dRow1, dRow0, PANEL_WIDTH * sizeof(uint16_t));
  }
  uint32_t t1 = micros();
  g_gfx->draw16bitRGBBitmap(0, 0, panelBuffer_, PANEL_WIDTH, PANEL_HEIGHT);
  uint32_t t2 = micros();
  lastUpscaleUs = t1 - t0;
  lastQspiUs = t2 - t1;
}

void Waveshare175HAL::pollInputs(CthulhuEngine& engine) {
  const uint32_t now = millis();

  // 1. Capacitive Touch (CST9217): IRQ-driven or active-drag polled at ~60Hz
  if (status_.touchOk) {
    bool shouldReadTouch = g_touchIrq || (touchDown_ && (now - lastTouchPollMs_) >= 12) ||
                           (digitalRead(BoardPins::TP_INT) == LOW);
    if (shouldReadTouch) {
      g_touchIrq = false;
      lastTouchPollMs_ = now;
      const TouchPoints& pts = g_touch.getTouchPoints();
      if (pts.hasPoints()) {
        const TouchPoint& pt = pts.getPoint(0);
        int vx = static_cast<int>(pt.x) / 2;
        int vy = static_cast<int>(pt.y) / 2;
        if (vx < 0) vx = 0;
        if (vx >= AMOLED_WIDTH) vx = AMOLED_WIDTH - 1;
        if (vy < 0) vy = 0;
        if (vy >= AMOLED_HEIGHT) vy = AMOLED_HEIGHT - 1;

        touchReleaseMissCount_ = 0;
        if (!touchDown_) {
          touchDown_ = true;
          lastTouchX_ = vx;
          lastTouchY_ = vy;
          engine.onTouchDown(vx, vy);
        } else if (vx != lastTouchX_ || vy != lastTouchY_) {
          lastTouchX_ = vx;
          lastTouchY_ = vy;
          engine.onTouchMove(vx, vy);
        }
      } else if (touchDown_) {
        touchReleaseMissCount_ += 1;
        if (touchReleaseMissCount_ >= 2) {
          touchDown_ = false;
          touchReleaseMissCount_ = 0;
          engine.onTouchUp(lastTouchX_, lastTouchY_);
        }
      }
    }
  }

  // 2. 6-Axis IMU Shake Detection (QMI8658): rate-limited to 50Hz, linear accel spike > 2.2g
  if (status_.imuOk && (now - lastImuPollMs_) >= 20) {
    lastImuPollMs_ = now;
    if (g_imu.getDataReady()) {
      float ax = 0.0f, ay = 0.0f, az = 0.0f;
      if (g_imu.getAccelerometer(ax, ay, az)) {
        if (imuWarmupSamples_ < 12) {
          if (imuWarmupSamples_ == 0) {
            gravX_ = ax;
            gravY_ = ay;
            gravZ_ = az;
          } else {
            gravX_ += 0.25f * (ax - gravX_);
            gravY_ += 0.25f * (ay - gravY_);
            gravZ_ += 0.25f * (az - gravZ_);
          }
          imuWarmupSamples_++;
        } else {
          // Low-pass filter isolates gravity (~1.0g); residual is linear acceleration
          constexpr float alpha = 0.12f;
          gravX_ += alpha * (ax - gravX_);
          gravY_ += alpha * (ay - gravY_);
          gravZ_ += alpha * (az - gravZ_);

          float lx = ax - gravX_;
          float ly = ay - gravY_;
          float lz = az - gravZ_;
          float linAccelG = sqrtf(lx * lx + ly * ly + lz * lz);
          if (linAccelG > 2.2f && (now - lastShakeMs_) > 650) {
            lastShakeMs_ = now;
            if (Serial && Serial.availableForWrite() >= 48) {
              Serial.printf("[IMU] Shake triggered! linAccel=%.2fg\n", linAccelG);
            }
            engine.triggerImuShake();
          }
        }
      }
    }
  }

  // 3. AXP2101 Power Key + Live Battery Telemetry (poll every 1500ms)
  if (status_.pmuOk) {
    if (now - lastPmuPollMs_ >= 1500) {
      updatePowerTelemetry(engine, false);
    }
  }
}

void Waveshare175HAL::updatePowerTelemetry(CthulhuEngine& engine, bool force) {
  if (!status_.pmuOk) return;
  const uint32_t now = millis();
  if (!force && (now - lastPmuPollMs_) < 1500) return;
  lastPmuPollMs_ = now;

  // Check AXP2101 power button short press
  g_pmu.getIrqStatus();
  if (g_pmu.isPekeyShortPressIrq()) {
    engine.pressPowerButton();
  }
  g_pmu.clearIrqStatus();

  bool vbus = g_pmu.isVbusIn();
  bool battConn = g_pmu.isBatteryConnect();
  bool charging = g_pmu.isCharging() || (vbus && (!battConn || g_pmu.getBatteryPercent() < 100));

  float pct = 100.0f;
  float volts = 4.20f;
  if (battConn) {
    int rawPct = g_pmu.getBatteryPercent();
    uint16_t rawMv = g_pmu.getBattVoltage();
    if (rawMv > 2500) volts = static_cast<float>(rawMv) / 1000.0f;
    if (rawPct >= 0 && rawPct <= 100) {
      pct = static_cast<float>(rawPct);
    } else {
      // Fallback voltage-to-percent curve if gauge isn't calibrated
      pct = (volts - 3.30f) / (4.18f - 3.30f) * 100.0f;
      if (pct < 0.0f) pct = 0.0f;
      if (pct > 100.0f) pct = 100.0f;
    }
  } else {
    // USB-powered without LiPo battery attached
    pct = 100.0f;
    volts = 4.20f;
    charging = vbus;
  }

  engine.setBatteryTelemetry(pct, volts, charging);
}

int Waveshare175HAL::getWallClockMinutes() {
  if (!status_.rtcOk) {
    return (12 * 60 + static_cast<int>((millis() / 60000UL) % 1440UL)) % 1440;
  }
  const uint32_t now = millis();
  if (lastRtcPollMs_ == 0 || (now - lastRtcPollMs_) >= 5000) {
    lastRtcPollMs_ = now;
    RTC_DateTime dt = g_rtc.getDateTime();
    cachedWallClockMin_ = dt.getHour() * 60 + dt.getMinute();

    struct tm t{};
    t.tm_year = dt.getYear() - 1900;
    t.tm_mon = dt.getMonth() - 1;
    t.tm_mday = dt.getDay();
    t.tm_hour = dt.getHour();
    t.tm_min = dt.getMinute();
    t.tm_sec = dt.getSecond();
    time_t sec = mktime(&t);
    if (sec > 0) {
      cachedEpochMs_ = static_cast<uint64_t>(sec) * 1000ULL;
    }
  }
  return cachedWallClockMin_;
}

uint64_t Waveshare175HAL::getEpochMs() {
  getWallClockMinutes();
  if (cachedEpochMs_ > 0) return cachedEpochMs_;
  return static_cast<uint64_t>(millis());
}

bool Waveshare175HAL::setRtcDateTime(int year, int month, int day, int hour, int minute, int second) {
  if (!status_.rtcOk) return false;
  g_rtc.setDateTime(year, month, day, hour, minute, second);
  lastRtcPollMs_ = 0; // Force refresh on next read
  getWallClockMinutes();
  return true;
}

bool Waveshare175HAL::loadSave(PetSaveData& outData) {
  if (!status_.nvsOk) return false;
  size_t len = g_prefs.getBytesLength("save_v2");
  if (len != sizeof(PetSaveData)) return false;
  size_t read = g_prefs.getBytes("save_v2", &outData, sizeof(PetSaveData));
  return (read == sizeof(PetSaveData)) &&
         (outData.magic == PET_SAVE_MAGIC) &&
         (outData.version == PET_SAVE_VERSION);
}

bool Waveshare175HAL::storeSave(const PetSaveData& data) {
  if (!status_.nvsOk) return false;
  size_t written = g_prefs.putBytes("save_v2", &data, sizeof(PetSaveData));
  return written == sizeof(PetSaveData);
}

bool Waveshare175HAL::clearSave() {
  if (!status_.nvsOk) return false;
  return g_prefs.remove("save_v2");
}
