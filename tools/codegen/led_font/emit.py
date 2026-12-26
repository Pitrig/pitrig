from __future__ import annotations

from typing import Any

from . import BANNER
from .faces import FACES, rows_of


def _table(rows: list[int], stride: int, indent: str, radix: str) -> str:
    lines = []
    for start in range(0, len(rows), stride):
        body = ", ".join(radix % value for value in rows[start : start + stride])
        lines.append(f"{indent}{body},")
    return "\n".join(lines)


def _wrapped(text: str, width: int) -> list[str]:
    return [text[start : start + width] for start in range(0, len(text), width)]


def cpp(document: dict[str, Any]) -> str:
    parts = [
        f"// {BANNER}",
        "#pragma once",
        "",
        "#include <array>",
        "#include <cstdint>",
        "#include <string_view>",
        "",
        "namespace pitrig::led {",
        "",
        "inline constexpr std::string_view kLatinLetters{",
        "\n".join(f'    "{line}"' for line in _wrapped(document["latin"], 64)) + "};",
        "",
    ]
    for name in FACES:
        face = document["faces"][name]
        rows = rows_of(document, name)
        title = name.capitalize()
        parts += [
            f"inline constexpr std::uint8_t k{title}Width = {face['width']};",
            f"inline constexpr std::uint8_t k{title}Height = {face['height']};",
            f"inline constexpr std::array<std::uint16_t, {len(rows)}> k{title}Glyphs{{{{",
            _table(rows, face["height"], "    ", "0x%04X"),
            "}};",
            "",
        ]
    parts += [
        "struct FaceData {",
        "  std::uint8_t width;",
        "  std::uint8_t height;",
        "  char first;",
        "  char last;",
        "  const std::uint16_t* rows;",
        "};",
        "",
        f"inline constexpr std::array<FaceData, {len(FACES)}> kFaces{{{{",
    ]
    for name in FACES:
        face = document["faces"][name]
        title = name.capitalize()
        parts.append(
            f"    {{{face['width']}, {face['height']}, '{face['first']}', '{face['last']}', "
            f"k{title}Glyphs.data()}},"
        )
    parts += ["}};", "", "}"]
    return "\n".join(parts) + "\n"


def typescript(document: dict[str, Any]) -> str:
    parts = [
        f"// {BANNER}",
        "",
        "export type LedFontName =",
        *(f"  | '{name}'" for name in FACES),
        "",
        "const FIRST_LATIN_LETTER = 0xc0",
        "const LATIN_LETTERS =",
        " +\n".join(f"  '{line}'" for line in _wrapped(document["latin"], 64)),
        "",
        "export interface LedFace {",
        "  readonly width: number",
        "  readonly height: number",
        "  readonly first: string",
        "  readonly last: string",
        "  readonly rows: readonly number[]",
        "}",
        "",
        "export const LED_FACES: Record<LedFontName, LedFace> = {",
    ]
    for name in FACES:
        face = document["faces"][name]
        rows = rows_of(document, name)
        parts += [
            f"  {name}: {{",
            f"    width: {face['width']},",
            f"    height: {face['height']},",
            f"    first: '{face['first']}',",
            f"    last: '{face['last']}',",
            "    rows: [",
            _table(rows, face["height"], "      ", "0x%04X"),
            "    ]",
            "  },",
        ]
    parts += [
        "}",
        "",
        "function plainCharacter(character: string): string {",
        "  if (character >= 'a' && character <= 'z') return character.toUpperCase()",
        "  const letter = (character.codePointAt(0) ?? 0) - FIRST_LATIN_LETTER",
        "  return LATIN_LETTERS[letter] ?? character",
        "}",
        "",
        "export function glyphRow(font: LedFontName, character: string, row: number): number {",
        "  const face = LED_FACES[font]",
        "  const plain = plainCharacter(character)",
        "  if (plain < face.first || plain > face.last || row >= face.height) return 0",
        "  const glyph = plain.charCodeAt(0) - face.first.charCodeAt(0)",
        "  return face.rows[glyph * face.height + row] ?? 0",
        "}",
        "",
        "export function drawsCharacter(font: LedFontName, character: string): boolean {",
        "  const { height } = LED_FACES[font]",
        "  return (",
        "    character === ' ' ||",
        "    Array.from({ length: height }, (_, row) => glyphRow(font, character, row)).some(Boolean)",
        "  )",
        "}",
        "",
        "export function textWidth(font: LedFontName, characters: number): number {",
        "  return characters === 0 ? 0 : characters * (LED_FACES[font].width + 1) - 1",
        "}",
    ]
    return "\n".join(parts) + "\n"
