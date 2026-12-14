from __future__ import annotations

import re

from board_copies import Unreadable, one, read

PLUGIN = "simhub/plugin/Pitrig.SimHub/Telemetry/TrackMaps/"
ENCODER = PLUGIN + "TrackOutlineEncoder.cs"
CARS = PLUGIN + "TrackCars.cs"
CODEC = "configurator/src/shared/track-map-codec.ts"
HEADER = "firmware/services/track_map/include/track_map.hpp"
DECODER = "firmware/services/track_map/src/outline_decoder.cpp"
READER = "firmware/services/track_map/src/track_map.cpp"
DIGIT_RULES = "firmware/services/track_map/src/track_map_digits.hpp"

FACTS = {
    "outline version": [(CODEC, r"^const OUTLINE_VERSION = (\d+)$", 0), (DECODER, r"kVersion = (\d+);", 0)],
    "piece digits": [(ENCODER, r"PieceDigits = (\d+);", 0), (CODEC, r"^const PIECE_DIGITS = (\d+)$", 0),
                     (HEADER, r"kPieceDigits = (\d+);", 0)],
    "pieces": [(ENCODER, r"MaximumPieces = (\d+);", 0), (CODEC, r"^const MAXIMUM_PIECES = (\d+)$", 0),
               (HEADER, r"kMaximumPieces = (\d+);", 0)],
    "lap units": [(ENCODER, r"LapUnits = (\d+);", 0), (CODEC, r"^export const LAP_UNITS = (\d+)$", 0),
                  (HEADER, r"kLapUnits = (\d+);", 0)],
    "grid size": [(ENCODER, r"GridMaximum = (\d+);", 1), (CODEC, r"^export const GRID_SIZE = (\d+)$", 0),
                  (HEADER, r"kGridSize = (\d+);", 0)],
    "sector starts": [(ENCODER, r"MaximumSectors = (\d+);", 0), (CODEC, r"^const MAXIMUM_SECTOR_STARTS = (\d+)$", 0),
                      (HEADER, r"kMaximumSectorStarts = (\d+);", 0)],
    "track points": [(CODEC, r"^const MAXIMUM_TRACK_POINTS = (\d+)$", 0), (HEADER, r"kMaximumTrackPoints = (\d+);", 0)],
    "pit points": [(CODEC, r"^const MAXIMUM_PIT_POINTS = (\d+)$", 0), (HEADER, r"kMaximumPitPoints = (\d+);", 0)],
    "check digits": [(CODEC, r"^const CHECK_DIGITS = (\d+)$", 0), (DECODER, r"kCheckDigits = (\d+);", 0)],
    "check modulus": [(CODEC, r"^const CHECK_MODULUS = (\d+)$", 0), (DECODER, r"kCheckModulus = (\d+);", 0)],
    "piece header digits": [(CODEC, r"^const PIECE_HEADER_DIGITS = (\d+)$", 0),
                            (READER, r"kPieceHeaderDigits = (\d+);", 0)],
    "car digits": [(CODEC, r"^const CAR_DIGITS = (\d+)$", 0), (READER, r"kCarDigits = (\d+);", 0)],
    "car fraction units": [(CARS, r"CarUnits = (\d+);", 0), (CODEC, r"^const CAR_FRACTION_UNITS = (\d+)$", 0)],
    "cars per field": [(CARS, r"CarsPerField = (\d+);", 0), (HEADER, r"kCarsPerField = (\d+);", 0)],
    "car fields": [(CARS, r"FieldCount = (\d+);", 0), (HEADER, r"kCarFields = (\d+);", 0)],
    "class bits": [(CODEC, r"^const CLASS_BITS = (\d+)$", 0), (READER, r"kClassBits = (\d+);", 0)],
    "class mask": [(CODEC, r"^const CLASS_MASK = (\d+)$", 0), (READER, r"kClassMask = (\d+);", 0)],
    "highest class": [(CODEC, r"^const MAXIMUM_CLASS = (\d+)$", 0), (READER, r"kMaximumClass = (\d+);", 0)],
}


def firmware_digits() -> str:
    text = read(DIGIT_RULES)
    places: dict[int, str] = {}
    for low, high, start, offset in re.findall(
        r"digit >= '(.)' && digit <= '(.)'\) \{\n\s+return digit - '(.)'(?: \+ (\d+))?;", text
    ):
        if low != start:
            raise Unreadable(f"{DIGIT_RULES}: a range from '{low}' counts from '{start}'")
        for index in range(ord(low), ord(high) + 1):
            places[int(offset or 0) + index - ord(low)] = chr(index)
    for digit, value in re.findall(r"digit == '(.)'\)? (?:\{\n\s+return|\?) (\d+)", text):
        places[int(value)] = digit
    if sorted(places) != list(range(64)):
        raise Unreadable(f"{DIGIT_RULES}: the digit rules do not give 64 values")
    return "".join(places[index] for index in range(64))


def track_map_codec(problems: list[str]) -> None:
    digits = firmware_digits()
    for fact, copies in FACTS.items():
        values = {path: int(one(pattern, read(path), f"{path} {fact}")) + extra for path, pattern, extra in copies}
        if len(set(values.values())) > 1:
            problems.append(f"track map {fact}: " + ", ".join(f"{path} {value}" for path, value in values.items()))
    alphabets = {
        ENCODER: one(r'Alphabet = "([^"]+)";', read(ENCODER), ENCODER),
        CODEC: one(r"^const DIGITS = '([^']+)'$", read(CODEC), CODEC),
    }
    for path, alphabet in alphabets.items():
        if alphabet != digits:
            problems.append(f"track map digits in {path} differ from the order {DIGIT_RULES} reads")
    version = one(r"Version = '(.)';", read(ENCODER), ENCODER)
    expected = int(one(r"^const OUTLINE_VERSION = (\d+)$", read(CODEC), CODEC))
    if digits.index(version) != expected:
        problems.append(f"track map outline version: {ENCODER} writes '{version}', {CODEC} reads {expected}")
