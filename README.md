# Pocket Cthulhu

An eldritch virtual pet puck simulator powered by a zero-DOM TypeScript RGB565 engine—featuring multi-stage evolution, care rituals, eldritch curses, battery & power-off stasis tracking, a custom dedication intro, and a procedural 3D raycaster mini-game (*Defend Your Mind*).

## Hardware Target

- **Board**: Waveshare ESP32-S3-Touch-AMOLED-1.75
- **Display**: 466×466 round AMOLED (CO5300), RGB565 framebuffer (233×233 virtual upscaled 2×)
- **Input**: Capacitive touchscreen (CST816S), IMU shake sensor, USB-C charging & power switch

## Running Locally

```bash
npm install
npm run dev
```

Build and type-check:

```bash
npm run lint
npm run build
```
