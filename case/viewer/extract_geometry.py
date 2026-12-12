#!/usr/bin/env python3
"""Extract exact 1:1 millimeter geometry from Ergogen outputs into geometry.json."""

import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SVG_PATH = ROOT / "ergogen/output/outlines/pcb_perimeter.svg"
POINTS_PATH = ROOT / "ergogen/output/points/points.yaml"
OUT_PATH = Path(__file__).resolve().parent / "geometry.json"

# Coordinate mapping from Ergogen (ex, ey) to SVG (sx, sy), then centered around (CX, CZ)
# Verified against pcb_perimeter.svg: width = 133.400 mm, height = 87.326 mm
CX = 66.700
CZ = 43.663


def erg_to_centered(ex: float, ey: float) -> tuple[float, float]:
    sx = (ex - 100.0) + 11.70
    sy = 52.30 - (ey + 100.0)
    return round(sx - CX, 4), round(sy - CZ, 4)


def parse_perimeter() -> list[list[float]]:
    svg_text = SVG_PATH.read_text(encoding="utf-8")
    m = re.search(r'<path d="([^"]+)"', svg_text)
    if not m:
        raise RuntimeError("Could not find <path d=...> in pcb_perimeter.svg")
    d = m.group(1)
    tokens = re.findall(r"[MLZ]|-?\d+(?:\.\d+)?", d)
    pts: list[list[float]] = []
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        if tok in ("M", "L"):
            sx = float(tokens[i + 1])
            sy = float(tokens[i + 2])
            pts.append([round(sx - CX, 4), round(sy - CZ, 4)])
            i += 3
        elif tok == "Z":
            break
        else:
            i += 1
    # Remove closing duplicate if identical
    if len(pts) > 1 and math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) < 1e-4:
        pts.pop()
    xs = [p[0] for p in pts]
    zs = [p[1] for p in pts]
    w = max(xs) - min(xs)
    h = max(zs) - min(zs)
    assert abs(w - 133.40) < 0.02, f"Unexpected width {w}"
    assert abs(h - 87.326) < 0.02, f"Unexpected height {h}"
    return pts


def parse_points() -> list[dict]:
    lines = POINTS_PATH.read_text(encoding="utf-8").splitlines()
    switches = []
    cur = None
    for line in lines:
        if re.match(r"^(matrix_|thumbs_)\S+:$", line):
            if cur is not None:
                switches.append(cur)
            cur = {"name": line[:-1]}
        elif cur is not None:
            if line.startswith("    x: "):
                cur["ex"] = float(line.split(": ")[1])
            elif line.startswith("    'y': ") or line.startswith("    y: "):
                cur["ey"] = float(line.split(": ")[1])
            elif line.startswith("    r: "):
                cur["r"] = float(line.split(": ")[1])
    if cur is not None:
        switches.append(cur)

    assert len(switches) == 21, f"Expected 21 switches, got {len(switches)}"

    result = []
    for s in switches:
        name = s["name"]
        x, z = erg_to_centered(s["ex"], s["ey"])
        parts = name.split("_")
        if name.startswith("matrix_"):
            col = parts[1]
            row = parts[2]
            is_tall = False
        else:
            col = "_".join(parts[1:-1])
            row = parts[-1]
            is_tall = col == "outer_thumb"

        is_home_dot = row == "home" and col in ("pinky", "ring", "middle", "index")
        is_homing_bar = row == "home" and col == "index"
        result.append(
            {
                "name": name,
                "col": col,
                "row": row,
                "x": x,
                "z": z,
                "rotDeg": round(s["r"], 4),
                "isTall": is_tall,
                "isHomeDot": is_home_dot,
                "isHomingBar": is_homing_bar,
            }
        )
    return result


def compute_diodes(switches: list[dict]) -> list[dict]:
    """Place vertical 1N4148 DO-35 diodes in the 4.0 mm column gaps beside each switch."""
    diodes = []
    for s in switches:
        rad = math.radians(-s["rotDeg"])  # Y-up rotDeg -> XZ local axis
        # Place diode -8.75 mm to the left of switch center in switch local X
        local_dx = -8.75
        local_dz = 0.0
        # Rotate (local_dx, local_dz) by rotDeg in XZ (note T2=-12, T3=-24 tilts +X toward +Z)
        r_rad = math.radians(-s["rotDeg"])
        dx = local_dx * math.cos(r_rad) - local_dz * math.sin(r_rad)
        dz = local_dx * math.sin(r_rad) + local_dz * math.cos(r_rad)
        # For thumb keys, place diode above (-local_dz) in the wide gap above the thumb arc
        if s["row"] == "cluster":
            local_dx = 0.0
            local_dz = -9.1
            dx = local_dx * math.cos(r_rad) - local_dz * math.sin(r_rad)
            dz = local_dx * math.sin(r_rad) + local_dz * math.cos(r_rad)
            d_rot = s["rotDeg"] + 90.0
        else:
            d_rot = s["rotDeg"]
        diodes.append(
            {
                "name": f"D_{s['name']}",
                "x": round(s["x"] + dx, 4),
                "z": round(s["z"] + dz, 4),
                "rotDeg": round(d_rot, 4),
            }
        )
    return diodes


def main() -> None:
    perimeter = parse_perimeter()
    switches = parse_points()
    diodes = compute_diodes(switches)

    # MCU: ref matrix_inner_top (ex=190, ey=-62.6) + shift [19.9, -2.8] = (209.9, -65.4)
    mcu_x, mcu_z = erg_to_centered(209.9, -65.4)
    # EC11: ref matrix_inner_bottom (ex=190, ey=-96.6) + shift [19.9, 2.6] = (209.9, -94.0)
    enc_x, enc_z = erg_to_centered(209.9, -94.0)

    # 5x M2 holes relative to matrix_outer_bottom (100, -100)
    hole_shifts = [
        ("Top-Left", -7.600, 48.200),
        ("Top-Right", 96.700, 48.800),
        ("Bottom-Left", -7.600, -11.900),
        ("Bottom-Middle", 54.400, -12.600),
        ("Right-Edge", 118.100, -5.500),
    ]
    holes = []
    for label, dx, dy in hole_shifts:
        hx, hz = erg_to_centered(100.0 + dx, -100.0 + dy)
        holes.append({"name": label, "x": hx, "z": hz, "radius": 1.1})

    # Top-edge right-angle B+ power slide switch & tactile reset button (x=12..34 in centered coords)
    top_edge_z = -CZ
    data = {
        "board": {
            "width": 133.40,
            "height": 87.326,
            "pcbThickness": 1.6,
            "cx": CX,
            "cz": CZ,
        },
        "perimeter": perimeter,
        "switches": switches,
        "diodes": diodes,
        "mcu": {
            "x": mcu_x,
            "z": mcu_z,
            "width": 18.0,
            "length": 33.0,
            "usbOverhang": 1.2,
            "topEdgeZ": top_edge_z,
        },
        "encoder": {
            "x": enc_x,
            "z": enc_z,
            "bodyW": 12.0,
            "bodyD": 12.5,
            "knobDiameter": 14.0,
        },
        "mountingHoles": holes,
        "topControls": {
            "powerSwitch": {"x": 18.0, "z": round(top_edge_z + 1.6, 4)},
            "resetButton": {"x": 29.0, "z": round(top_edge_z + 1.8, 4)},
        },
    }

    OUT_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")
    print(f"Wrote {OUT_PATH} ({len(perimeter)} perimeter pts, {len(switches)} switches, {len(holes)} holes)")


if __name__ == "__main__":
    main()
