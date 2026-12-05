# Split Keyboard (42-Key Wireless)

42-key Corne-inspired wireless split mechanical keyboard built around `nRF52840 ProMicro` modules, ZMK BLE peripherals with a USB OLED central dongle, a reversible soldered 5-pin MX + Choc v1 PCB, a PETG switch web, and a pocketed bottom plate.

## Repository Layout

- `ergogen/` — Ergogen layout, outlines, and PCB generator config (`footprints/` for custom footprints)
- `pcb/` — KiCad project, schematic, and PCB layout files
- `case/` — PETG top switch web, pocketed bottom plate, and 3D-printed keycap CAD/STL files
- `production/` — Gerber and fabrication outputs (Rev 1)

*Note: ZMK firmware will live in a separate `zmk-config-*` repository once the PCB pinout is finalized.*

## Current Status

- Baseline Ergogen geometry committed (`ergogen/config.yaml`).
- Next: adjust switch spacing (`19.05 × 19.05 mm`) and add the `pcbs:` block for KiCad export.
