#include "cthulhu_engine.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>

namespace {

constexpr float PI_F = 3.14159265358979323846f;

static const char* CARE_MENU_ITEMS[5] = {
  "SACRIFICE", "CLEANSE", "SALVE", "TORCHES", "CHANT",
};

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

static const char* WHISPER_TEXTS[] = {
  "THE STARS ALIGN...",
  "YOUR MIND TASTES FRAGILE",
  "I SEE YOU THROUGH THE GLASS",
  "KNEEL BEFORE THE DEEP ONE",
  "PH'NGLUI MGLW'NAFH R'LYEH",
  "THE DARKNESS GROWS HUNGRY",
  "FEED THE SLEEPING GOD",
  "SANITY IS CRACKING...",
  "DO NOT LOOK AWAY...",
};
constexpr int WHISPER_TEXT_COUNT = sizeof(WHISPER_TEXTS) / sizeof(WHISPER_TEXTS[0]);

inline int clampi(int v, int lo, int hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

inline float clampf(float v, float lo, float hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

// Decode next display glyph char (maps UTF-8 middle-dot 0xC2 0xB7 -> 0xB7)
inline char nextGlyphChar(const std::string& s, size_t& i) {
  uint8_t b = static_cast<uint8_t>(s[i]);
  if (b == 0xC2 && i + 1 < s.size() && static_cast<uint8_t>(s[i + 1]) == 0xB7) {
    i += 2;
    return static_cast<char>(0xB7);
  }
  i += 1;
  return static_cast<char>(b);
}

} // namespace

// ============================================================================
// 233x233 RGB565 CIRCULAR AMOLED RENDERING PRIMITIVES
// ============================================================================
void CthulhuEngine::clearBuffer(uint16_t color) {
  if (!framebuffer) return;
  if (color == 0) {
    memset(framebuffer, 0, static_cast<size_t>(AMOLED_WIDTH) * AMOLED_HEIGHT * sizeof(uint16_t));
  } else {
    const int n = AMOLED_WIDTH * AMOLED_HEIGHT;
    for (int i = 0; i < n; ++i) framebuffer[i] = color;
  }
}

bool CthulhuEngine::inCircle(int x, int y) const {
  int dx = x - AMOLED_CENTER;
  int dy = y - AMOLED_CENTER;
  return (dx * dx + dy * dy) <= 13572;
}

void CthulhuEngine::setPixel(int x, int y, uint16_t color) {
  if (!framebuffer) return;
  if (x < 0 || x >= AMOLED_WIDTH || y < 0 || y >= AMOLED_HEIGHT) return;
  if (!inCircle(x, y)) return;
  framebuffer[y * AMOLED_WIDTH + x] = color;
}

void CthulhuEngine::blendPixel(int x, int y, uint16_t color, float alpha, int maxY) {
  if (!framebuffer) return;
  if (x < 0 || x >= AMOLED_WIDTH || y < 0 || y >= maxY || y >= AMOLED_HEIGHT) return;
  if (!inCircle(x, y)) return;
  int idx = y * AMOLED_WIDTH + x;
  uint16_t dst = framebuffer[idx];
  float inv = 1.0f - alpha;
  int r = static_cast<int>(((color >> 11) & 0x1F) * alpha + ((dst >> 11) & 0x1F) * inv + 0.5f);
  int g = static_cast<int>(((color >> 5) & 0x3F) * alpha + ((dst >> 5) & 0x3F) * inv + 0.5f);
  int b = static_cast<int>((color & 0x1F) * alpha + (dst & 0x1F) * inv + 0.5f);
  framebuffer[idx] = static_cast<uint16_t>(((r & 0x1F) << 11) | ((g & 0x3F) << 5) | (b & 0x1F));
}

void CthulhuEngine::fillTranslucentCircle(
    int cx, int cy, float radius, uint16_t color, float alpha, int maxY) {
  float r2 = radius * radius;
  int ir = static_cast<int>(ceilf(radius));
  for (int dy = -ir; dy <= ir; ++dy) {
    for (int dx = -ir; dx <= ir; ++dx) {
      if (dx * dx + dy * dy <= r2) {
        blendPixel(cx + dx, cy + dy, color, alpha, maxY);
      }
    }
  }
}

void CthulhuEngine::drawTranslucentCircleOutline(
    int cx, int cy, float radius, uint16_t color, float alpha, int maxY) {
  int steps = std::max(28, static_cast<int>(roundf(radius * 7.0f)));
  int lastX = -999, lastY = -999;
  for (int i = 0; i < steps; ++i) {
    float a = (static_cast<float>(i) / static_cast<float>(steps)) * PI_F * 2.0f;
    int px = static_cast<int>(roundf(cx + cosf(a) * radius));
    int py = static_cast<int>(roundf(cy + sinf(a) * radius));
    if (px != lastX || py != lastY) {
      blendPixel(px, py, color, alpha, maxY);
      lastX = px;
      lastY = py;
    }
  }
}

void CthulhuEngine::drawHLine(int x, int y, int len, uint16_t color) {
  for (int i = 0; i < len; ++i) setPixel(x + i, y, color);
}

void CthulhuEngine::drawVLine(int x, int y, int len, uint16_t color) {
  for (int i = 0; i < len; ++i) setPixel(x, y + i, color);
}

void CthulhuEngine::drawLine(int x0, int y0, int x1, int y1, uint16_t color) {
  int dx = abs(x1 - x0);
  int dy = -abs(y1 - y0);
  int sx = (x0 < x1) ? 1 : -1;
  int sy = (y0 < y1) ? 1 : -1;
  int err = dx + dy;
  for (int step = 0; step < 300; ++step) {
    setPixel(x0, y0, color);
    if (x0 == x1 && y0 == y1) break;
    int e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

void CthulhuEngine::drawRect(int x, int y, int w, int h, uint16_t color) {
  drawHLine(x, y, w, color);
  drawHLine(x, y + h - 1, w, color);
  drawVLine(x, y, h, color);
  drawVLine(x + w - 1, y, h, color);
}

void CthulhuEngine::fillRect(int x, int y, int w, int h, uint16_t color) {
  for (int dy = 0; dy < h; ++dy) {
    for (int dx = 0; dx < w; ++dx) setPixel(x + dx, y + dy, color);
  }
}

void CthulhuEngine::fillCircle(int cx, int cy, float radius, uint16_t color) {
  float r2 = radius * radius;
  int ir = static_cast<int>(ceilf(radius));
  for (int dy = -ir; dy <= ir; ++dy) {
    for (int dx = -ir; dx <= ir; ++dx) {
      if (dx * dx + dy * dy <= r2) setPixel(cx + dx, cy + dy, color);
    }
  }
}

void CthulhuEngine::drawCircleOutline(int cx, int cy, float radius, uint16_t color) {
  int steps = std::max(24, static_cast<int>(roundf(radius * 7.0f)));
  for (int i = 0; i < steps; ++i) {
    float a = (static_cast<float>(i) / static_cast<float>(steps)) * PI_F * 2.0f;
    setPixel(static_cast<int>(roundf(cx + cosf(a) * radius)),
             static_cast<int>(roundf(cy + sinf(a) * radius)), color);
  }
}

void CthulhuEngine::drawArc(
    int cx, int cy, float radius, float startRad, float endRad, uint16_t color) {
  int steps = std::max(24, static_cast<int>(ceilf(fabsf(endRad - startRad) * radius * 1.4f)));
  for (int i = 0; i <= steps; ++i) {
    float a = startRad + ((endRad - startRad) * static_cast<float>(i)) / static_cast<float>(steps);
    setPixel(static_cast<int>(roundf(cx + cosf(a) * radius)),
             static_cast<int>(roundf(cy + sinf(a) * radius)), color);
  }
}

void CthulhuEngine::drawColorSprite(
    const ColorSprite& sprite, int x, int y, int scale, float dim) {
  for (int row = 0; row < sprite.height; ++row) {
    const uint8_t* r = sprite.pixels + row * sprite.width;
    for (int col = 0; col < sprite.width; ++col) {
      uint8_t idx = r[col];
      if (idx == 0) continue;
      uint16_t color = (dim < 1.0f) ? scale565(sprite.palette[idx], dim) : sprite.palette[idx];
      if (scale == 1) {
        setPixel(x + col, y + row, color);
      } else {
        for (int sy = 0; sy < scale; ++sy) {
          for (int sx = 0; sx < scale; ++sx) {
            setPixel(x + col * scale + sx, y + row * scale + sy, color);
          }
        }
      }
    }
  }
}

void CthulhuEngine::drawMonoBitmap(
    const MonoBitmap& bmp, int x, int y, uint16_t color, int scale) {
  for (int row = 0; row < bmp.height; ++row) {
    const uint8_t* r = bmp.pixels + row * bmp.width;
    for (int col = 0; col < bmp.width; ++col) {
      if (!r[col]) continue;
      if (scale == 1) setPixel(x + col, y + row, color);
      else fillRect(x + col * scale, y + row * scale, scale, scale, color);
    }
  }
}

int CthulhuEngine::measureTextChars(const std::string& text) const {
  int count = 0;
  size_t i = 0;
  while (i < text.size()) {
    nextGlyphChar(text, i);
    count += 1;
  }
  return count;
}

void CthulhuEngine::drawText5x7(const std::string& text, int x, int y, uint16_t color, int scale) {
  int cx = x;
  size_t i = 0;
  while (i < text.size()) {
    char ch = nextGlyphChar(text, i);
    const uint8_t* glyph = getGlyph5x7(ch);
    for (int col = 0; col < 5; ++col) {
      uint8_t bits = glyph[col];
      for (int row = 0; row < 7; ++row) {
        if ((bits >> row) & 1) {
          if (scale == 1) setPixel(cx + col, y + row, color);
          else fillRect(cx + col * scale, y + row * scale, scale, scale, color);
        }
      }
    }
    cx += 6 * scale;
  }
}

void CthulhuEngine::drawCenteredText5x7(const std::string& text, int y, uint16_t color, int scale) {
  int len = measureTextChars(text);
  int w = (len * 6 - 1) * scale;
  drawText5x7(text, (AMOLED_WIDTH - w) / 2, y, color, scale);
}

void CthulhuEngine::drawText3x5(const std::string& text, int x, int y, uint16_t color) {
  int cx = x;
  size_t i = 0;
  while (i < text.size()) {
    char ch = nextGlyphChar(text, i);
    const uint8_t* glyph = getGlyph3x5(ch);
    for (int row = 0; row < 5; ++row) {
      uint8_t bits = glyph[row];
      for (int col = 0; col < 3; ++col) {
        if ((bits >> (2 - col)) & 1) setPixel(cx + col, y + row, color);
      }
    }
    cx += 4;
  }
}

void CthulhuEngine::drawCenteredText3x5(const std::string& text, int y, uint16_t color) {
  int len = measureTextChars(text);
  int w = len * 4 - 1;
  drawText3x5(text, (AMOLED_WIDTH - w) / 2, y, color);
}

void CthulhuEngine::drawClippedWhisper(const std::string& text, int x, int y, int minX, int maxX) {
  int cx = x;
  size_t i = 0;
  while (i < text.size()) {
    char ch = nextGlyphChar(text, i);
    const uint8_t* glyph = getGlyph5x7(ch);
    for (int col = 0; col < 5; ++col) {
      int px = cx + col;
      if (px < minX || px > maxX) continue;
      uint8_t bits = glyph[col];
      for (int row = 0; row < 7; ++row) {
        if ((bits >> row) & 1) setPixel(px, y + row, COL::CRIMSON_HOT);
      }
    }
    cx += 6;
  }
}

// ----------------------------------------------------------------------------
// MASTER FRAME RENDER DISPATCHER
// ----------------------------------------------------------------------------
void CthulhuEngine::render() {
  clearBuffer(COL::BLACK);

  if (mode == GameMode::POWERED_OFF) { renderPoweredOff(); return; }
  if (mode == GameMode::POWERING_OFF) { renderPoweringOff(); return; }
  if (mode == GameMode::BOOTING) { renderBooting(); return; }
  if (mode == GameMode::INTRO_SPLASH) { renderIntroSplash(); return; }
  if (mode == GameMode::START_SCREEN) {
    renderStartScreen();
    renderBannerOverlay(46);
    return;
  }
  if (mode == GameMode::JUMPSCARE) { renderJumpscare(); return; }
  if (mode == GameMode::EYE_TAKEOVER) { renderEyeTakeover(); return; }
  if (mode == GameMode::DOOM_TOME) {
    renderDoomDefense();
    renderBannerOverlay(24);
    return;
  }
  if (mode == GameMode::GAME_OVER) { renderGameOver(); return; }
  if (mode == GameMode::ASCENSION) { renderAscension(); return; }

  if (torchesOff) {
    static const int starCoords[8][2] = {
      {44, 62}, {186, 68}, {62, 134}, {174, 130}, {92, 52}, {148, 56}, {34, 108}, {198, 104},
    };
    for (int i = 0; i < 8; ++i) {
      bool twinkle = ((static_cast<int>(elapsedMs / 450.0) + i) % 3) == 0;
      setPixel(starCoords[i][0], starCoords[i][1], twinkle ? COL::GOLD : COL::PURPLE_GLOW);
    }
  }

  uint16_t ringCol = (sanity < 35.0f) ? COL::CRIMSON_DARK
                   : (torchesOff ? COL::PURPLE_DARK : COL::ABYSS_DARK);
  drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, ringCol);

  renderCurvedStatusBar();

  switch (mode) {
    case GameMode::HOME:
    case GameMode::FEED_ANIM:
      renderHome();
      break;
    case GameMode::SACRIFICE_MENU:
      renderSacrificeMenu();
      break;
    case GameMode::CHANT:
      renderChant();
      break;
    case GameMode::LEDGER:
      renderLedger();
      break;
    default:
      break;
  }

  if (tentacleLevel > 3.0f && mode == GameMode::HOME) {
    renderRadialTentacles();
  }

  if (cleanseWaveMs > 0.0f) {
    float frac = 1.0f - cleanseWaveMs / 600.0f;
    int waveX = static_cast<int>(frac * AMOLED_WIDTH);
    for (int w = 0; w < 12; ++w) {
      uint16_t col = (w < 4) ? COL::ABYSS_MINT : (w < 8 ? COL::CYAN_GLOW : COL::PURPLE_GLOW);
      drawVLine(waveX - w, 46, 118, col);
    }
  }

  renderParticlesAndTrails();

  if (hexWarningMs > 0.0f && (static_cast<int>(elapsedMs / 150.0) % 2 == 0)) {
    fillRect(54, 102, 125, 22, COL::BLACK);
    drawRect(54, 102, 125, 22, COL::CRIMSON_HOT);
    drawCenteredText5x7("! HEX: L <-> R !", 109, COL::CRIMSON_HOT);
  }

  renderBannerOverlay(46);
}

void CthulhuEngine::renderBannerOverlay(int y) {
  if (bannerTimerMs <= 0.0f) return;
  int chars = measureTextChars(bannerText);
  int textW = std::min(180, chars * 6 + 10);
  int bx = (AMOLED_WIDTH - textW) / 2;
  fillRect(bx, y, textW, 13, COL::BLACK);
  drawRect(bx, y, textW, 13, bannerColor);
  drawCenteredText5x7(bannerText, y + 3, bannerColor);
}

void CthulhuEngine::renderCurvedStatusBar() {
  drawArc(AMOLED_CENTER, AMOLED_CENTER, 108, -PI_F * 0.78f, -PI_F * 0.22f,
          sanity < 45.0f ? COL::CRIMSON_DARK : COL::ABYSS_DARK);

  uint16_t sanCol = (sanity <= 25.0f) ? COL::CRIMSON_HOT
                  : (sanity <= 55.0f ? COL::GOLD : COL::ABYSS_MINT);
  drawMonoBitmap(ICON_SANITY, 46, 30, COL::PURPLE_GLOW);
  char buf[16];
  snprintf(buf, sizeof(buf), "%d%%", static_cast<int>(roundf(sanity)));
  drawText3x5(buf, 56, 31, sanCol);

  int filledPips = static_cast<int>(ceilf((hunger / 100.0f) * 4.0f));
  for (int i = 0; i < 4; ++i) {
    int px = 98 + i * 9;
    if (i < filledPips) {
      drawMonoBitmap(ICON_HUNGER_FULL, px, 13, hunger <= 25.0f ? COL::CRIMSON_HOT : COL::GOLD);
    } else {
      drawMonoBitmap(ICON_HUNGER_EMPTY, px, 13, COL::SLATE_MID);
    }
  }

  renderBatteryIcon(108, 27);

  drawMonoBitmap(ICON_DAYS, 152, 30, COL::GOLD);
  snprintf(buf, sizeof(buf), "%s G%d", getShortStageName(), generation);
  drawText3x5(buf, 161, 31, COL::BONE);
}

void CthulhuEngine::renderBatteryIcon(int x, int y) {
  float pct = clampf(batteryPct, 0.0f, 100.0f);
  bool isLow = (!isCharging && pct <= 20.0f);
  bool lowPulse = isLow && (static_cast<int>(elapsedMs / 320.0) % 2 == 0);
  uint16_t frameCol = isCharging ? COL::CYAN_GLOW
                    : (isLow ? (lowPulse ? COL::CRIMSON_HOT : COL::ORANGE) : COL::SLATE_LIGHT);

  fillRect(x, y, 15, 8, COL::BLACK);
  drawRect(x, y, 15, 8, frameCol);
  fillRect(x + 15, y + 2, 2, 4, frameCol);

  const int innerMax = 11;
  int fillW = static_cast<int>(roundf((pct / 100.0f) * innerMax));
  if (isCharging && pct < 99.5f) {
    int sweep = static_cast<int>(elapsedMs / 280.0) % 4;
    fillW = std::min(innerMax, std::max(2, fillW + sweep));
  } else if (pct > 0.0f && fillW == 0) {
    fillW = 1;
  }

  uint16_t fillCol = isCharging
                         ? (pct >= 99.5f ? COL::ABYSS_MINT : COL::CYAN_GLOW)
                         : (pct <= 20.0f ? COL::CRIMSON_HOT : (pct <= 45.0f ? COL::GOLD : COL::ABYSS_MINT));

  if (fillW > 0) fillRect(x + 2, y + 2, fillW, 4, fillCol);

  if (isCharging) {
    setPixel(x + 8, y + 1, COL::WHITE);
    setPixel(x + 7, y + 2, COL::WHITE);
    setPixel(x + 6, y + 3, COL::WHITE);
    setPixel(x + 7, y + 3, COL::WHITE);
    setPixel(x + 8, y + 3, COL::WHITE);
    setPixel(x + 7, y + 4, COL::WHITE);
    setPixel(x + 6, y + 5, COL::WHITE);
  } else if (isLow) {
    drawVLine(x + 19, y + 1, 4, lowPulse ? COL::CRIMSON_HOT : COL::GOLD);
    setPixel(x + 19, y + 6, lowPulse ? COL::CRIMSON_HOT : COL::GOLD);
  }
}

void CthulhuEngine::renderPoweredOff() {
  if (offScreenPeekMs <= 0.0f || offScreenPeekMode == OffScreenPeekMode::NONE) return;

  int pct = static_cast<int>(roundf(batteryPct));
  const int bx = 84, by = 92, bw = 62, bh = 28;

  if (offScreenPeekMode == OffScreenPeekMode::CHARGING) {
    bool full = (pct >= 100);
    uint16_t col = full ? COL::ABYSS_MINT : COL::CYAN_GLOW;
    drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 112, COL::ABYSS_DARK);
    drawRect(bx, by, bw, bh, col);
    drawRect(bx + 1, by + 1, bw - 2, bh - 2, COL::SLATE_DARK);
    fillRect(bx + bw, by + 8, 5, 12, col);
    int innerMax = bw - 8;
    int fillW = std::max(full ? innerMax : 3, static_cast<int>(roundf((pct / 100.0f) * innerMax)));
    fillRect(bx + 4, by + 4, fillW, bh - 8, col);

    char buf[40];
    if (full) snprintf(buf, sizeof(buf), "CHARGED 100%%");
    else snprintf(buf, sizeof(buf), "CHARGING %d%%", pct);
    drawCenteredText5x7(buf, 132, col);
    snprintf(buf, sizeof(buf), "%.2fV \xC2\xB7 %s", getBatteryVoltage(),
             hasInProgressPet ? "PET IN STASIS" : "POWERED OFF");
    drawCenteredText3x5(buf, 146, COL::SLATE_LIGHT);
    return;
  }

  drawRect(bx, by, bw, bh, COL::CRIMSON_HOT);
  fillRect(bx + bw, by + 8, 5, 12, COL::CRIMSON_HOT);
  drawLine(bx + 10, by + bh - 5, bx + bw - 10, by + 4, COL::CRIMSON_HOT);
  drawCenteredText5x7("0% \xC2\xB7 PLUG USB-C", 132, COL::CRIMSON_HOT);
  drawCenteredText3x5("STATUS SAVED IN STASIS", 146, COL::SLATE_LIGHT);
}

void CthulhuEngine::renderPoweringOff() {
  bool isLow = (shutdownReason == ShutdownReason::LOW_BATTERY);
  uint16_t accent = isLow ? COL::CRIMSON_HOT : COL::PURPLE_GLOW;
  drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 112, isLow ? COL::CRIMSON_DARK : COL::PURPLE_DARK);
  renderBatteryIcon(108, 76);
  drawCenteredText5x7(isLow ? "LOW BATTERY" : "POWERING OFF", 96, accent);
  drawCenteredText3x5("STATUS SAVED", 112, COL::ABYSS_MINT);
  drawCenteredText3x5(hasInProgressPet ? "PET PAUSED IN STASIS" : "SEE YOU SOON, KEEPER",
                      124, COL::SLATE_LIGHT);
}

void CthulhuEngine::renderBooting() {
  float frac = clampf(bootTimerMs / 650.0f, 0.0f, 1.0f);
  int outerR = static_cast<int>(roundf(18.0f + frac * 95.0f));
  int innerR = static_cast<int>(roundf(10.0f + frac * 42.0f));
  drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, outerR, COL::ABYSS_DARK);
  drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, innerR, COL::PURPLE_MID);
  if (frac > 0.2f) {
    drawCenteredText5x7("POCKET CTHULHU", 102, COL::ABYSS_MINT);
    drawCenteredText3x5(hasInProgressPet ? "AWAKENING COMPANION..." : "AWAKENING ALTAR...",
                        118, COL::PURPLE_GLOW);
  }
}

void CthulhuEngine::renderIntroSplash() {
  bool pulse = (static_cast<int>(elapsedMs / 420.0) % 2) == 0;

  if (introSlide == 0) {
    drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, COL::ABYSS_DARK);
    drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 108, COL::PURPLE_DARK);
    drawArc(AMOLED_CENTER, AMOLED_CENTER, 102, -PI_F * 0.82f, -PI_F * 0.18f, COL::GOLD_DARK);
    drawArc(AMOLED_CENTER, AMOLED_CENTER, 102, PI_F * 0.18f, PI_F * 0.82f, COL::ABYSS_MID);

    static const int stars[8][2] = {
      {36, 78}, {196, 78}, {28, 122}, {204, 122}, {48, 166}, {184, 166}, {76, 36}, {156, 36},
    };
    for (int i = 0; i < 8; ++i) {
      bool lit = ((static_cast<int>(elapsedMs / 380.0) + i) % 3) == 0;
      setPixel(stars[i][0], stars[i][1], lit ? COL::GOLD : COL::PURPLE_GLOW);
    }

    renderBatteryIcon(108, 16);

    drawCircleOutline(AMOLED_CENTER, 66, 26, pulse ? COL::ABYSS_MID : COL::PURPLE_MID);
    drawCircleOutline(AMOLED_CENTER, 66, 21, COL::ABYSS_DARK);
    int bob = static_cast<int>(elapsedMs / 460.0) % 2;
    const ColorSprite& crest = pulse ? CTHULHU_IDLE_1 : CTHULHU_IDLE_2;
    drawColorSprite(crest, AMOLED_CENTER - crest.width, 66 - crest.height + bob, 2);
    drawMonoBitmap(RUNE_A, 54, 58, pulse ? COL::GOLD : COL::PURPLE_GLOW);
    drawMonoBitmap(RUNE_C, 166, 58, pulse ? COL::GOLD : COL::PURPLE_GLOW);

    drawCenteredText5x7("CUSTOM", 102, COL::GOLD);
    drawCenteredText5x7("POCKET", 114, COL::PURPLE_GLOW);
    drawCenteredText5x7("CTHULHU", 129, COL::ABYSS_DARK, 2);
    drawText5x7("CTHULHU", (AMOLED_WIDTH - 82) / 2, 128, COL::ABYSS_MINT, 2);

    drawHLine(62, 152, 109, COL::GOLD_DARK);
    fillRect(AMOLED_CENTER - 2, 150, 5, 5, COL::GOLD);
    setPixel(AMOLED_CENTER, 152, COL::WHITE);
  } else if (introSlide == 1) {
    drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, COL::PURPLE_DARK);
    drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 107, pulse ? COL::GOLD_DARK : COL::CRIMSON_DARK);

    static const int stars[8][2] = {
      {44, 66}, {188, 66}, {34, 116}, {198, 116}, {56, 166}, {176, 166}, {84, 34}, {148, 34},
    };
    for (int i = 0; i < 8; ++i) {
      bool lit = ((static_cast<int>(elapsedMs / 420.0) + i) % 3) == 0;
      setPixel(stars[i][0], stars[i][1], lit ? COL::GOLD : COL::CRIMSON_HOT);
    }

    int heartBob = static_cast<int>(elapsedMs / 440.0) % 2;
    drawMonoBitmap(ICON_HEART_SMALL, AMOLED_CENTER - 9, 44 + heartBob,
                   pulse ? COL::CRIMSON_HOT : COL::CRIMSON, 2);

    drawCenteredText5x7("DESIGNED WITH", 76, COL::BONE);
    drawCenteredText5x7("LOVE", 93, COL::CRIMSON_HOT);
    drawMonoBitmap(ICON_HEART_SMALL, 84, 92, COL::GOLD, 1);
    drawMonoBitmap(ICON_HEART_SMALL, 140, 92, COL::GOLD, 1);
    drawCenteredText5x7("JUST FOR YOU,", 110, COL::BONE);

    drawHLine(72, 125, 89, COL::GOLD_DARK);
    drawCenteredText5x7("BY AMANDA", 135, COL::GOLD);
    drawHLine(86, 146, 61, COL::CRIMSON_DARK);
  } else {
    bool smiling = (introSlideElapsedMs >= 950.0f);
    const int medY = 100;
    drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, COL::PURPLE_DARK);
    drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 108, smiling ? COL::GOLD_DARK : COL::VOID);

    static const int outerStars[6][2] = {
      {62, 34}, {170, 34}, {32, 92}, {200, 92}, {44, 152}, {188, 152},
    };
    for (int i = 0; i < 6; ++i) {
      bool lit = ((static_cast<int>(elapsedMs / 440.0) + i) % 3) == 0;
      setPixel(outerStars[i][0], outerStars[i][1], lit ? COL::GOLD : COL::PURPLE_GLOW);
    }

    const ColorSprite& portrait = smiling ? AMANDA_PORTRAIT_SMILE : AMANDA_PORTRAIT_CALM;
    drawColorSprite(portrait, AMOLED_CENTER - portrait.width / 2, medY - portrait.height / 2, 1);

    drawCircleOutline(AMOLED_CENTER, medY, 50, smiling ? COL::GOLD : COL::GOLD_DARK);
    drawCircleOutline(AMOLED_CENTER, medY, 52, (smiling && pulse) ? COL::CRIMSON_HOT : COL::PURPLE_MID);
    if (smiling) {
      drawArc(AMOLED_CENTER, medY, 56, -PI_F * 0.78f, -PI_F * 0.22f, COL::GOLD_DARK);
      drawArc(AMOLED_CENTER, medY, 56, PI_F * 0.22f, PI_F * 0.78f, COL::GOLD_DARK);
    }

    if (smiling) {
      int floatY = static_cast<int>(roundf(sinf((introSlideElapsedMs - 950.0f) / 360.0f) * 3.0f));
      drawMonoBitmap(ICON_HEART_SMALL, 41, 66 + floatY, COL::CRIMSON_HOT, 1);
      drawMonoBitmap(ICON_HEART_SMALL, 183, 62 - floatY, COL::CRIMSON_HOT, 1);
      drawMonoBitmap(ICON_HEART_SMALL, 45, 130 - floatY, COL::GOLD, 1);
      drawMonoBitmap(ICON_HEART_SMALL, 179, 132 + floatY, COL::GOLD, 1);

      uint16_t sparkCol = pulse ? COL::WHITE : COL::GOLD;
      static const int sparks[4][2] = {{72, 42}, {160, 42}, {182, 98}, {50, 102}};
      for (int i = 0; i < 4; ++i) {
        int sx = sparks[i][0], sy = sparks[i][1];
        uint16_t c = ((i + (pulse ? 0 : 1)) % 2 == 0) ? sparkCol : COL::GOLD_DARK;
        setPixel(sx, sy, c);
        setPixel(sx - 1, sy, c);
        setPixel(sx + 1, sy, c);
        setPixel(sx, sy - 1, c);
        setPixel(sx, sy + 1, c);
      }
    }

    drawCenteredText5x7("AMANDA", 164, COL::GOLD);
    if (smiling) {
      drawMonoBitmap(ICON_HEART_SMALL, 82, 163, COL::CRIMSON_HOT, 1);
      drawMonoBitmap(ICON_HEART_SMALL, 142, 163, COL::CRIMSON_HOT, 1);
    }
    renderParticlesAndTrails();
  }

  int dotY = (introSlide == 2) ? 190 : 184;
  for (int i = 0; i < 3; ++i) {
    int dx = AMOLED_CENTER - 12 + i * 12;
    bool active = (i == introSlide);
    fillCircle(dx, dotY, active ? 3.0f : 2.0f, active ? COL::GOLD : COL::SLATE_MID);
  }
  bool hintPulse = (static_cast<int>(introSlideElapsedMs / 650.0f) % 2) == 0;
  drawCenteredText3x5("TAP TO CONTINUE", dotY + 9, hintPulse ? COL::GOLD : COL::SLATE_LIGHT);
}

void CthulhuEngine::renderStartScreen() {
  bool pulse = (static_cast<int>(elapsedMs / 460.0) % 2) == 0;

  static const int stars[8][2] = {
    {42, 62}, {190, 60}, {32, 116}, {200, 112}, {54, 174}, {178, 174}, {84, 34}, {150, 34},
  };
  for (int i = 0; i < 8; ++i) {
    bool lit = ((static_cast<int>(elapsedMs / 520.0) + i) % 3) == 0;
    setPixel(stars[i][0], stars[i][1], lit ? COL::GOLD : COL::PURPLE_MID);
  }

  drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, COL::ABYSS_DARK);
  drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 108, pulse ? COL::PURPLE_DARK : COL::VOID);

  renderBatteryIcon(108, 16);

  drawCenteredText5x7("POCKET", 33, COL::PURPLE_GLOW);
  drawCenteredText5x7("CTHULHU", 45, COL::ABYSS_DARK, 2);
  drawText5x7("CTHULHU", (AMOLED_WIDTH - 82) / 2, 44, COL::ABYSS_MINT, 2);

  drawCircleOutline(AMOLED_CENTER, 104, 29, COL::PURPLE_DARK);
  drawCircleOutline(AMOLED_CENTER, 104, 23, COL::ABYSS_DARK);
  int eggBob = static_cast<int>(elapsedMs / 520.0) % 2;
  const ColorSprite& eggSprite = ((static_cast<int>(elapsedMs / 1800.0) % 4) == 3)
                                     ? SPRITE_EGG_CRACK
                                     : SPRITE_EGG_1;
  int ew = eggSprite.width * 3;
  int eh = eggSprite.height * 3;
  drawColorSprite(eggSprite, AMOLED_CENTER - (ew >> 1), 104 - (eh >> 1) + eggBob, 3);

  const int bx = 56, by = 148, bw = 121, bh = 28;
  fillRect(bx, by, bw, bh, COL::ABYSS_DARK);
  drawRect(bx, by, bw, bh, pulse ? COL::ABYSS_MINT : COL::ABYSS_BRIGHT);
  drawHLine(bx + 2, by + 2, bw - 4, COL::ABYSS_MID);
  uint16_t pipCol = pulse ? COL::GOLD : COL::PURPLE_GLOW;
  fillRect(bx + 4, by + 4, 2, 2, pipCol);
  fillRect(bx + bw - 6, by + 4, 2, 2, pipCol);
  fillRect(bx + 4, by + bh - 6, 2, 2, pipCol);
  fillRect(bx + bw - 6, by + bh - 6, 2, 2, pipCol);
  drawCenteredText5x7("NEW EGG", by + 11, COL::WHITE);

  drawCenteredText3x5("TAP TO AWAKEN", 186, COL::SLATE_LIGHT);
}

void CthulhuEngine::getActivePetSprite(const ColorSprite*& outSprite, int& outScale) const {
  bool sleeping = isSleeping();
  int f = static_cast<int>(elapsedMs / (sanity < 50.0f ? 280.0 : 540.0)) % 2;
  outScale = 3;

  if (stage == LifeStage::EGG) {
    double dur = std::max(1.0, getCurrentStageDurationMs());
    bool cracking = (stageElapsedMs / dur > 0.65) || (pokeFlashMs > 0.0f);
    outSprite = (cracking && f == 1) ? &SPRITE_EGG_CRACK : &SPRITE_EGG_1;
    return;
  }
  if (stage == LifeStage::BABY) {
    outSprite = sleeping ? &SPRITE_BABY_SLEEP : (f == 0 ? &SPRITE_BABY_1 : &SPRITE_BABY_2);
    return;
  }
  if (stage == LifeStage::CHILD) {
    outSprite = sleeping ? &SPRITE_CHILD_SLEEP : (f == 0 ? &SPRITE_CHILD_1 : &SPRITE_CHILD_2);
    return;
  }
  if (stage == LifeStage::TEEN) {
    if (sleeping) { outSprite = &SPRITE_TEEN_SLEEP; return; }
    if (sanity < 40.0f) { outSprite = (f == 0) ? &CTHULHU_STARE_1 : &CTHULHU_STARE_2; return; }
    outSprite = (f == 0) ? &SPRITE_TEEN_1 : &SPRITE_TEEN_2;
    return;
  }
  if (stage == LifeStage::ELDER) {
    outSprite = sleeping ? &SPRITE_ELDER_SLEEP : (f == 0 ? &SPRITE_ELDER_1 : &SPRITE_ELDER_2);
    return;
  }
  if (sleeping) {
    if (adultForm == AdultForm::ASTRAL_DREAMER) { outSprite = &SPRITE_ADULT_DREAMER_SLEEP; return; }
    if (adultForm == AdultForm::SHOGGOTH_LORD) { outSprite = &SPRITE_ADULT_SHOGGOTH_SLEEP; return; }
    outSprite = &CTHULHU_SLEEP;
    return;
  }
  if (sanity < 45.0f) {
    outSprite = (f == 0) ? &CTHULHU_STARE_1 : &CTHULHU_STARE_2;
    return;
  }
  if (adultForm == AdultForm::ASTRAL_DREAMER) {
    outSprite = (f == 0) ? &SPRITE_ADULT_DREAMER_1 : &SPRITE_ADULT_DREAMER_2;
    return;
  }
  if (adultForm == AdultForm::SHOGGOTH_LORD) {
    outSprite = (f == 0) ? &SPRITE_ADULT_SHOGGOTH_1 : &SPRITE_ADULT_SHOGGOTH_2;
    return;
  }
  outSprite = (f == 0) ? &CTHULHU_IDLE_1 : &CTHULHU_IDLE_2;
}

void CthulhuEngine::renderHome() {
  bool sleeping = isSleeping();
  bool mad = (sanity < 50.0f && stage != LifeStage::EGG && !sleeping);

  uint16_t auraCol = (evolveFlashMs > 0.0f) ? COL::GOLD
                   : mad ? COL::CRIMSON_DARK
                   : sleeping ? COL::NIGHT_SKY : COL::ABYSS_DARK;
  drawCircleOutline(AMOLED_CENTER, 102, 42, auraCol);

  int roamX = (stage == LifeStage::EGG || sleeping || mode == GameMode::FEED_ANIM)
                  ? 0
                  : static_cast<int>(roundf(sinf(static_cast<float>(elapsedMs / 2400.0)) * 10.0f));
  int wobbleX = 0;
  if (!sleeping && (pokeFlashMs > 0.0f || (stage == LifeStage::EGG && (static_cast<int>(elapsedMs / 220.0) % 5 == 0)))) {
    wobbleX = (static_cast<int>(elapsedMs / 55.0) % 2 == 0) ? -2 : 2;
  }
  int bobY = sleeping ? 0 : (static_cast<int>(elapsedMs / 480.0) % 2);

  const ColorSprite* sprite = nullptr;
  int scale = 3;
  getActivePetSprite(sprite, scale);
  int w = sprite->width * scale;
  int h = sprite->height * scale;
  int drawX = AMOLED_CENTER - (w >> 1) + roamX + wobbleX;
  int baseY = sleeping ? 104 : 102;
  int drawY = baseY - (h >> 1) + bobY;

  if (sleeping) {
    fillRect(AMOLED_CENTER - 26, 128, 52, 4, COL::NIGHT_SKY);
    fillRect(AMOLED_CENTER - 20, 132, 40, 2, COL::VOID);
  }

  drawColorSprite(*sprite, drawX, drawY, scale, torchesOff ? 0.55f : 1.0f);

  if (mode == GameMode::FEED_ANIM) {
    const ColorSprite& foodSprite = (feedItemType == FeedItemType::MEAL) ? SPRITE_HUMAN_HEART : SPRITE_RELIC;
    int biteStep = static_cast<int>((1150.0f - feedAnimTimerMs) / 280.0f);
    if (biteStep < 3) drawColorSprite(foodSprite, AMOLED_CENTER + 16 - biteStep * 6, 98, 2);
  }

  if (isNight && stage != LifeStage::EGG) {
    int zFloat = static_cast<int>(elapsedMs / 400.0) % 4;
    uint16_t zCol = sleeping ? COL::PURPLE_GLOW : COL::GOLD;
    drawText5x7("Z", AMOLED_CENTER + 34, 72 - zFloat * 2, zCol);
    drawText3x5("Z", AMOLED_CENTER + 43, 64 - zFloat * 2, zCol);
    if (!sleeping) drawCenteredText3x5("SLEEPY! TURN TORCHES OFF", 143, COL::GOLD);
  }

  if (blightLevel > 0 && stage != LifeStage::EGG) {
    int pulse = static_cast<int>(elapsedMs / 320.0) % 2;
    drawColorSprite(SPRITE_BLIGHT, AMOLED_CENTER - 48, 72 + pulse * 2, 2);
    if (blightLevel >= 2) drawColorSprite(SPRITE_BLIGHT, AMOLED_CENTER + 32, 74 - pulse * 2, 2);
  }

  for (int i = 0; i < ectoplasmCount; ++i) {
    const EctoplasmSpot& spot = ECTOPLASM_SLOTS[i];
    int squish = (static_cast<int>(elapsedMs / 450.0) + i) % 2;
    drawColorSprite(SPRITE_ECTOPLASM, spot.x - 10, spot.y - 8 + squish, 2, torchesOff ? 0.5f : 1.0f);
  }

  if (stage == LifeStage::EGG) {
    float frac = clampf(static_cast<float>(stageElapsedMs / std::max(1.0, getCurrentStageDurationMs())), 0.0f, 1.0f);
    drawCenteredText5x7("ABYSSAL EGG", 148, COL::PURPLE_GLOW);
    drawRect(64, 162, 105, 9, COL::ABYSS_BRIGHT);
    fillRect(66, 164, static_cast<int>(roundf(101.0f * frac)), 5, COL::ABYSS_MINT);
    drawCenteredText3x5("TAP / SHAKE TO HATCH", 178, COL::BONE);
    return;
  }

  if (mad) {
    fillRect(28, 141, 177, 11, COL::VOID);
    drawHLine(32, 141, 169, COL::CRIMSON_DARK);
    drawHLine(32, 151, 169, COL::CRIMSON_DARK);
    drawClippedWhisper(WHISPER_TEXTS[whisperIndex % WHISPER_TEXT_COUNT],
                       static_cast<int>(whisperScrollX), 143, 32, 200);
  } else if (!isNight || sleeping) {
    std::string rawLabel;
    if (menuIndex == 3) rawLabel = torchesOff ? "TORCHES: OFF" : "TORCHES: ON";
    else if (menuIndex == 4 && chantLockoutMs > 0.0) rawLabel = "CHANT " + formatLockoutMMSS(chantLockoutMs);
    else rawLabel = CARE_MENU_ITEMS[menuIndex];
    std::string label = formatMenuLabel(rawLabel);
    uint16_t labelCol = (menuIndex == 4 && chantLockoutMs > 0.0)
                            ? COL::CRIMSON_HOT
                            : (sleeping ? COL::PURPLE_GLOW : COL::ABYSS_MINT);
    drawCenteredText5x7(label, 145, labelCol);
  }

  drawArc(AMOLED_CENTER, AMOLED_CENTER, 108, PI_F * 0.16f, PI_F * 0.84f, COL::ABYSS_DARK);

  static const ColorSprite* icons[5] = {
    &MENU_ICON_SACRIFICE, &MENU_ICON_CLEANSE, &MENU_ICON_MEDICINE, &MENU_ICON_TORCH, &MENU_ICON_CHANT,
  };

  for (int i = 0; i < 5; ++i) {
    const ArcPos& pos = CARE_ARC_POSITIONS[i];
    bool selected = (i == menuIndex);
    bool chantLocked = (i == 4 && chantLockoutMs > 0.0);
    bool urgent = (i == 0 && hunger <= 25.0f) ||
                  (i == 1 && (ectoplasmCount > 0 || tentacleLevel > 30.0f)) ||
                  (i == 2 && blightLevel > 0) ||
                  (i == 3 && isNight && !torchesOff);

    bool pulse = (static_cast<int>(elapsedMs / 350.0) % 2) == 0;
    uint16_t ringColor = chantLocked ? COL::CRIMSON_DARK
                       : selected ? COL::ABYSS_MINT
                       : (urgent && pulse) ? COL::CRIMSON_HOT : COL::ABYSS_DARK;

    fillCircle(pos.x, pos.y, static_cast<float>(pos.r), selected ? COL::PURPLE_DARK : COL::VOID);
    drawCircleOutline(pos.x, pos.y, static_cast<float>(pos.r), ringColor);
    if (selected) {
      drawCircleOutline(pos.x, pos.y, static_cast<float>(pos.r + 2),
                        chantLocked ? COL::CRIMSON_HOT : COL::PURPLE_GLOW);
    }
    float dimIcon = ((i == 3 && torchesOff) || chantLocked) ? 0.35f : 1.0f;
    drawColorSprite(*icons[i], pos.x - 11, pos.y - 11, 2, dimIcon);
    if (chantLocked) {
      drawLine(pos.x - 8, pos.y - 8, pos.x + 8, pos.y + 8, COL::CRIMSON_HOT);
      drawLine(pos.x + 8, pos.y - 8, pos.x - 8, pos.y + 8, COL::CRIMSON_HOT);
    }
  }
}

void CthulhuEngine::renderSacrificeMenu() {
  drawCenteredText5x7(formatMenuLabel("SACRIFICE FEED"), 54, COL::CRIMSON_HOT);

  struct Opt { int idx; int x; int y; const ColorSprite* sprite; const char* title; const char* sub; uint16_t col; };
  static const Opt options[2] = {
    {0, 76, 108, &SPRITE_HUMAN_HEART, "MEAL: HUMAN HEART", "+40% HUNGER \xC2\xB7 SAFE MEAL", COL::CRIMSON_HOT},
    {1, 156, 108, &SPRITE_RELIC, "SNACK: RELIC", "+15% HNG +12% SAN \xC2\xB7 4X BLIGHT", COL::GOLD},
  };

  for (const auto& o : options) {
    bool active = (o.idx == sacrificeChoice);
    fillCircle(o.x, o.y, active ? 27.0f : 22.0f, active ? COL::PURPLE_DARK : COL::VOID);
    drawCircleOutline(o.x, o.y, active ? 27.0f : 22.0f, active ? o.col : COL::ABYSS_DARK);
    if (active) drawCircleOutline(o.x, o.y, 29.0f, COL::CRIMSON);
    drawColorSprite(*o.sprite, o.x - 16, o.y - 16, 2);
  }

  const Opt& sel = options[sacrificeChoice];
  drawCenteredText5x7(sel.title, 142, sel.col);
  drawCenteredText3x5(sel.sub, 153, COL::ABYSS_MINT);

  fillRect(64, 163, 105, 16, COL::CRIMSON_DARK);
  drawRect(64, 163, 105, 16, COL::CRIMSON_HOT);
  drawCenteredText5x7("TAP TO FEED", 168, COL::BONE);
  drawCenteredText3x5("TAP HERE: BACK", 192, COL::SLATE_LIGHT);
}

void CthulhuEngine::renderChant() {
  uint16_t bankColor = (chantBankedSanity > 0) ? COL::GOLD : COL::SLATE_LIGHT;
  char buf[40];
  snprintf(buf, sizeof(buf), "RND %d \xC2\xB7 BANK +%d SAN", chantRound, chantBankedSanity);
  drawCenteredText3x5(buf, 44, bankColor);

  const int barX = 54, barY = 52, barW = 125, innerW = barW - 4;
  int baseW = static_cast<int>(roundf(innerW * (std::min(100.0f, sanity) / 100.0f)));
  int gainW = std::min(innerW - baseW, static_cast<int>(roundf(innerW * (chantBankedSanity / 100.0f))));
  bool pulse = (static_cast<int>(elapsedMs / 240.0) % 2) == 0;

  fillRect(barX, barY, barW, 8, COL::VOID);
  drawRect(barX, barY, barW, 8, chantBankedSanity > 0 ? COL::GOLD : COL::PURPLE_MID);
  if (baseW > 0) fillRect(barX + 2, barY + 2, baseW, 4, COL::ABYSS_MID);
  if (gainW > 0) fillRect(barX + 2 + baseW, barY + 2, gainW, 4, pulse ? COL::ABYSS_MINT : COL::GOLD);

  if (chantPhase == ChantPhase::DECISION) {
    snprintf(buf, sizeof(buf), "ROUND %d CLEARED!", chantRound);
    drawCenteredText5x7(buf, 67, COL::GOLD);
    snprintf(buf, sizeof(buf), "NEXT: %d RUNES \xC2\xB7 FASTER", static_cast<int>(chantSeq.size()) + 1);
    drawCenteredText3x5(buf, 79, COL::PURPLE_GLOW);

    fillRect(34, 98, 78, 50, COL::ABYSS_DARK);
    drawRect(34, 98, 78, 50, COL::ABYSS_MINT);
    drawText5x7("CLAIM", 58, 106, COL::ABYSS_MINT);
    snprintf(buf, sizeof(buf), "+%d SAN", chantBankedSanity);
    drawText5x7(buf, 49, 119, COL::WHITE);
    drawText3x5("LEAVE SAFE", 53, 134, COL::ABYSS_BRIGHT);

    fillRect(121, 98, 78, 50, COL::PURPLE_DARK);
    drawRect(121, 98, 78, 50, COL::GOLD);
    drawText5x7("CONTINUE", 136, 106, COL::GOLD);
    snprintf(buf, sizeof(buf), "ROUND %d", chantRound + 1);
    drawText5x7(buf, 136, 119, COL::WHITE);
    drawText3x5("+6 MORE SAN", 138, 134, COL::PURPLE_GLOW);

    drawCenteredText3x5("MISS = LOSE BANK & -15 SAN", 162, COL::CRIMSON_HOT);
    drawCenteredText3x5(pacingMode == PacingMode::REALTIME ? "AND 5 MIN LOCKOUT" : "AND 30S TEST LOCKOUT",
                        173, COL::SLATE_LIGHT);
    return;
  }

  drawCenteredText5x7(chantPhase == ChantPhase::SHOWING ? "WATCH THE RUNES" : "TAP THE RUNES",
                      64, chantPhase == ChantPhase::SHOWING ? COL::PURPLE_GLOW : COL::ABYSS_MINT);

  auto slots = getChantRuneLayout(chantRuneCount);
  for (const auto& s : slots) {
    bool lit = (chantLitRune == s.idx);
    fillCircle(s.x, s.y, static_cast<float>(s.r), lit ? s.col : s.dark);
    drawCircleOutline(s.x, s.y, static_cast<float>(s.r), s.col);
    if (lit) drawCircleOutline(s.x, s.y, static_cast<float>(s.r + 3), COL::WHITE);
    drawMonoBitmap(*s.rune, s.x - 12, s.y - 12, lit ? COL::BLACK : s.col, 2);
  }

  int totalSteps = static_cast<int>(chantSeq.size());
  int done = (chantPhase == ChantPhase::SHOWING) ? chantShowIndex : chantInputIndex;
  snprintf(buf, sizeof(buf), "%d/%d", done, totalSteps);
  drawCenteredText3x5(buf, 130, COL::BONE);
  drawCenteredText3x5(chantBankedSanity > 0 ? "TAP HERE: ABANDON" : "TAP HERE: EXIT", 202, COL::SLATE_LIGHT);
}

void CthulhuEngine::renderLedger() {
  drawCenteredText5x7("KEEPER'S LEDGER", 45, COL::GOLD);
  drawHLine(52, 55, 129, COL::GOLD_DARK);

  drawCenteredText5x7(getFormDisplayName(), 59, COL::ABYSS_MINT);
  char buf[48];
  snprintf(buf, sizeof(buf), "STAGE: %s  GEN #%d", getShortStageName(), generation);
  drawCenteredText3x5(buf, 69, COL::PURPLE_GLOW);

  double dur = std::max(1.0, getCurrentStageDurationMs());
  double remMs = std::max(0.0, dur - stageElapsedMs);
  int pct = std::min(100, static_cast<int>(round((stageElapsedMs / dur) * 100.0)));
  std::string ageText = formatDurationShort(totalAgeMs);
  std::string nextText = formatDurationShort(remMs);

  snprintf(buf, sizeof(buf), "SANITY:  %d%%", static_cast<int>(roundf(sanity)));
  drawText3x5(buf, 50, 81, COL::ABYSS_MINT);
  snprintf(buf, sizeof(buf), "HUNGER:  %d%%", static_cast<int>(roundf(hunger)));
  drawText3x5(buf, 124, 81, COL::GOLD);

  snprintf(buf, sizeof(buf), "MISSES:  %d", careMisses);
  drawText3x5(buf, 50, 92, careMisses >= 4 ? COL::CRIMSON_HOT : COL::BONE);
  snprintf(buf, sizeof(buf), "CHANTS:  %d", chantTraining);
  drawText3x5(buf, 124, 92, COL::PURPLE_GLOW);

  snprintf(buf, sizeof(buf), "BLIGHT:  %s", blightLevel > 0 ? "SICK" : "NONE");
  drawText3x5(buf, 50, 103, blightLevel > 0 ? COL::CRIMSON_HOT : COL::ABYSS_BRIGHT);
  snprintf(buf, sizeof(buf), "AGE:     %s", ageText.c_str());
  drawText3x5(buf, 124, 103, COL::BONE);

  snprintf(buf, sizeof(buf), "NEXT: %s (%d%%)", nextText.c_str(), pct);
  drawCenteredText3x5(buf, 115, COL::GOLD);
  drawRect(56, 123, 121, 7, COL::PURPLE_MID);
  fillRect(58, 125, static_cast<int>(roundf(117.0f * (pct / 100.0f))), 3, COL::PURPLE_GLOW);

  int batPct = static_cast<int>(roundf(batteryPct));
  const char* batState = isCharging ? (batPct >= 100 ? "FULL" : "CHG")
                                    : (batPct <= 20 ? "LOW" : "BAT");
  uint16_t batCol = isCharging
                        ? (batPct >= 100 ? COL::ABYSS_MINT : COL::CYAN_GLOW)
                        : (batPct <= 20 ? COL::CRIMSON_HOT : (batPct <= 45 ? COL::GOLD : COL::ABYSS_MINT));
  snprintf(buf, sizeof(buf), "CHARGE: %d%% (%.2fV) %s", batPct, getBatteryVoltage(), batState);
  drawCenteredText3x5(buf, 135, batCol);
  drawRect(56, 143, 121, 7, COL::SLATE_MID);
  int batFillW = static_cast<int>(roundf(117.0f * (clampf(batteryPct, 0.0f, 100.0f) / 100.0f)));
  if (batFillW > 0) fillRect(58, 145, batFillW, 3, batCol);

  if (pacingMode == PacingMode::REALTIME) {
    snprintf(buf, sizeof(buf), "RTC %s  %s", formatWallClock().c_str(), isNight ? "SLUMBER" : "AWAKE");
  } else {
    snprintf(buf, sizeof(buf), "TEST SPEED  %s", isNight ? "NIGHT" : "DAY");
  }
  drawCenteredText3x5(buf, 156, COL::CYAN_GLOW);
  if (chantLockoutMs > 0.0) {
    drawCenteredText3x5("CHANT LOCKOUT: " + formatLockoutMMSS(chantLockoutMs), 166, COL::CRIMSON_HOT);
  } else {
    drawCenteredText3x5(pacingMode == PacingMode::REALTIME
                            ? "SLEEP WINDOW: 21:00-07:00"
                            : "5M/1H/12H/24H/48H IN REAL",
                        166, COL::SLATE_LIGHT);
  }
  drawCenteredText3x5("TAP ANYWHERE TO CLOSE", 184, COL::BONE);
}

void CthulhuEngine::renderRadialTentacles() {
  float tSec = static_cast<float>(elapsedMs / 1000.0);
  for (const auto& tent : tentacles) {
    if (tent.reach <= 0.04f) continue;
    float maxLen = tent.reach * 48.0f;
    float cosA = cosf(tent.angle);
    float sinA = sinf(tent.angle);
    float perpX = -sinA;
    float perpY = cosA;

    const int segments = 12;
    for (int i = 0; i <= segments; ++i) {
      float f = static_cast<float>(i) / static_cast<float>(segments);
      float r = AMOLED_RADIUS - f * maxLen;
      float wiggle = sinf(tSec * 3.8f + tent.phase + f * 4.2f) * (2.2f + f * 4.0f);
      int px = static_cast<int>(roundf(AMOLED_CENTER + cosA * r + perpX * wiggle));
      int py = static_cast<int>(roundf(AMOLED_CENTER + sinA * r + perpY * wiggle));
      float thick = std::max(1.5f, (1.0f - f * 0.72f) * 4.8f);

      fillCircle(px, py, thick, (i % 3 == 0) ? COL::PURPLE_DARK : COL::ABYSS_DARK);
      fillCircle(px, py, std::max(1.0f, thick - 1.4f), (i % 2 == 0) ? COL::PURPLE_MID : COL::ABYSS_MID);
      if (i == segments) fillCircle(px, py, 2.0f, COL::SLIME_GREEN);
    }
  }
}

void CthulhuEngine::renderParticlesAndTrails() {
  for (const auto& p : particles) {
    float fade = p.lifeMs / p.maxLifeMs;
    fillRect(static_cast<int>(roundf(p.x)), static_cast<int>(roundf(p.y)), 2, 2,
             scale565(p.color, std::max(0.3f, fade)));
  }
  for (size_t i = 1; i < slashTrail.size(); ++i) {
    const auto& a = slashTrail[i - 1];
    const auto& b = slashTrail[i];
    if (hypotf(static_cast<float>(b.x - a.x), static_cast<float>(b.y - a.y)) < 42.0f) {
      drawLine(a.x, a.y, b.x, b.y, COL::ABYSS_MINT);
    }
  }
}

void CthulhuEngine::renderEyeTakeover() {
  float t = eyeIntroTimerMs;
  float openFrac = std::min(1.0f, t / 480.0f);
  int jitterX = (t < 900.0f) ? (randInt(5) - 2) : 0;
  int jitterY = (t < 900.0f) ? (randInt(5) - 2) : 0;

  for (int y = 0; y < AMOLED_HEIGHT; ++y) {
    if (abs(y - AMOLED_CENTER) > openFrac * AMOLED_RADIUS) continue;
    int sy = clampi(((y + jitterY) * 64) / AMOLED_HEIGHT, 0, 63);
    int dstRow = y * AMOLED_WIDTH;
    for (int x = 0; x < AMOLED_WIDTH; ++x) {
      if (!inCircle(x, y)) continue;
      int sx = clampi(((x + jitterX) * 64) / AMOLED_WIDTH, 0, 63);
      framebuffer[dstRow + x] = ELDRITCH_EYE_PALETTE[ELDRITCH_EYE_64X64[sy][sx]];
    }
  }

  if (t > 320.0f) {
    bool flash = (static_cast<int>(t / 130.0f) % 2) == 0;
    fillRect(24, 152, 185, 24, COL::BLACK);
    drawRect(24, 152, 185, 24, flash ? COL::CRIMSON_HOT : COL::GOLD);
    drawCenteredText5x7("DEFEND YOUR MIND", 158, flash ? COL::CRIMSON_HOT : COL::WHITE);
    drawCenteredText3x5("SURVIVE TO SAVE SANITY!", 168, COL::GOLD);
  }
}

void CthulhuEngine::renderDoomDefense() {
  const int viewH = 182;
  const int halfH = viewH >> 1;
  const float fov = PI_F / 3.0f;

  bool psychicPulse = (doomPsychicGlitchMs > 0.0f);
  for (int y = 0; y < viewH; ++y) {
    int rowOffset = y * AMOLED_WIDTH;
    uint16_t bgCol;
    if (y < halfH) {
      float t = std::max(0.0f, static_cast<float>(halfH - y) / static_cast<float>(halfH));
      bgCol = psychicPulse
                  ? rgb565(static_cast<uint8_t>(roundf(52.0f * t)), static_cast<uint8_t>(roundf(16.0f * t)), static_cast<uint8_t>(roundf(78.0f * t)))
                  : rgb565(static_cast<uint8_t>(roundf(32.0f * t)), static_cast<uint8_t>(roundf(8.0f * t)), static_cast<uint8_t>(roundf(38.0f * t)));
    } else {
      float t = std::max(0.0f, static_cast<float>(y - halfH) / static_cast<float>(halfH));
      bgCol = rgb565(static_cast<uint8_t>(roundf(34.0f * t)), static_cast<uint8_t>(roundf(28.0f * t)), static_cast<uint8_t>(roundf(36.0f * t)));
    }
    for (int x = 0; x < AMOLED_WIDTH; ++x) {
      if (inCircle(x, y)) framebuffer[rowOffset + x] = bgCol;
    }
  }

  for (int x = 0; x < AMOLED_WIDTH; ++x) {
    float camX = (static_cast<float>(x) / static_cast<float>(AMOLED_WIDTH)) * 2.0f - 1.0f;
    float rayAngle = playerAngle + camX * (fov * 0.5f);
    float rayDirX = cosf(rayAngle);
    float rayDirY = sinf(rayAngle);

    int mapX = static_cast<int>(floorf(playerX));
    int mapY = static_cast<int>(floorf(playerY));
    float deltaDistX = (rayDirX == 0.0f) ? 1e30f : fabsf(1.0f / rayDirX);
    float deltaDistY = (rayDirY == 0.0f) ? 1e30f : fabsf(1.0f / rayDirY);

    int stepX = 0, stepY = 0;
    float sideDistX = 0.0f, sideDistY = 0.0f;
    if (rayDirX < 0.0f) { stepX = -1; sideDistX = (playerX - mapX) * deltaDistX; }
    else { stepX = 1; sideDistX = (mapX + 1.0f - playerX) * deltaDistX; }
    if (rayDirY < 0.0f) { stepY = -1; sideDistY = (playerY - mapY) * deltaDistY; }
    else { stepY = 1; sideDistY = (mapY + 1.0f - playerY) * deltaDistY; }

    int hit = 0, side = 0, steps = 0;
    while (hit == 0 && steps < 30) {
      steps += 1;
      if (sideDistX < sideDistY) { sideDistX += deltaDistX; mapX += stepX; side = 0; }
      else { sideDistY += deltaDistY; mapY += stepY; side = 1; }
      if (mapY < 0 || mapY >= DOOM_MAP_SIZE || mapX < 0 || mapX >= DOOM_MAP_SIZE) {
        hit = 1;
        break;
      }
      uint8_t cell = doomMap[mapY][mapX];
      if (cell == 1 || cell == 2 || cell == 3) hit = cell;
    }

    float rawDist = (side == 0) ? (sideDistX - deltaDistX) : (sideDistY - deltaDistY);
    float perpDist = std::max(0.14f, rawDist * cosf(rayAngle - playerAngle));
    zBuffer[x] = perpDist;

    int lineH = static_cast<int>(viewH / perpDist);
    int drawStart = std::max(0, -lineH / 2 + halfH);
    int drawEnd = std::min(viewH - 1, lineH / 2 + halfH);

    float wallX = (side == 0) ? (playerY + rawDist * rayDirY) : (playerX + rawDist * rayDirX);
    wallX -= floorf(wallX);
    int texX = clampi(static_cast<int>(wallX * 16.0f), 0, 15);
    const uint16_t (*tex)[16] = (hit == 3) ? TEX_DOOR_565 : (hit == 2 ? TEX_HELL_565 : TEX_STONE_565);
    float fog = clampf(1.18f - perpDist * 0.13f, 0.18f, 1.0f) * (side == 1 ? 0.72f : 1.0f);

    for (int y = drawStart; y <= drawEnd; ++y) {
      if (!inCircle(x, y)) continue;
      float d = static_cast<float>(y) - (static_cast<float>(halfH) - static_cast<float>(lineH) * 0.5f);
      int texY = clampi(static_cast<int>((d * 16.0f) / std::max(1, lineH)), 0, 15);
      framebuffer[y * AMOLED_WIDTH + x] = scale565(tex[texY][texX], fog);
    }
  }

  struct Billboard {
    float x, y, dist;
    const ColorSprite* sprite;
    float scaleFactor, yOffsetFrac;
    bool hasTint;
    uint16_t tintCol;
    bool fullBright;
  };
  std::vector<Billboard> billboards;
  billboards.reserve(doomEnemies.size() + doomProjectiles.size() + doomPickups.size());
  float bobWave = sinf(static_cast<float>(elapsedMs * 0.006));
  int aliveCount = 0;
  const DoomEnemy* activeBoss = nullptr;

  for (const auto& enemy : doomEnemies) {
    if (!enemy.alive) continue;
    aliveCount += 1;
    if (enemy.type == DoomEnemyType::BOSS) activeBoss = &enemy;

    const ColorSprite* sprite = &SPRITE_DOOM_DEMON;
    float scaleFactor = 0.92f, yOffsetFrac = 0.0f;
    if (enemy.type == DoomEnemyType::STALKER) {
      sprite = &SPRITE_DOOM_STALKER; scaleFactor = 0.88f; yOffsetFrac = 0.06f;
    } else if (enemy.type == DoomEnemyType::WRAITH) {
      sprite = &SPRITE_DOOM_WRAITH; scaleFactor = 0.86f; yOffsetFrac = -0.14f + bobWave * 0.06f;
    } else if (enemy.type == DoomEnemyType::BOSS) {
      sprite = &SPRITE_DOOM_BOSS; scaleFactor = 1.32f; yOffsetFrac = -0.04f;
    }
    bool telegraphFlash = (enemy.telegraphMs > 0.0f) && (static_cast<int>(elapsedMs / 90.0) % 2 == 0);
    bool hasTint = (enemy.hurtTimer > 0.0f) || telegraphFlash;
    uint16_t tintCol = (enemy.hurtTimer > 0.0f) ? COL::WHITE : COL::GOLD;
    billboards.push_back({
        enemy.x, enemy.y, hypotf(enemy.x - playerX, enemy.y - playerY),
        sprite, scaleFactor, yOffsetFrac, hasTint, tintCol,
        (enemy.type == DoomEnemyType::BOSS && enemy.chargeMs > 0.0f),
    });
  }

  for (const auto& p : doomProjectiles) {
    const ColorSprite* sprite = &SPRITE_FIREBALL;
    float scaleFactor = 0.42f;
    if (p.kind == DoomProjectileKind::PSYCHIC || p.kind == DoomProjectileKind::BOSS_ORB) {
      sprite = &SPRITE_PSYCHIC_BOLT;
      scaleFactor = (p.kind == DoomProjectileKind::BOSS_ORB) ? 0.52f : 0.44f;
    } else if (p.kind == DoomProjectileKind::PLAYER_PLASMA) {
      sprite = &SPRITE_PLASMA_BOLT;
      scaleFactor = 0.36f;
    }
    billboards.push_back({
        p.x, p.y, hypotf(p.x - playerX, p.y - playerY),
        sprite, scaleFactor, 0.0f, false, 0, true,
    });
  }

  for (const auto& pk : doomPickups) {
    if (!pk.active) continue;
    const ColorSprite* sprite = (pk.kind == DoomPickupKind::MEDKIT) ? &SPRITE_PICKUP_MEDKIT
                              : (pk.kind == DoomPickupKind::CELLS ? &SPRITE_PICKUP_CELLS : &SPRITE_PICKUP_OVERCHARGE);
    billboards.push_back({
        pk.x, pk.y, hypotf(pk.x - playerX, pk.y - playerY),
        sprite, 0.44f, 0.24f + bobWave * 0.05f, false, 0, true,
    });
  }

  std::sort(billboards.begin(), billboards.end(),
            [](const Billboard& a, const Billboard& b) { return a.dist > b.dist; });

  for (const auto& b : billboards) {
    float dx = b.x - playerX, dy = b.y - playerY;
    float angleDiff = atan2f(dy, dx) - playerAngle;
    while (angleDiff < -PI_F) angleDiff += PI_F * 2.0f;
    while (angleDiff > PI_F) angleDiff -= PI_F * 2.0f;
    if (fabsf(angleDiff) > fov * 0.78f || b.dist < 0.24f) continue;

    int screenX = static_cast<int>((0.5f + angleDiff / fov) * AMOLED_WIDTH);
    int spriteSize = clampi(static_cast<int>((viewH / b.dist) * b.scaleFactor), 8, 156);
    int startX = screenX - spriteSize / 2;
    int startY = static_cast<int>(halfH - spriteSize / 2.0f + spriteSize * b.yOffsetFrac);
    float shade = b.fullBright ? 1.0f : clampf(1.15f - b.dist * 0.12f, 0.28f, 1.0f);

    for (int sx = 0; sx < spriteSize; ++sx) {
      int px = startX + sx;
      if (px < 0 || px >= AMOLED_WIDTH || b.dist >= zBuffer[px]) continue;
      int tx = (sx * b.sprite->width) / spriteSize;
      for (int sy = 0; sy < spriteSize; ++sy) {
        int py = startY + sy;
        if (py < 0 || py >= viewH) continue;
        int ty = (sy * b.sprite->height) / spriteSize;
        uint8_t idx = b.sprite->pixels[ty * b.sprite->width + tx];
        if (idx == 0) continue;
        setPixel(px, py, b.hasTint ? b.tintCol : scale565(b.sprite->palette[idx], shade));
      }
    }
  }

  bool overcharged = (doomOverchargeMs > 0.0f);
  DoomEnemy* aimTarget = nullptr;
  float aimAng = 0.0f, aimDist = 0.0f;
  bool hasAim = findDoomAimAssistTarget(doomWeapon == DoomWeaponKind::PLASMA ? 8.5f : 7.5f,
                                        aimTarget, aimAng, aimDist);
  uint16_t crossCol = hasAim
                          ? (overcharged ? COL::GOLD : COL::CRIMSON_HOT)
                          : (overcharged ? COL::GOLD : (doomWeapon == DoomWeaponKind::PLASMA ? COL::CYAN_GLOW : COL::ABYSS_MINT));
  drawHLine(AMOLED_CENTER - 4, halfH, 3, crossCol);
  drawHLine(AMOLED_CENTER + 2, halfH, 3, crossCol);
  drawVLine(AMOLED_CENTER, halfH - 4, 3, crossCol);
  drawVLine(AMOLED_CENTER, halfH + 2, 3, crossCol);
  if (hasAim) {
    setPixel(AMOLED_CENTER, halfH, COL::WHITE);
    drawHLine(AMOLED_CENTER - 7, halfH - 6, 3, crossCol);
    drawVLine(AMOLED_CENTER - 7, halfH - 6, 3, crossCol);
    drawHLine(AMOLED_CENTER + 5, halfH - 6, 3, crossCol);
    drawVLine(AMOLED_CENTER + 7, halfH - 6, 3, crossCol);
    drawHLine(AMOLED_CENTER - 7, halfH + 6, 3, crossCol);
    drawVLine(AMOLED_CENTER - 7, halfH + 4, 3, crossCol);
    drawHLine(AMOLED_CENTER + 5, halfH + 6, 3, crossCol);
    drawVLine(AMOLED_CENTER + 7, halfH + 4, 3, crossCol);
  }

  int bobX = static_cast<int>(roundf(cosf(playerWalkPhase) * 3.0f));
  int bobY = static_cast<int>(roundf(fabsf(sinf(playerWalkPhase)) * 3.0f));
  float maxRecoil = (doomWeapon == DoomWeaponKind::PLASMA) ? 145.0f : 270.0f;
  int recoilY = (doomRecoilMs > 0.0f) ? static_cast<int>(roundf((doomRecoilMs / maxRecoil) * 9.0f)) : 0;
  int gunX = AMOLED_CENTER - 28 + bobX;
  int gunY = viewH - 44 + bobY + recoilY;

  if (doomMuzzleMs > 0.0f) {
    int fx = AMOLED_CENTER + bobX, fy = gunY - 2;
    if (doomMuzzleWeapon == DoomWeaponKind::PLASMA) {
      fillCircle(fx, fy, 14, COL::ABYSS_MID);
      fillCircle(fx, fy, 10, COL::CYAN_GLOW);
      fillCircle(fx, fy, 5, COL::WHITE);
      drawLine(fx - 18, fy, fx + 18, fy, COL::CYAN_GLOW);
      drawLine(fx, fy - 16, fx, fy + 8, COL::WHITE);
    } else {
      fillCircle(fx, fy, 16, overcharged ? COL::GOLD : COL::CRIMSON);
      fillCircle(fx, fy, 11, COL::ORANGE);
      fillCircle(fx, fy, 7, COL::YELLOW);
      fillCircle(fx, fy, 3, COL::WHITE);
      drawLine(fx - 20, fy, fx + 20, fy, COL::YELLOW);
      drawLine(fx, fy - 18, fx, fy + 10, COL::WHITE);
    }
  }
  drawColorSprite(doomWeapon == DoomWeaponKind::PLASMA ? SPRITE_DOOM_PLASMA_GUN : SPRITE_DOOM_GUN_COLOR,
                  gunX, gunY, 2);

  if (doomHurtFlashMs > 0.0f) {
    drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, COL::CRIMSON_HOT);
    drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 112, COL::CRIMSON);
  } else if (doomPickupFlashMs > 0.0f) {
    drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 114, doomPickupFlashCol);
    drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 112, doomPickupFlashCol);
  }
  if (psychicPulse) {
    for (int i = 0; i < 6; ++i) {
      int gy = 30 + ((static_cast<int>(elapsedMs / 30.0) * 19 + i * 27) % 140);
      drawHLine(32 + ((i * 23) % 80), gy, 28 + (i % 3) * 14, COL::PURPLE_GLOW);
    }
  }

  renderDoomHitIndicators();
  renderDoomRadar();

  if (touchActive && touchStartedInDoomViewport && touchMovedDist >= 6.0f) {
    uint16_t stickCol = (doomWeapon == DoomWeaponKind::PLASMA) ? COL::CYAN_GLOW : COL::ABYSS_MINT;
    int sx = static_cast<int>(roundf(touchStartX));
    int sy = std::min(viewH - 2, static_cast<int>(roundf(touchStartY)));
    int tx = static_cast<int>(roundf(touchLastX));
    int ty = std::min(viewH - 2, static_cast<int>(roundf(touchLastY)));

    fillTranslucentCircle(sx, sy, 18.0f, stickCol, 0.14f, viewH);
    drawTranslucentCircleOutline(sx, sy, 18.0f, stickCol, 0.48f, viewH);
    fillTranslucentCircle(sx, sy, 2.0f, COL::WHITE, 0.45f, viewH);
    fillTranslucentCircle(tx, ty, 4.0f, stickCol, 0.72f, viewH);
    blendPixel(tx, ty, COL::WHITE, 0.85f, viewH);
  }

  char buf[36];
  if (activeBoss) {
    drawCenteredText3x5("BOSS \xC2\xB7 OVERMIND", 8, COL::CRIMSON_HOT);
    const int bx = 76, by = 16, bw = 81;
    int fillW = std::max(0, static_cast<int>(roundf(((bw - 2) * static_cast<float>(activeBoss->hp)) / activeBoss->maxHp)));
    fillRect(bx, by, bw, 6, COL::BLACK);
    drawRect(bx, by, bw, 6, COL::CRIMSON_HOT);
    if (fillW > 0) {
      fillRect(bx + 1, by + 1, fillW, 4,
               activeBoss->hp <= activeBoss->maxHp * 0.5f ? COL::GOLD : COL::CRIMSON_HOT);
    }
  } else if (doomWavePauseMs > 0.0f) {
    snprintf(buf, sizeof(buf), "WAVE %d/4 NEXT", doomWave);
    drawCenteredText3x5(buf, 9, COL::GOLD);
    snprintf(buf, sizeof(buf), "KILLS:%d", doomKills);
    drawCenteredText3x5(buf, 17, COL::ABYSS_MINT);
  } else {
    snprintf(buf, sizeof(buf), "W%d/4 \xC2\xB7 %d LEFT", doomWave, aliveCount);
    drawCenteredText3x5(buf, 9, COL::CRIMSON_HOT);
    if (overcharged) {
      snprintf(buf, sizeof(buf), "OVR 2X \xC2\xB7 %dS", static_cast<int>(ceilf(doomOverchargeMs / 1000.0f)));
      drawCenteredText3x5(buf, 17, COL::GOLD);
    } else {
      snprintf(buf, sizeof(buf), "KILLS:%d", doomKills);
      drawCenteredText3x5(buf, 17, COL::GOLD);
    }
  }

  // Bottom HUD
  fillRect(0, viewH, AMOLED_WIDTH, AMOLED_HEIGHT - viewH, COL::SLATE_DARK);
  drawHLine(0, viewH, AMOLED_WIDTH, COL::SLATE_LIGHT);
  drawHLine(0, viewH + 1, AMOLED_WIDTH, COL::SLATE_MID);

  bool hpLow = (defenseHp <= 40);
  uint16_t hpCol = hpLow ? COL::ORANGE : COL::CRIMSON_HOT;
  fillRect(43, viewH + 4, 50, 30, COL::BLACK);
  drawRect(43, viewH + 4, 50, 30, hpLow ? COL::ORANGE : COL::SLATE_MID);
  drawText3x5("MIND HP", 55, viewH + 7, COL::SLATE_LIGHT);
  snprintf(buf, sizeof(buf), "%d%%", defenseHp);
  int hpStrW = static_cast<int>(strlen(buf)) * 6 - 1;
  drawText5x7(buf, 43 + (50 - hpStrW) / 2, viewH + 14, hpCol);
  fillRect(48, viewH + 24, 40, 5, COL::VOID);
  drawRect(48, viewH + 24, 40, 5, COL::SLATE_MID);
  int hpFill = std::max(0, static_cast<int>(roundf((38.0f * defenseHp) / 100.0f)));
  if (hpFill > 0) fillRect(49, viewH + 25, hpFill, 3, hpCol);

  fillRect(96, viewH + 3, 40, 32, COL::BLACK);
  drawRect(96, viewH + 3, 40, 32,
           doomHurtFlashMs > 0.0f ? COL::CRIMSON_HOT : (overcharged ? COL::GOLD : COL::SLATE_LIGHT));
  const ColorSprite& faceSprite = (doomHurtFlashMs > 0.0f || hpLow)
                                      ? SPRITE_HUD_FACE_HURT
                                      : (overcharged ? SPRITE_HUD_FACE_OVERCHARGE : SPRITE_HUD_FACE_OK);
  drawColorSprite(faceSprite, 102, viewH + 5, 2);

  if (doomWave >= 2) {
    fillRect(95, viewH + 37, 42, 11, COL::ABYSS_DARK);
    drawRect(95, viewH + 37, 42, 11, COL::ABYSS_MINT);
    drawCenteredText3x5("FLEE", viewH + 40, COL::ABYSS_MINT);
  } else {
    drawCenteredText3x5("HOLD W1", viewH + 39, COL::SLATE_LIGHT);
  }

  bool isPlasma = (doomWeapon == DoomWeaponKind::PLASMA);
  bool hasCells = (doomPlasmaCells > 0);
  fillRect(139, viewH + 4, 50, 30, COL::BLACK);
  drawRect(139, viewH + 4, 50, 30,
           overcharged ? COL::GOLD : (isPlasma ? COL::CYAN_GLOW : COL::SLATE_MID));
  if (overcharged && (static_cast<int>(elapsedMs / 280.0) % 2 == 0)) {
    snprintf(buf, sizeof(buf), "OVR %dS", static_cast<int>(ceilf(doomOverchargeMs / 1000.0f)));
  } else {
    snprintf(buf, sizeof(buf), "%s", isPlasma ? "PLASMA" : "SCATTER");
  }
  int wpnW = static_cast<int>(strlen(buf)) * 4 - 1;
  drawText3x5(buf, 139 + (50 - wpnW) / 2, viewH + 7,
              overcharged ? COL::GOLD : (isPlasma ? COL::CYAN_GLOW : COL::GOLD));

  snprintf(buf, sizeof(buf), "CELL:%d", doomPlasmaCells);
  int cellW = static_cast<int>(strlen(buf)) * 4 - 1;
  drawText3x5(buf, 139 + (50 - cellW) / 2, viewH + 15, hasCells ? COL::CYAN_GLOW : COL::SLATE_LIGHT);

  const char* swapLabel = isPlasma ? "SWAP:SG" : (hasCells ? "SWAP:PL" : "NO CELL");
  int swapW = static_cast<int>(strlen(swapLabel)) * 4 - 1;
  drawText3x5(swapLabel, 139 + (50 - swapW) / 2, viewH + 24,
              isPlasma ? COL::GOLD : (hasCells ? COL::ABYSS_MINT : COL::SLATE_MID));
}

void CthulhuEngine::renderDoomRadar() {
  const int cx = 176, cy = 52, r = 17;
  const float scale = 3.4f;

  fillCircle(cx, cy, static_cast<float>(r), COL::BLACK);
  drawCircleOutline(cx, cy, static_cast<float>(r), COL::PURPLE_MID);

  float cosA = cosf(playerAngle), sinA = sinf(playerAngle);
  auto toRadar = [&](float wx, float wy, float& rx, float& ry, float& dist) {
    float dx = wx - playerX, dy = wy - playerY;
    float forward = dx * cosA + dy * sinA;
    float right = -dx * sinA + dy * cosA;
    rx = right * scale;
    ry = -forward * scale;
    dist = hypotf(rx, ry);
  };

  int pxCell = static_cast<int>(floorf(playerX));
  int pyCell = static_cast<int>(floorf(playerY));
  for (int my = pyCell - 5; my <= pyCell + 5; ++my) {
    if (my < 0 || my >= DOOM_MAP_SIZE) continue;
    for (int mx = pxCell - 5; mx <= pxCell + 5; ++mx) {
      if (mx < 0 || mx >= DOOM_MAP_SIZE) continue;
      uint8_t cell = doomMap[my][mx];
      if (cell == 0 || cell == 4) continue;
      float rx, ry, d;
      toRadar(mx + 0.5f, my + 0.5f, rx, ry, d);
      if (d > r - 2) continue;
      fillRect(static_cast<int>(roundf(cx + rx)), static_cast<int>(roundf(cy + ry)),
               2, 2, cell == 3 ? COL::PURPLE_GLOW : COL::SLATE_MID);
    }
  }

  for (const auto& pk : doomPickups) {
    if (!pk.active) continue;
    float rx, ry, d;
    toRadar(pk.x, pk.y, rx, ry, d);
    if (d > r - 2) continue;
    uint16_t col = (pk.kind == DoomPickupKind::MEDKIT) ? COL::ABYSS_MINT
                 : (pk.kind == DoomPickupKind::CELLS ? COL::CYAN_GLOW : COL::GOLD);
    fillRect(static_cast<int>(roundf(cx + rx)), static_cast<int>(roundf(cy + ry)), 2, 2, col);
  }

  bool bossPulse = (static_cast<int>(elapsedMs / 180.0) % 2) == 0;
  int aliveOnRadar = 0;
  for (const auto& e : doomEnemies) if (e.alive) aliveOnRadar += 1;
  bool clampLastFoes = (aliveOnRadar <= 2);

  for (const auto& enemy : doomEnemies) {
    if (!enemy.alive) continue;
    float rx, ry, d;
    toRadar(enemy.x, enemy.y, rx, ry, d);
    if (enemy.type == DoomEnemyType::BOSS) {
      float cd = std::min(r - 2.5f, d);
      float k = (d > 0.01f) ? (cd / d) : 0.0f;
      int bx = static_cast<int>(roundf(cx + rx * k));
      int by = static_cast<int>(roundf(cy + ry * k));
      fillRect(bx - 1, by - 1, 3, 3, bossPulse ? COL::GOLD : COL::CRIMSON_HOT);
    } else if (d <= r - 2 || clampLastFoes) {
      float cd = std::min(r - 2.5f, d);
      float k = (d > 0.01f) ? (cd / d) : 0.0f;
      int ex = static_cast<int>(roundf(cx + rx * k));
      int ey = static_cast<int>(roundf(cy + ry * k));
      fillRect(ex, ey, 2, 2, enemy.type == DoomEnemyType::WRAITH ? COL::PURPLE_GLOW : COL::CRIMSON_HOT);
    }
  }

  setPixel(cx, cy - 2, COL::ABYSS_MINT);
  fillRect(cx - 1, cy - 1, 3, 2, COL::WHITE);
}

void CthulhuEngine::renderDoomHitIndicators() {
  for (const auto& ind : doomHitIndicators) {
    float frac = ind.timerMs / ind.maxMs;
    uint16_t col = (frac > 0.62f) ? COL::CRIMSON_HOT : (frac > 0.28f ? COL::CRIMSON : COL::CRIMSON_DARK);
    uint16_t tipCol = (frac > 0.62f) ? COL::WHITE : COL::CRIMSON_HOT;
    float centerAngle = ind.relAngle - PI_F * 0.5f;
    const float halfArc = 0.34f;

    for (float a = centerAngle - halfArc; a <= centerAngle + halfArc; a += 0.025f) {
      float ca = cosf(a), sa = sinf(a);
      for (int rr = 109; rr <= 113; ++rr) {
        setPixel(static_cast<int>(roundf(AMOLED_CENTER + ca * rr)),
                 static_cast<int>(roundf(AMOLED_CENTER + sa * rr)), col);
      }
    }
    int tipX = static_cast<int>(roundf(AMOLED_CENTER + cosf(centerAngle) * 103.0f));
    int tipY = static_cast<int>(roundf(AMOLED_CENTER + sinf(centerAngle) * 103.0f));
    int leftX = static_cast<int>(roundf(AMOLED_CENTER + cosf(centerAngle - 0.08f) * 109.0f));
    int leftY = static_cast<int>(roundf(AMOLED_CENTER + sinf(centerAngle - 0.08f) * 109.0f));
    int rightX = static_cast<int>(roundf(AMOLED_CENTER + cosf(centerAngle + 0.08f) * 109.0f));
    int rightY = static_cast<int>(roundf(AMOLED_CENTER + sinf(centerAngle + 0.08f) * 109.0f));
    drawLine(leftX, leftY, tipX, tipY, tipCol);
    drawLine(rightX, rightY, tipX, tipY, tipCol);
  }
}

void CthulhuEngine::renderAscension() {
  float frac = std::min(1.0f, ascensionTimerMs / 3600.0f);
  fillRect(AMOLED_CENTER - 20, 0, 40, AMOLED_HEIGHT, COL::VOID);
  drawVLine(AMOLED_CENTER - 20, 0, AMOLED_HEIGHT, COL::GOLD_DARK);
  drawVLine(AMOLED_CENTER + 20, 0, AMOLED_HEIGHT, COL::GOLD_DARK);

  int riseY = static_cast<int>(roundf(92.0f - frac * 110.0f));
  drawColorSprite(SPRITE_ELDER_1, AMOLED_CENTER - 36, riseY, 3);
  drawCenteredText5x7("ASCENDED TO R'LYEH!", 142, COL::GOLD);
  char buf[36];
  snprintf(buf, sizeof(buf), "GENERATION #%d EGG LEFT", generation + 1);
  drawCenteredText3x5(buf, 158, COL::ABYSS_MINT);
}

void CthulhuEngine::renderJumpscare() {
  float t = jumpscareTimerMs;
  if (t < 2400.0f) {
    renderCurvedStatusBar();
    int pulse = static_cast<int>(t / 425.0f) % 2;
    drawColorSprite(pulse == 0 ? CTHULHU_STARE_1 : CTHULHU_STARE_2, AMOLED_CENTER - 36, 72, 3);
    drawCenteredText5x7("...", 162, COL::CRIMSON_HOT, 2);
    return;
  }
  if (t < 2800.0f) {
    clearBuffer(COL::BLACK);
    return;
  }

  bool flickerInvert = (static_cast<int>((t - 2800.0f) / 75.0f) % 2) == 1;
  int jitterX = randInt(7) - 3;
  int jitterY = randInt(5) - 2;

  for (int y = 0; y < AMOLED_HEIGHT; ++y) {
    int sy = clampi(((y + jitterY) * 64) / AMOLED_HEIGHT, 0, 63);
    int dstRow = y * AMOLED_WIDTH;
    for (int x = 0; x < AMOLED_WIDTH; ++x) {
      if (!inCircle(x, y)) continue;
      int sx = clampi(((x + jitterX) * 64) / AMOLED_WIDTH, 0, 63);
      uint16_t col = JUMPSCARE_PALETTE[JUMPSCARE_MAW_64X64[sy][sx]];
      framebuffer[dstRow + x] = flickerInvert ? invert565(col) : col;
    }
  }
}

void CthulhuEngine::renderGameOver() {
  for (int y = 10; y < AMOLED_HEIGHT - 10; y += 4) {
    if ((y + static_cast<int>(elapsedMs / 80.0)) % 9 == 0) {
      int sx = 24 + randInt(140);
      drawHLine(sx, y, 16 + randInt(38), (y % 8 == 0) ? COL::CRIMSON : COL::PURPLE_MID);
    }
  }

  drawCircleOutline(AMOLED_CENTER, AMOLED_CENTER, 108, COL::CRIMSON);
  fillRect(32, 64, 169, 102, COL::BLACK);
  drawRect(32, 64, 169, 102, COL::CRIMSON_HOT);
  drawRect(35, 67, 163, 96, COL::PURPLE_MID);

  int glitchY = (static_cast<int>(elapsedMs / 130.0) % 5 == 0) ? 1 : 0;
  drawCenteredText5x7("YOU WENT", 78, COL::CRIMSON_HOT, 2);
  drawCenteredText5x7("INSANE", 98 + glitchY, COL::BONE, 2);

  char buf[48];
  snprintf(buf, sizeof(buf), "%s \xC2\xB7 GEN #%d", getFormDisplayName(), generation);
  drawCenteredText3x5(buf, 124, COL::GOLD);
  snprintf(buf, sizeof(buf), "CULTIST #%d LOST", cultistNumber);
  drawCenteredText3x5(buf, 134, COL::PURPLE_GLOW);
  if (gameOverTimerMs > 1200.0f && (static_cast<int>(elapsedMs / 380.0) % 2 == 0)) {
    drawCenteredText5x7("TAP FOR NEW EGG", 148, COL::ABYSS_MINT);
  }
}
