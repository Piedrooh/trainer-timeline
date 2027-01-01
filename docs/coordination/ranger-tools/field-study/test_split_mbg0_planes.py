#!/usr/bin/env python3
"""Synthetic unit tests only. Native/private resources are tested separately by CLI."""
import struct
import unittest
from PIL import Image
from split_mbg0_planes import split_planes, recompose, difference


def packed(side, values):
    px = [0] * (side * side)
    for (x, y), val in values.items():
        px[y * side + x] = val
    return bytes(px[i] | (px[i+1] << 4) for i in range(0, len(px), 2))


def block(quads, overlays):
    h = bytearray(16)
    h[0] = sum(1 << q for q in quads) | sum(0x10 << k for k in overlays)
    return bytes(h) + b"".join(quads[q] for q in sorted(quads)) + b"".join(overlays[k] for k in sorted(overlays))


class PlanesTest(unittest.TestCase):
    def fixture(self):
        # Width 35 clips second block; height 17 clips bottom quadrants.
        # Separate distinct palette banks: base green, flag 10 unused,
        # flag 20 red, flag 40 blue, flag 80 yellow.
        p = []
        for bgr in (0x03E0, 0x7FFF, 0x001F, 0x7C00, 0x03FF):
            p += [0x7FFF, bgr] + [0] * 14
        base = packed(16, {(0, 0):1, (1, 0):1, (2, 0):1})
        tiny = packed(16, {(0,0):1, (0,1):1})
        ov2 = packed(32, {(1,0):1, (2,0):1, (4,3):1})
        ov3 = packed(32, {(2,0):1})
        b0 = block({0:base, 3:tiny}, {1:ov2, 2:ov3})
        b1 = block({0:packed(16, {(2,0):1, (3,0):1})},
                   {3:packed(32, {(2,0):1, (3,0):1})})
        data = [b"", b"\x00"*16 + struct.pack("<80H", *p), b0, b1]
        info = {"supported":True, "width":35, "height":17, "blocks":2, "paletteBanksByLayer":[1]*5}
        return info, data

    def test_sparse_planes_recompose_and_crop(self):
        info, data = self.fixture()
        planes, blocks = split_planes(info, data.__getitem__)
        self.assertEqual(list(planes), ["base","overlay-20","overlay-40","overlay-80"])
        self.assertEqual(blocks, {"base":2,"overlay-20":1,"overlay-40":1,"overlay-80":1})
        for im in planes.values():
            self.assertEqual(im.size, (35,17))
        self.assertEqual(planes["base"].getpixel((0,0)), (0,255,0,255))
        self.assertEqual(planes["base"].getpixel((16,16)), (0,255,0,255))
        self.assertEqual(planes["base"].getpixel((3,0)), (0,0,0,0))
        self.assertEqual(planes["overlay-20"].getpixel((1,0)), (255,0,0,255))
        self.assertEqual(planes["overlay-20"].getpixel((0,0)), (0,0,0,0))
        self.assertEqual(planes["overlay-40"].getpixel((2,0)), (0,0,255,255))
        m = recompose(planes)
        self.assertEqual(m.getpixel((0,0)), (0,255,0,255))
        self.assertEqual(m.getpixel((1,0)), (255,0,0,255))
        self.assertEqual(m.getpixel((2,0)), (0,0,255,255))
        self.assertEqual(m.getpixel((4,3)), (255,0,0,255))
        self.assertEqual(m.getpixel((34,0)), (255,255,0,255))

    def test_wrong_layer_bank_rejected(self):
        info, data = self.fixture()
        x = bytearray(data[2])
        x[9] = 1
        data[2] = x
        with self.assertRaises(ValueError):
            split_planes(info, data.__getitem__)

    def test_wrong_base_bank_rejected(self):
        info, data = self.fixture()
        x = bytearray(data[2])
        x[4] = 5
        data[2] = x
        with self.assertRaises(ValueError):
            split_planes(info, data.__getitem__)

    def test_base_can_use_global_bank_past_base_region(self):
        info, data = self.fixture()
        x = bytearray(data[2])
        x[4] = 2
        data[2] = x
        planes, _ = split_planes(info, data.__getitem__)
        self.assertEqual(planes["base"].getpixel((0,0)), (255,0,0,255))

    def test_wrong_length_rejected(self):
        info, data = self.fixture()
        data[2] = data[2][:-1]
        with self.assertRaises(ValueError):
            split_planes(info, data.__getitem__)

    def test_unsupported_rejected(self):
        info, data = self.fixture()
        info["supported"] = False
        with self.assertRaises(ValueError):
            split_planes(info, data.__getitem__)

    def test_exact_difference_checks_rgb_under_alpha_and_geometry(self):
        a = Image.new("RGBA", (2,2))
        b = a.copy()
        b.putpixel((0,0), (5,0,0,0))
        self.assertEqual(difference(a,b), 1)
        self.assertEqual(difference(a,a), 0)
        with self.assertRaises(ValueError):
            difference(a, Image.new("RGBA",(3,2)))


if __name__ == "__main__":
    unittest.main()
