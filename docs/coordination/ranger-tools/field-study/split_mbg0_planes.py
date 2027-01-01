#!/usr/bin/env python3
"""Split locally provided MBG0 map backgrounds into private RGBA planes.

Static decoder only. Plane numbers represent MBG0 flags, not depth/actor priority.
No network or executable/game-audio handling. Does not modify the archive.
"""
from __future__ import annotations
import argparse
import hashlib
import io
import json
from pathlib import Path
import re
import struct
import sys
import zipfile

from PIL import Image

# Reuse the already-reviewed compression/table parser; do not duplicate codecs.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import guardian_map as decoder

FLAGS = (0x10, 0x20, 0x40, 0x80)
LABELS = tuple(f"overlay-{flag:02x}" for flag in FLAGS)
MAP_NAME = re.compile(r"[mn][A-Za-z0-9_-]+\Z")
ARCHIVE_ROOT = "Guardian-Signs-Mapas"
MAX_PIXELS = 16 * 1024 * 1024


def _palette(raw):
    """BGR555 -> opaque RGBA; palette index zero handled by the unpacker."""
    if len(raw) % 32:
        raise ValueError("Palette does not contain complete 16-color banks")
    return [
        bytes(((v & 31) * 255 // 31, ((v >> 5) & 31) * 255 // 31,
               ((v >> 10) & 31) * 255 // 31, 255))
        for (v,) in struct.iter_unpack("<H", raw)
    ]


def _tile(raw, side, bank):
    """Each byte encodes two pixels, low nibble first in row-major order."""
    if len(raw) != side * side // 2 or len(bank) != 16:
        raise ValueError("Wrong 4bpp tile or palette bank size")
    rgba = bytearray()
    transparent = b"\x00" * 4
    for v in raw:
        lo, hi = v & 15, v >> 4
        rgba.extend(bank[lo] if lo else transparent)
        rgba.extend(bank[hi] if hi else transparent)
    return Image.frombytes("RGBA", (side, side), bytes(rgba))


def _paste_clipped(plane, patch, x, y):
    width, height = min(patch.width, plane.width - x), min(patch.height, plane.height - y)
    if width > 0 and height > 0:
        plane.paste(patch.crop((0, 0, width, height)), (x, y))


def split_planes(info, entry):
    """Return ordered planes and per-plane native block counts.

    info and entry are the result of guardian_map.parse(). Unsupported metadata
    fails closed: a base-only approximation is not a verified separation.
    """
    if not info.get("supported"):
        raise ValueError("Unsupported full MBG0 layout")
    w, h = info["width"], info["height"]
    if w < 1 or h < 1 or w * h > MAX_PIXELS:
        raise ValueError("Image dimensions out of bounds")
    cols = (w + 31) // 32
    if info["blocks"] != cols * ((h + 31) // 32):
        raise ValueError("Block count differs from native dimensions")
    counts = info["paletteBanksByLayer"]
    if len(counts) != 5 or any(not isinstance(x, int) or x < 0 for x in counts):
        raise ValueError("Invalid palette-bank metadata")
    pal = _palette(entry(1)[16:])
    if sum(counts) * 16 != len(pal):
        raise ValueError("Palette-bank total differs from palette size")

    def bank(index, layer):
        # Native base quad selectors address the complete/global palette.
        # Overlay selectors are relative to their respective palette region.
        bound = len(pal) // 16 if layer == 0 else counts[layer]
        if not 0 <= index < bound:
            raise ValueError(f"Palette bank outside plane {layer}")
        first = (index if layer == 0 else sum(counts[:layer]) + index) * 16
        return pal[first:first + 16]

    planes = {"base": Image.new("RGBA", (w, h))}
    blocks = {"base": 0}
    for i in range(info["blocks"]):
        raw = entry(i + 2)
        if len(raw) < 16:
            raise ValueError("Truncated block header")
        mask = raw[0]
        quads = tuple(q for q in range(4) if mask & (1 << q))
        overlays = tuple(k for k, flag in enumerate(FLAGS) if mask & flag)
        if len(raw) != 16 + len(quads) * 128 + len(overlays) * 512:
            raise ValueError("Block length does not agree with present planes")
        x, y = (i % cols) * 32, (i // cols) * 32
        pos = 16
        if quads:
            blocks["base"] += 1
        for q in quads:
            patch = _tile(raw[pos:pos + 128], 16, bank(raw[4 + q], 0))
            _paste_clipped(planes["base"], patch, x + (q % 2) * 16, y + (q // 2) * 16)
            pos += 128
        for k in overlays:
            name = LABELS[k]
            if name not in planes:
                planes[name] = Image.new("RGBA", (w, h))
                blocks[name] = 0
            blocks[name] += 1
            patch = _tile(raw[pos:pos + 512], 32, bank(raw[8 + k], k + 1))
            _paste_clipped(planes[name], patch, x, y)
            pos += 512
    order = ("base",) + LABELS
    return {name: planes[name] for name in order if name in planes}, blocks


def recompose(planes):
    """Static MBG0 file order, explicitly not in-game actor render order."""
    out = planes["base"].copy()
    for name in LABELS:
        if name in planes:
            out = Image.alpha_composite(out, planes[name])
    return out


def difference(a, b):
    a, b = a.convert("RGBA"), b.convert("RGBA")
    if a.size != b.size:
        raise ValueError("Reference dimensions differ from recomposition")
    aa, bb = a.tobytes(), b.tobytes()
    # Exact test includes RGBA in transparent pixels, without ImageChops bbox ambiguity.
    if aa == bb:
        return 0
    return sum(aa[i:i + 4] != bb[i:i + 4] for i in range(0, len(aa), 4))


def _bounded_read(z, path, limit):
    info = z.getinfo(path)
    if info.file_size > limit:
        raise ValueError(f"Archive entry exceeds size bound: {path}")
    return z.read(info)


def _opaque(im):
    return im.getchannel("A").histogram()[255]


def _manifest(map_id, info, planes, blocks, merged, reference, original=None):
    pixels = merged.width * merged.height
    return {
        "map": map_id, "width": merged.width, "height": merged.height,
        "pixelCount": pixels,
        "paletteBanksByLayer": info["paletteBanksByLayer"],
        "planeOrder": list(planes),
        "planes": [{"name": name, "blocks": blocks[name], "opaquePixels": _opaque(im),
                    "transparentPixels": im.getchannel("A").histogram()[0],
                    "sha256RGBA": hashlib.sha256(im.tobytes()).hexdigest()}
                   for name, im in planes.items()],
        "referenceMismatchPixels": difference(merged, reference),
        "decoderMismatchPixels": None if original is None else difference(merged, original),
        "recomposedOpaquePixels": _opaque(merged),
        "recomposedSha256RGBA": hashlib.sha256(merged.tobytes()).hexdigest(),
        "referenceSha256RGBA": hashlib.sha256(reference.convert("RGBA").tobytes()).hexdigest()
    }


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("archive", type=Path, help="Owner-provided private map-study ZIP")
    ap.add_argument("output", type=Path, help="New private output directory (outside any git checkout)")
    ap.add_argument("maps", nargs="+", help="Map names without path or extension")
    ap.add_argument("--metrics-only", action="store_true", help="No image files; private JSON manifest only")
    args = ap.parse_args(argv)
    if any(not MAP_NAME.fullmatch(n) for n in args.maps) or len(set(args.maps)) != len(args.maps):
        ap.error("Map IDs must be unique native names, without paths/extensions")
    output = args.output.resolve()
    if any((ancestor / ".git").exists() for ancestor in (output, *output.parents)):
        ap.error("Private output must be outside a git checkout")
    output.mkdir(parents=True, exist_ok=False)
    manifests = []
    failed = False
    with zipfile.ZipFile(args.archive) as z:
        for map_id in args.maps:
            try:
                acz = _bounded_read(z, f"{ARCHIVE_ROOT}/source-map-data/{map_id}.acz", decoder.LIMIT)
                png = _bounded_read(z, f"{ARCHIVE_ROOT}/maps/{map_id}.png", decoder.LIMIT)
                info, entry = decoder.parse(acz)
                planes, blocks = split_planes(info, entry)
                merged = recompose(planes)
                with Image.open(io.BytesIO(png)) as im:
                    if im.width * im.height > MAX_PIXELS:
                        raise ValueError("Reference PNG too large")
                    reference = im.convert("RGBA")
                original = decoder.render(info, entry)
                manifest = _manifest(map_id, info, planes, blocks, merged, reference, original)
                if not args.metrics_only:
                    local = output / map_id
                    local.mkdir()
                    for name, im in planes.items():
                        im.save(local / f"{name}.png")
                    # Verify the newly exported PNGs, not merely accumulated in-memory objects.
                    disk_planes = {}
                    for name in planes:
                        with Image.open(local / f"{name}.png") as im:
                            disk_planes[name] = im.convert("RGBA")
                    disk = recompose(disk_planes)
                    manifest["exportReloadMismatchPixels"] = difference(disk, merged)
                failed |= any(manifest.get(k, 0) != 0 for k in (
                    "referenceMismatchPixels", "decoderMismatchPixels", "exportReloadMismatchPixels"))
                manifests.append(manifest)
            except (ValueError, OSError, KeyError, IndexError, struct.error) as e:
                failed = True
                manifests.append({"map": map_id, "error": str(e)})
    report = {"private": True, "mode": "metrics-only" if args.metrics_only else "plane-png",
              "scope": "static visual planes only; not actor priority", "allVerified": not failed,
              "maps": manifests}
    (output / "manifest.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"{len(manifests)} maps; all pixel-exact: {not failed}. Private manifest: {output / 'manifest.json'}")
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
