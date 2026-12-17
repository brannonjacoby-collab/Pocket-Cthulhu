#pragma once
#include <stdint.h>
#include <stddef.h>

constexpr inline uint16_t rgb565(uint8_t r, uint8_t g, uint8_t b) {
  return static_cast<uint16_t>(((r & 0xF8) << 8) | ((g & 0xFC) << 3) | ((b & 0xF8) >> 3));
}

inline uint16_t scale565(uint16_t c, float factor) {
  if (c == 0 || factor <= 0.0f) return 0;
  if (factor >= 1.0f) return c;
  int r = static_cast<int>(((c >> 11) & 0x1F) * factor + 0.5f);
  int g = static_cast<int>(((c >> 5) & 0x3F) * factor + 0.5f);
  int b = static_cast<int>((c & 0x1F) * factor + 0.5f);
  if (r > 31) r = 31;
  if (g > 63) g = 63;
  if (b > 31) b = 31;
  return static_cast<uint16_t>((r << 11) | (g << 5) | b);
}

constexpr inline uint16_t invert565(uint16_t c) {
  return static_cast<uint16_t>(~c);
}

struct ColorSprite {
  uint16_t width;
  uint16_t height;
  const uint16_t* palette;
  const uint8_t* pixels;
};

struct MonoBitmap {
  uint16_t width;
  uint16_t height;
  const uint8_t* pixels;
};

namespace COL {
  constexpr uint16_t BLACK = 0x0000;
  constexpr uint16_t VOID = 0x0842;
  constexpr uint16_t NIGHT_SKY = 0x0842;
  constexpr uint16_t ABYSS_DARK = 0x0903;
  constexpr uint16_t ABYSS_MID = 0x1AC8;
  constexpr uint16_t ABYSS_BRIGHT = 0x3D70;
  constexpr uint16_t ABYSS_MINT = 0x8757;
  constexpr uint16_t PURPLE_DARK = 0x2888;
  constexpr uint16_t PURPLE_MID = 0x7175;
  constexpr uint16_t PURPLE_GLOW = 0xBB7F;
  constexpr uint16_t CRIMSON_DARK = 0x6863;
  constexpr uint16_t CRIMSON = 0xD906;
  constexpr uint16_t CRIMSON_HOT = 0xFAEB;
  constexpr uint16_t GOLD_DARK = 0x8B04;
  constexpr uint16_t GOLD = 0xEDE9;
  constexpr uint16_t BONE = 0xE719;
  constexpr uint16_t WHITE = 0xFFFF;
  constexpr uint16_t SLATE_DARK = 0x2125;
  constexpr uint16_t SLATE_MID = 0x4A6A;
  constexpr uint16_t SLATE_LIGHT = 0x8472;
  constexpr uint16_t ORANGE = 0xFC23;
  constexpr uint16_t YELLOW = 0xFF6B;
  constexpr uint16_t WOOD_DARK = 0x4943;
  constexpr uint16_t WOOD_LIGHT = 0x7A65;
  constexpr uint16_t SLIME_DARK = 0x2386;
  constexpr uint16_t SLIME_GREEN = 0x5EAC;
  constexpr uint16_t CYAN_GLOW = 0x5F3E;
} // namespace COL

const uint8_t* getGlyph5x7(char c);
const uint8_t* getGlyph3x5(char c);

extern const MonoBitmap ICON_SANITY;
extern const MonoBitmap ICON_HUNGER_FULL;
extern const MonoBitmap ICON_HUNGER_EMPTY;
extern const MonoBitmap ICON_DAYS;
extern const MonoBitmap RUNE_A;
extern const MonoBitmap RUNE_B;
extern const MonoBitmap RUNE_C;
extern const MonoBitmap RUNE_D;
extern const MonoBitmap RUNE_E;
extern const MonoBitmap RUNE_F;
extern const MonoBitmap ICON_HEART_SMALL;

extern const ColorSprite SPRITE_BLIGHT;
extern const ColorSprite SPRITE_ECTOPLASM;
extern const ColorSprite MENU_ICON_SACRIFICE;
extern const ColorSprite MENU_ICON_CLEANSE;
extern const ColorSprite MENU_ICON_MEDICINE;
extern const ColorSprite MENU_ICON_TORCH;
extern const ColorSprite MENU_ICON_CHANT;
extern const ColorSprite SPRITE_EGG_1;
extern const ColorSprite SPRITE_EGG_CRACK;
extern const ColorSprite SPRITE_BABY_1;
extern const ColorSprite SPRITE_BABY_2;
extern const ColorSprite SPRITE_CHILD_1;
extern const ColorSprite SPRITE_CHILD_2;
extern const ColorSprite SPRITE_TEEN_1;
extern const ColorSprite SPRITE_TEEN_2;
extern const ColorSprite CTHULHU_IDLE_1;
extern const ColorSprite CTHULHU_IDLE_2;
extern const ColorSprite SPRITE_ADULT_DREAMER_1;
extern const ColorSprite SPRITE_ADULT_DREAMER_2;
extern const ColorSprite SPRITE_ADULT_SHOGGOTH_1;
extern const ColorSprite SPRITE_ADULT_SHOGGOTH_2;
extern const ColorSprite SPRITE_ELDER_1;
extern const ColorSprite SPRITE_ELDER_2;
extern const ColorSprite SPRITE_BABY_SLEEP;
extern const ColorSprite SPRITE_CHILD_SLEEP;
extern const ColorSprite SPRITE_TEEN_SLEEP;
extern const ColorSprite CTHULHU_SLEEP;
extern const ColorSprite SPRITE_ADULT_DREAMER_SLEEP;
extern const ColorSprite SPRITE_ADULT_SHOGGOTH_SLEEP;
extern const ColorSprite SPRITE_ELDER_SLEEP;
extern const ColorSprite CTHULHU_STARE_1;
extern const ColorSprite CTHULHU_STARE_2;
extern const ColorSprite SPRITE_RELIC;
extern const ColorSprite SPRITE_HUMAN_HEART;
extern const ColorSprite SPRITE_DOOM_DEMON;
extern const ColorSprite SPRITE_FIREBALL;
extern const ColorSprite SPRITE_DOOM_GUN_COLOR;
extern const ColorSprite SPRITE_HUD_FACE_OK;
extern const ColorSprite SPRITE_HUD_FACE_HURT;
extern const ColorSprite SPRITE_HUD_FACE_OVERCHARGE;
extern const ColorSprite SPRITE_DOOM_STALKER;
extern const ColorSprite SPRITE_DOOM_WRAITH;
extern const ColorSprite SPRITE_DOOM_BOSS;
extern const ColorSprite SPRITE_PSYCHIC_BOLT;
extern const ColorSprite SPRITE_PLASMA_BOLT;
extern const ColorSprite SPRITE_PICKUP_MEDKIT;
extern const ColorSprite SPRITE_PICKUP_CELLS;
extern const ColorSprite SPRITE_PICKUP_OVERCHARGE;
extern const ColorSprite SPRITE_DOOM_PLASMA_GUN;
extern const ColorSprite AMANDA_PORTRAIT_CALM;
extern const ColorSprite AMANDA_PORTRAIT_SMILE;

extern const uint16_t TEX_STONE_565[16][16];
extern const uint16_t TEX_HELL_565[16][16];
extern const uint16_t TEX_DOOR_565[16][16];

extern const uint16_t ELDRITCH_EYE_PALETTE[10];
extern const uint8_t ELDRITCH_EYE_64X64[64][64];
extern const uint16_t JUMPSCARE_PALETTE[10];
extern const uint8_t JUMPSCARE_MAW_64X64[64][64];
