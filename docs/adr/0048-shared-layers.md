# ADR 0048: Shared Layers

Status: Accepted. Extends [ADR 0020](0020-screen-navigation.md).

## Context

A dashboard often draws the same widgets on several screens: a centre column,
a row of settings, a fuel slot, turn signals. Until now each screen held its
own copy. A copy costs the per-type pools and the payload a second time, and a
copied slot is a second slot, so its page and its control binding are separate
from the original. A 1024×600 dashboard built that way spent 64 of its 189
shapes and about 43 KB of its 144 KB payload on its Map screen's copies, and
some copies sit at another position on Map than on Primary.

## Decision

- The `dashboard` document gains `shared_layers`, up to four. A shared layer
  has an `id`, `screens` and `widgets`. Each `screens` entry names a screen by
  `id` and may give an `x` and `y` offset for that screen; `widgets` is a
  widget tree, as on a screen, with at most 64 widgets at its top level.
- A shared layer is drawn above the widgets of every screen it names. There is
  no layer below a screen: the screen's own background covers the whole
  display.
- On the board a layer is one LVGL object tree, composed once, under a
  full-display transparent root on the display's top layer. The root is moved
  behind the boot splash, takes no tap, and is hidden or moved to the screen's
  offset when navigation shows a screen, at the start of the transition. While
  the screens slide, the layer stays still.
- A widget on a layer is in the same pools as every other widget. Its frame
  carries the surface index `kMaximumScreens + layer`, so parents, z-order,
  validation and failure reports keep one index space; a failure in a layer
  reports `screen=4..7`.
- A layer's slot is one slot: its page, its `home_after_ms` and its control
  binding are the same on every screen that shows it. Widget ids are unique
  across screens and layers, a layer id is never a screen id, and a
  `goto_screen` or a control names a screen, never a layer.
- The hidden-screen gate of ADR 0020 also treats an object on a hidden layer as
  not shown, so a layer that the current screen does not name costs no draw
  time and no value computation.
- An incremental apply handles a widget change inside a layer like one on a
  screen. A change to `shared_layers` itself (count, ids, `screens`, offsets)
  recomposes.
- The schema version rises to 28.

## Consequences

- A widget shown on several screens costs its pools and payload once. The
  dashboard above goes to about 125 shapes and 100 KB, and a third screen that
  shows the same layers costs nothing more.
- A layer's widgets cannot be drawn below a screen's own widgets, and a layer
  that a screen shows at another offset jumps there when the transition starts.
- Static external RAM grows by about 1.4 KB per `ApplicationConfiguration`, two
  of which exist.
- Firmware older than schema 28 refuses a document with `shared_layers`. The
  configurator asks to update the board first, as for every schema change, and
  a board rolled back to such firmware draws its built-in dashboard until the
  next save.
- The editor lists shared layers after the screens. A screen's preview, its
  thumbnail and a template card draw the screen's widgets and then each layer
  that names it; a layer opened for editing is drawn over the first screen it
  names, which is dimmed.
