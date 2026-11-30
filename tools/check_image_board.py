import re
import sys
from pathlib import Path

FACTORY_BOARD_LITERAL = re.compile(rb'\{"board":"([a-z0-9_]+)"')


def main() -> int:
    if len(sys.argv) != 3:
        print("usage: check_image_board.py <pitrig.bin> <board id>")
        return 2
    image, expected = Path(sys.argv[1]), sys.argv[2]
    named = sorted({board.decode() for board in FACTORY_BOARD_LITERAL.findall(image.read_bytes())})
    if named != [expected]:
        print(f"{image} names {', '.join(named) or 'no board'}, not only {expected}: "
              "the configurator refuses an image that does not name exactly its board (docs/ota.md)")
        return 1
    print(f"{image} names {expected}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
