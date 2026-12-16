_pitrig_idf_wanted=v6.0.2
if [ -z "${IDF_PATH:-}" ] && [ -f "$HOME/.espressif/$_pitrig_idf_wanted/esp-idf/export.sh" ]; then
  IDF_PATH="$HOME/.espressif/$_pitrig_idf_wanted/esp-idf"
fi
if [ -z "${IDF_PATH:-}" ] && [ -f "$HOME/esp/esp-idf/export.sh" ]; then
  IDF_PATH="$HOME/esp/esp-idf"
fi
if [ -z "${IDF_PATH:-}" ]; then
  _pitrig_idf=$(find -L "$HOME/.espressif" -mindepth 3 -maxdepth 3 -path "*/.espressif/v*/esp-idf/export.sh" -type f 2>/dev/null | LC_ALL=C sort | tail -n 1)
  if [ -n "$_pitrig_idf" ]; then
    IDF_PATH="${_pitrig_idf%/export.sh}"
  fi
  unset _pitrig_idf
fi

if [ ! -f "${IDF_PATH:-}/export.sh" ]; then
  unset _pitrig_idf_wanted
  echo "idf-env.sh: no ESP-IDF found. Set IDF_PATH, or install one under ~/.espressif." >&2
  return 1 2>/dev/null || exit 1
fi
export IDF_PATH

_pitrig_idf_found=$(awk '/^set\(IDF_VERSION_(MAJOR|MINOR|PATCH) /{sub(/\)$/, "", $2); printf "%s%s", sep, $2; sep="."}' "$IDF_PATH/tools/cmake/version.cmake" 2>/dev/null)
if [ "v$_pitrig_idf_found" != "$_pitrig_idf_wanted" ]; then
  echo "idf-env.sh: warning: using ESP-IDF ${_pitrig_idf_found:-of unknown version} at $IDF_PATH; CI builds with $_pitrig_idf_wanted." >&2
fi
unset _pitrig_idf_found _pitrig_idf_wanted

if [ -n "${1:-}" ] && [ ! -f "$1/CMakeCache.txt" ] && [ -f "firmware/$1/CMakeCache.txt" ]; then
  echo "idf-env.sh: '$1' has no CMakeCache.txt here, but 'firmware/$1' does." >&2
  echo "  The build directory is read as a path from the current directory." >&2
  echo "  Use:  source tools/idf-env.sh firmware/$1" >&2
  echo "  or:   cd firmware && source ../tools/idf-env.sh $1" >&2
  echo "  Continuing would pick the default virtualenv, which that build directory" >&2
  echo "  may not have been configured with." >&2
  return 1 2>/dev/null || exit 1
fi

if [ -z "${IDF_PYTHON_ENV_PATH:-}" ] && [ -f "${1:-}/CMakeCache.txt" ]; then
  _pitrig_python=$(sed -n 's/^PYTHON:UNINITIALIZED=//p' "$1/CMakeCache.txt" | head -1)
  if [ -x "$_pitrig_python" ]; then
    IDF_PYTHON_ENV_PATH=$(dirname "$(dirname "$_pitrig_python")")
    export IDF_PYTHON_ENV_PATH
  fi
  unset _pitrig_python
fi

. "$IDF_PATH/export.sh"
