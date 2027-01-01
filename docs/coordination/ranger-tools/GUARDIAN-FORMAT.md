# Guardian Signs map-only MBG0 decoder

Use only your own locally provided ROM. This utility reads MBG0 map resources from the NitroFS map directory; no sound, executable, dialogue, or other game archives are accessed or published.

## Usage
1. Extract only maps using the companion `catalog_maps.py`:
   `python catalog_maps.py /path/to/guardian.nds /private/maps --extract`
2. Install Pillow if needed (`python -m pip install Pillow`).
3. Render supported static background resources locally:
   `python guardian_map.py /private/maps/data/mapz /private/output --render`
   Omit `--render` to create a JSON metadata catalog only. Unsupported formats remain in the catalog; `--base-only` permits clearly labeled incomplete base graphics when an extended layout's metadata is unsupported but its base plane is recognizable.

## Verified format
- Outer Nintendo DS Huffman-8 compression (`0x28`), decoded to `MBG0`.
- MBG0 header points to a table of compressed resource offset, decompressed length, and compressed length. Internal resource streams are Nintendo DS LZ10.
- First resource contains native width and height as little-endian 16-bit values; bytes 14–18 encode the 16-color palette bank counts for base and overlay layers. Second resource is a 16-byte header plus BGR555 palette.
- 528-byte image blocks contain a 16-byte header followed by four row-major 16×16 packed 4-bpp quadrants; bytes 4–7 select the four global 16-color banks. Pixel index zero is transparent.
- 1040/1552/2064-byte blocks additionally contain one, two or three 32×32 row-major 4-bpp overlay planes, selected by flags 0x10/20/40 in byte 0. Bytes 8–11 select their palette banks within each layer's palette region, whose offsets are cumulative metadata bank counts. Planes are composited in ascending flag order.
- Partial edge blocks omit quadrants according to low-nibble flags in header byte 0, using 128 bytes per present quadrant. Native dimensions need not be multiples of 32; padded blocks are clipped. Verified against n001_00 (592×496).
- The tool reconstructs static MBG0 map backgrounds. It is not a full in-game map reconstruction: separate animated scenery, collision and NPC data are outside scope. Transparent holes may correspond to those omitted assets, and black margins can be intentional.
- `m000_01.acz` verified at native 512×512 with independently identical pixel output and fully opaque alpha. `m002_00.acz` verified against alternative decoding: the corrected overlay compositing visibly restores missing foreground palms.

Keep inputs and exported images local/private. Share original tooling and metadata only.
