# Split Keyboard (42-Key Wireless)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/renders/02-nothing-flatlay-grid.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/renders/01-hero-pair-frosted.png">
  <img alt="Split Keyboard 42-Key Wireless — Frosted PETG Sandwich" src="docs/renders/01-hero-pair-frosted.png">
</picture>

42-key Corne-inspired wireless split mechanical keyboard built around `nRF52840 ProMicro` modules, ZMK BLE peripherals with a USB OLED central dongle, a reversible soldered 5-pin MX PCB (`choc-spaced-mx`), a frosted PETG switch shell, and a pocketed bottom plate.

## 3D Renders & Architecture

| Low-Profile Sandwich | MCU, USB-C & EC11 Detail |
| :---: | :---: |
| ![Low-Profile Sandwich](docs/renders/03-nothing-monolith-edge.png) | ![MCU & Encoder Detail](docs/renders/04-detail-mcu-encoder.png) |
| *Flush 3-layer PETG/PCB sandwich (`0.5..2.8` / `2.8..4.4` / `4.4..15.0 mm`) with translucent internals* | *Socketed nRF52840 ProMicro, stepped USB-C notch, knurled EC11 encoder, and 1.5u thumb key* |

| Deconstructed Hardware Stack | Rear Ports & 3-Layer Sandwich |
| :---: | :---: |
| ![Deconstructed Hardware Stack](docs/renders/05-nothing-xray-exploded.png) | ![Rear Ports & 3-Layer Sandwich](docs/renders/06-nothing-rear-ports.png) |
| *Exploded stack: matte tactile keycaps, diode-cleared PETG grid, 1.6 mm FR4 PCB, pocketed bottom plate* | *Flush 3-layer sandwich (`0.5..2.8` / `2.8..4.4` / `4.4..15.0 mm`), solid rear USB-C wall, individual PWR/RST windows* |

## 2D CAD Layout Blueprint

![Choc-Spaced MX 2D CAD Layout Blueprint](docs/renders/00-cad-layout-preview.jpg)

*`133.40 × 87.33 mm` half · `18.0 × 17.0 mm` Choc-spaced 5-pin MX (`0.40u` stagger) · `1u (0°) + 1u (-12°) + 1.5uV (-24°)` `R4-A` thumb arc · `EC11 Ø14 mm` · `5× M2` · `PWR / RST`*

## Repository Layout

- `ergogen/` — Ergogen layout, outlines, and PCB generator config (`footprints/` for custom footprints)
- `case/viewer/` — 100% offline Three.js 3D Product Studio & STL exporter (`geometry.json` extracted from Ergogen)
- `docs/renders/` — 1920×1080 studio renders generated from `case/viewer/`
- `pcb/` — KiCad project, schematic, and PCB layout files
- `production/` — Gerber and fabrication outputs (Rev 1)

*Note: ZMK firmware will live in a separate `zmk-config-*` repository once the PCB pinout is finalized.*

## Current Status

- **`choc-spaced-mx` geometry locked**: `18 × 17 mm` choc-spaced 5-pin MX matrix (`133.40 × 87.33 mm` per half), 3× rotated thumb arc (`T3` 1.5u), top-edge `EC11` + `nRF52840` + `PWR`/`RST`.
- **3D mechanical enclosure verified**: Flush 3-layer PETG/PCB sandwich with diode relief slots, closed LiPo pocket, stepped `USB-C` notch, and STL export in `case/viewer/`.
- **Next**: KiCad PCB routing & production Gerber export.
