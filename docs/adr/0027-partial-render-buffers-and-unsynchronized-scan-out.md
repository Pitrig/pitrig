# ADR 0027: Partial Render Buffers and Unsynchronized Scan-Out

Status: Accepted. Changes the display buffering the drivers of the Guition
ESP32-4848S040 and the Guition JC1060P470C hand to the LVGL port, raises the
4848S040's pixel clock, and grows the `esp_lvgl_port` patch stack beside the
DSI cache-safe callback patch that
[ADR 0026](0026-ui-memory-in-external-ram.md)-era work introduced.

## Context

Both RGB and DSI boards rendered in direct mode with `avoid_tearing`: LVGL drew
into the panel's own frame buffers and every flush blocked until the panel
finished scanning the frame out. That bought tear-free frames at the price of
latency and frame rate, measured end to end (telemetry commit →
`LV_EVENT_REFR_READY`) with the debug `lat_us` probe over `@PR:DIAG`:

- The 4848S040's 10 MHz pixel clock scans 480×480 with its porches at 35.2 Hz,
  so the board could not exceed 35 fps whatever the CPU did, every flush waited
  up to a whole 28 ms scan, and a dashboard of eight changing readouts at 60 Hz
  telemetry showed values 29–36 ms after they arrived.
- The JC1060P470C's DSI panel scans at 60 Hz, and the flush wait averaged half
  a period; under 60 Hz telemetry the pipeline queued to 23–25 ms of latency.

Partial mode — LVGL rendering 40/60-line strips in internal DMA RAM and
`draw_bitmap` copying them into the scanning frame buffer immediately — was
measured on both boards: latency halved on the 4848S040 (29 → 15 ms) and
dropped to 6–12 ms on the JC1060P470C at a full 60 fps, and the render itself
got faster because blending into an internal-RAM strip beats blending into the
PSRAM frame buffer. Raising the 4848S040's pixel clock to 16 MHz (56.4 Hz scan,
with 480×20 px bounce buffers to keep the PSRAM-fed panel stable) lifted its
frame-rate ceiling from 35 to 60+ fps. The T-Display-S3's i80 panel never
waited for scan-out, so it is unchanged.

## Decision

- Both boards hand the port partial buffers (two strips in internal DMA RAM),
  `avoid_tearing = false`, `direct_mode = false`. The 4848S040 composes those
  strips tear-free into three PSRAM frame buffers (see the amendment on the
  RGB board below), with 480×32 px strips, 480×20 px bounce buffers and its
  pixel clock at 17.1 MHz.
- Widget updates tear in the JC1060P470C's opt-in partial mode
  (`sdkconfig.defaults.render-partial`): a strip lands in the frame buffer
  mid-scan, and for numeric readouts the artifact is a one-frame horizontal
  seam inside a glyph, judged worth 14–17 ms of latency on every value the
  dashboard shows. By default the JC1060P470C composes its strips tear-free
  (`PITRIG_DISPLAY_RENDER_FULL_STRIPS`; `PITRIG_DISPLAY_RENDER_DIRECT` is
  tear-free too), the 4848S040 always does, and the T-Display-S3 sends complete
  frames behind the panel's scan; only a T-Display-S3 panel whose scan row
  cannot be read is written without waiting and can show a diagonal seam on a
  full redraw (the amendments below). In the partial mode a screen change is the case the seam is not
  acceptable for — a
  slide invalidates the whole screen every frame and the seams read as the
  image breaking apart — so the navigation controller switches the display to
  tear-free rendering into the panel frame buffers for the duration of a
  transition (`lvgl_port_disp_set_tear_free`, the `tear-free-switch` port patch)
  and back to partial strips one refresh after the new screen has settled.
  DSI uses true direct mode, handed the buffer the panel is not scanning
  first — or the first transition frame paints in plain sight. RGB cannot
  render into its PSRAM frame buffers at all: blending is a read-modify-write
  through the cache, and with the 16 MHz bounce-buffer scan-out on the same
  bus the panel underruns — rows visibly sliding down the screen (direct and
  full mode both failed on the bench). So RGB keeps LVGL in partial mode, with
  the same internal-RAM strips and the same PSRAM traffic as the resting
  state, and the port's flush redirects each strip into the hidden frame
  buffer; the last strip of a frame that covered the whole screen swaps the
  buffers at the frame boundary. A frame that covered less does not swap — its
  strips wait in the hidden buffer for the next full animation frame, so a
  stray widget-only refresh cannot swap ghost content in. At rest the switch
  costs nothing; verified tear-free on both boards. The 4848S040 no longer
  takes this path: its strips are tear-free on every frame, so the switch
  refuses it, and the redirect remains only for an RGB panel that exposes no
  frame buffers to compose into.
- The JC1060P470C's DPI panel copies each strip with DMA2D
  (`esp_lcd_dpi_panel_enable_dma2d`, called once when the panel is created).
  Without it `esp_lcd_panel_draw_bitmap` falls back to a per-line `memcpy`
  that not only spends a core but competes for the same PSRAM the renderer is
  blending into; handing the copy to the 2D engine lifted every dashboard
  pattern by 33-92% (text_16 61->106 fps, shapes_96 57->107, all_widgets
  57->96) and dropped *render* time by half on top of that, because the
  bandwidth the copy was taking went back to the blender. It is the largest
  single lever measured on this board.
- On the JC1060P470C the flush itself leaves the render core: the
  `flush-worker` port patch adds a small queue and a worker task pinned to core 0
  that runs `esp_lcd_panel_draw_bitmap`, waits out the transfer and completes
  the flush, so the LVGL task hands a strip over and immediately renders the
  next one into the second buffer. Draw-task profiling attributed 27–58% of
  the render core to the flush; moving it lifted every measured dashboard
  pattern by 13–36% (text_16 50→68 fps, text_32 30→39, bars_24 38→48) and cut
  value latency ~20%. A mode switch drains the queue first, so a transition
  never races an in-flight strip.
- The ESP32-P4 build also runs its flash in QIO instead of DIO and its L2
  cache at 256 KB instead of 128 (`sdkconfig.defaults.esp32p4`), together
  +38–47% before the flush move — the render core was starving on code and
  frame-buffer fetch, not on arithmetic. The 256 KB cache costs 128 KB of
  internal RAM, and it still earns them in the full-strips mode: back at 128 KB
  the sixteen bench patterns drew 35 % slower on average (text_16 8.2 → 12.6 ms,
  graphs_6 27.3 → 39.9 ms), measured on 2026-11-23. In the partial mode that was
  measured under, it was paid for by
  shrinking the render strips from 60 to 40 lines (measured free: −0–2%),
  because with 60-line strips the second LVGL buffer no longer fits and startup
  lands in safe mode. That trade is the partial mode's alone: the default
  full-strips build keeps 60-line strips, and the driver picks 60 or 40 from
  `PITRIG_DISPLAY_RENDER_FULL_STRIPS`.
- `esp_lvgl_port` is patched by a stack of files under `firmware/patches/`,
  one concern each, in the order `apply_esp_lvgl_port_dsi_patch.cmake` lists
  them. The layers overlap, so the apply script checks the whole stack —
  forward, else reverse — in a temporary git index rather than one file at a
  time. The first, `esp-lvgl-port-2.8.0-dsi-cache-safe-flush.patch`, exists
  because upstream's DSI partial path defers `lv_disp_flush_ready` to the
  `on_color_trans_done` ISR, which under `CONFIG_LCD_DSI_ISR_CACHE_SAFE` must
  not reach flash-resident LVGL code or the PSRAM-resident display object. It
  mirrors the vsync path instead: the ISR only gives a semaphore held in
  internal RAM, and the flush callback waits on it and completes the flush
  from task context.
- What a debug build draws over the dashboard became a Kconfig choice
  (`PITRIG_DEBUG_OVERLAY`: full panel / FPS figure / nothing, default FPS).
  The full statistics panel blends a semi-transparent block over the widgets
  beneath it, which distorted every small-display measurement this decision
  was almost made against — with it on screen the T-Display-S3 measured 48 fps
  where 61 is real. The FPS figure is an opaque chip LVGL draws without
  touching anything under it, and its label is set only when the digit changes.

## Consequences

- Latency (commit → panel accepted) at 60 Hz telemetry, eight readouts:
  T-Display-S3 ~7 ms, JC1060P470C ~6 ms in partial mode. Sixty fps holds to
  roughly sixteen concurrently changing readouts on each board. The 4848S040's
  figures are in the amendment on the RGB board.
- The cost model of [runtime-performance.md](../runtime-performance.md)
  changes shape on the two boards: flush is a strip copy (2–4 ms a frame)
  rather than a scan-out wait — and on the JC1060P470C the copy runs on the
  core-0 worker, so `flush_us` there reads a hand-off of a few hundred
  microseconds and the frame budget is almost entirely render time. Figures in that document measured under direct mode are marked as such.
- A flash write during a flush is safe on the P4 only because the ISR touches
  nothing outside IRAM and internal RAM; the patches must be reviewed if
  `esp_lvgl_port` is upgraded past 2.8.0~1 (the apply script fails the build
  rather than guessing).
- The 4848S040 names its bounce buffers to the LVGL port (`bounce_buffers` in
  the driver configuration), because the port must bind the frame-complete
  event rather than vsync for the tear-free wait when bounce buffers stream
  the panel.
- The ESP32-P4's PPA is off (`LV_USE_PPA`): its blocking fills held the render
  core 168-445 us each while the software blender, fed by QIO and the larger
  cache, does the same work in a fraction of that — measured -13-25% frame
  rate on square-fill dashboards with the accelerator on, and a 32-readout
  grid of square panels at 22.8 ms a frame against 16.3 without. While it
  was on, rounded corners measured *faster* than square ones, because a
  rounded fill cannot go to the PPA. The PPA patch stays in
  `firmware/patches/` for a later re-evaluation.
- The JC1060P470C's buffering is a build-time choice
  (`PITRIG_DISPLAY_RENDER_MODE`): the strip-composed tear-free mode by default
  (see the amendment below), partial strips as the opt-out
  (`sdkconfig.defaults.render-partial`), and direct mode for a build that
  trades frame rate for rendering straight into the panel's PSRAM buffers. The
  driver reports the mode in its `driver::Configuration`, and the dashboard
  reads what follows from it through `display::composition()`: the tear-free
  builds skip the navigation controller's transition switching, and in the
  strip-composed mode a text widget redraws its whole width, which costs
  nothing there because each strip is copied as whole rows. The 4848S040's RGB
  strips take neither branch.
- Full-screen mode, which repainted the whole frame into PSRAM every frame, is
  removed and is not to be brought back. Even with a third panel frame buffer,
  the 512 KB L2 cache and two draw units it stayed 2-3x behind partial on every
  pattern, because repainting all 614k pixels into PSRAM is bandwidth-bound,
  and by 2026-11-17 its build no longer linked. The `dsi-triple-buffer` port
  layer keeps its full-refresh path, which nothing selects any more, because
  the fields it adds carry the later layers. `-O3` measured 1-2% behind `-O2`
  and stays rejected.
- The fourth option, `PITRIG_DISPLAY_RENDER_FULL_STRIPS` — now the default —
  is the tear-free mode closest to partial's frame rates. LVGL renders only the
  damage into 60-line internal-RAM strips; an AXI-GDMA channel carries each
  full-width strip into the hidden frame buffer and the CPU copies the narrow
  ones, while a reconcile task at the flush worker's priority brings the next
  buffer up to date on a second channel: as soon as a frame is queued it
  copies from that frame the rows the next buffer has missed, in pieces of at
  most 96 rows, and strips wait only for the pieces they overlap. The rows are
  what the worker itself wrote, kept per buffer in 8-row groups, so every
  write into a buffer is recorded, a frame copies only the rows the two frames
  before it changed, and the copy runs during the next frame's widget passes;
  while widened frames are drawn nothing is copied ahead. Every DMA
  wait carries a timeout that retires the engine to a CPU path rather than
  starving the pipeline into the watchdog. Reconciling only the stale
  rectangles was built first and removed — a bookkeeping gap showed as stale
  fill sectors on arcs — and the whole-frame copy that followed, fired at the
  frame's first strip, kept a dense screen waiting for it after its widget
  passes: the Endurance 7-inch main screen ran 48 fps. The DMA2D engine
  (`esp_async_fbcpy`) is rejected: it wedges on narrow PSRAM destinations and,
  rarely but reproducibly, on full-width copies under load. The frame's last
  strip queues the swap and
  waits for the previous one to latch: rendering past the panel measured well
  above 60 fps and was rejected by eye, because irregular dropped frames read
  as judder, so the pipeline paces to the panel and every rendered frame is
  shown once. Paced, everything that can render at 60 locks to the panel
  (text_only, text_16, shapes_96, sprites_24 at 56-59 fps); below it sit
  all_widgets 43, text_32 37, graphs_6 35 and text_64 23 — the remaining gap
  to partial is the tear-free tax of the DMA crossing and the reconcile.
- Because repainting the whole screen is sometimes cheaper than reconciling it
  — image blits are cheap per pixel, text blending is not, and no static
  feature predicts which — the port measures both modes and runs the cheaper
  by an EMA of frame cost, widening the damage to the whole screen when the
  full pass wins, which is always correct. Probing the loser costs a slow
  frame, so it runs only where that frame cannot be seen: never while the
  winner holds the panel rate, and otherwise only while the loser's own
  average fits the budget the pacing is quantized to. A mode never measured is
  always probed; what a changed dashboard clears, and the settle gate that
  keeps a composing screen out of the measurement, are in the amendment on
  mode economics below. The choice stays bistable on dashboards whose
  damage-drawn frames spend most of their time on narrow copies, because the
  render-side clock cannot see the worker's tail; charging that tail,
  charging only the measured stalls, taking the larger pipeline half and rare
  paced A/B trials were each built, and each fixed one dashboard while
  breaking another — the residual is an open item.
- The graph widget samples on a task of its own, below the render pipeline
  (priority 2 against the flush worker's 5 and the render trigger's 4): the
  first version sampled on the shared `esp_timer` task at priority 22, starved
  the render trigger's watchdog feed and rebooted the board every few minutes.
  It once sampled inside the repaint, which halved a 16 ms interval on a
  32 fps dashboard; sampling on the telemetry event restored the rate but
  handed the plot the feed's jitter, so each sample now lands on a schedule and
  a late arrival still plots where it belongs. `lv_value_precise_t` is an
  integer unless `LV_USE_FLOAT`, so the ESP32-P4 build enables it and the
  widget keeps a sixteenth of a pixel through the ring, or a slow trace steps
  a whole row at a time.
- Levers re-measured against this configuration and rejected, so they are not
  tried again: merging invalidated areas into full-width rows (−27-65%), a
  second software draw unit (−35-67%), LVGL fast-mem in IRAM on the P4
  (±0-2%; the fragment stays S3-only), floats in place of the value pipeline's
  doubles (±0%), a full-screen PSRAM draw buffer, 400 MHz (panic-loop on chips
  below rev 3), a 64-byte PPA burst, an asynchronous PPA-SRM blit draw unit
  for RGB565 image copies (the fixed ~250-400 µs per transaction exceeds the
  software copy at every widget-sized image), and flattening the text widget
  into one box-sized label (the added blended pixels cost more than the
  re-layout they save).
- The panel-side vsync no longer paces LVGL, so a fast producer can render
  more frames than the panel shows; the extra frames cost CPU but not
  correctness. The per-type widget caps stay a frame decision, judged with
  `@PR:DIAG` as before.

## Amendment: the strip-composed mode is the default

The JC1060P470C now defaults to `PITRIG_DISPLAY_RENDER_FULL_STRIPS`. Partial
became the opt-out, appended as `sdkconfig.defaults.render-partial`, which also
puts the L2 line back to 64 bytes; the 128-byte line the strip mode wants moved
into `sdkconfig.defaults.esp32p4`, and `sdkconfig.defaults.render-full-strips`
is gone, because a fragment that selects the default states nothing.

No measurement changed. What changed is the reading of the seam this decision
accepted: it was argued for numeric readouts, where a strip lands mid-scan
inside a glyph for one frame. The artifact is not confined to them — every
widget that redraws a large area shows it, and the transition switch covers
only screen changes — so the seam is a property of the mode rather than a tax
on digits. The strip-composed mode is tear-free everywhere at frame rates in
partial's league (paced to the panel at 56-59 fps on every pattern that can
reach it), so the default now buys that correctness at the frames per second
the figures above already priced.

Partial remains what a dashboard reaches for when it needs the last frames per
second and its updates are small; its cost model in
[runtime-performance.md](../runtime-performance.md) is unchanged, and so is
everything the RGB boards do.

## Amendment: the mode economics measure only a settled screen

The choice between repainting the whole frame and reconciling the untouched
rows was being made from contaminated samples. Both modes started at a seeded
30 ms, a probed mode ran three or four frames before it was judged, and an
eighth-weight average cannot move from 30 to a real 9 in that time — so
whichever mode was probed first won, deterministically, and the loser was rarely
probed again. Seeding each mode from its first frame instead moved the
synthetic patterns but left a dense dashboard's main screen choosing differently
from boot to boot: five boots of eight at 59 fps, three at 28. A 68-widget
composition exceeds `LV_INV_BUF_SIZE` on every frame until it settles, LVGL
then repaints the whole screen, and a whole-screen *partial* frame pays the
reconcile copy a widened frame skips — so every early sample is biased towards
widened, whatever the dashboard is really worth.

**Decision.** Nothing is recorded until the screen stops changing shape. A
settle gate stays shut until eight consecutive frames have covered less than
half the screen, or four seconds have passed, counted in time rather than
frames, for a dashboard whose ordinary damage really is the whole screen. While
it is shut the display draws what changed and reconciles the rest — right for
any damage — but nothing is measured and nothing is probed. Once open, each mode
seeds from the cheapest of its first four frames, because frame cost has a hard
floor and a one-sided tail. Two events that used to share one threshold are
told apart: ordinary drift in the winner's cost, by half, only stops the loser
being believed and lets it be probed again; a move by a factor of four means
the dashboard was replaced and shuts the gate. Composing a dashboard, at boot
or when a document is applied or saved, starts the choice again: the gate
shuts, both modes count as unmeasured, and the reconciled mode is drawn until
each is seeded afresh. Until a screen has been measured its frames are not held
for pacing, because the only cost at hand would be the previous screen's. A
cost the previous dashboard left above the probe budget otherwise kept the
loser from ever being measured again, so a new dashboard whose own cost held
level kept the slower mode. A mode not yet measured is probed within 128 frames
rather than the 1,024 a known loser waits. The cost a frame is charged is its
span minus the time slept in the flush wait, so the previous swap's hold cannot
leak into it ([ADR 0032](0032-burst-scheduled-frames.md)).

**Consequences.** That main screen is 59 fps on every boot of six (render 4.6
ms, latency 21 ms); over the debugger's sixteen stress patterns `shapes_96`
went 33 to 59 fps, `text_32_plain` 46 to 57, `text_32` 50 to 55, `bars_24` 47
to 51, and eleven did not move. Two pay for it — `full_screen_bar` 49 to 42 and
`indicators_12` 58.5 to 54 — because the gate delays electing the widened mode
on the screens that want it most. Restarting the choice on every composition
took the order out of it: the battery reads the same forward and reversed on
every screen but `full_screen_bar`, `all_widgets` applied after `graphs_6` runs
40 fps instead of 29.5, and `text_16` after `full_screen_bar` draws in 8.3 ms
instead of 15. A screen that redraws half the panel each frame waits four
seconds rather than 240 of its own frames, and none is held to 30 fps by the
cost of the screen before it: `graphs_6` reaches 29 fps within twelve seconds
of being applied instead of eighteen, and `indicators_12` applied after
`full_screen_bar` runs 54 fps from the start instead of 36
([performance-baselines.md](../performance-baselines.md)).

## Amendment: the RGB board composes tear-free too

The 4848S040 kept the seam the first decision accepted, even after the
JC1060P470C moved to the strip-composed mode. It now composes tear-free as
well, through its own port layer, `rgb-full-strips`. LVGL still renders the
damage into internal-RAM strips; the flush worker copies each strip into a
frame buffer the panel is not scanning, copies the areas the two previous
frames changed from the newest complete buffer, less the areas this frame
redraws, and hands the buffer to the driver, which latches it when the bounce
buffers wrap. Three frame buffers let LVGL draw the next frame while the last
one waits for its latch, and every frame is shown once. The areas a frame draws
are read at `LV_EVENT_RENDER_START`, after LVGL has joined them. They never
overlap the copied areas, so the worker copies those in the gaps between strips
and finishes before the swap. A frame whose strips do not add up to its areas
turns the subtraction off and redraws the screen once. The RGB path waits for
its flush on a semaphore the worker gives, not on the tick-polled wait the DSI
path keeps.

Three buffers also let LVGL run three frames ahead of the panel, and with a
feed at the panel rate that queue never drained: on `text_only` a value reached
the glass about 54 ms after it arrived, of which `lat_us` sees only the first
24. The port therefore measures every frame, from the moment LVGL resumes for
it to the hand-over less any wait on an earlier frame's latch, and the panel
period at each bounce-buffer wrap. A screen whose decaying peak frame cost plus
a margin stays 3 ms under the period for 60 frames running is light, and stops
being light the moment it comes within 1.5 ms. Before LVGL runs its timers on a
light screen, the port:

- waits until the telemetry burst has been quiet for 0.6 ms: the board's CH340
  bridge delivers a 14-line packet in about six pieces over 1.6 ms, and a frame
  started mid-burst is followed by another one for the rest;
- lets the queue drain to one waiting frame;
- when a frame is waiting and the next one would finish before it latches,
  starts the next one as late as it can still make the refresh after, so it
  draws fresher values for the same refresh. The margin starts at 2 ms, grows by
  0.5 ms whenever such a frame misses and shrinks by 0.25 ms after 64 that make
  it;
- with nothing in flight and no new line, sleeps until the next frame's start
  point, and a telemetry line wakes it at once, so a still screen wakes once a
  refresh instead of every 4 ms.

Screens that are not light keep the full queue: it absorbs their frame-to-frame
cost, where one frame missing its refresh would show as a repeat.

Six settings make it fit and fast:

- **480×32 strips instead of 480×40.** With 40 rows a debug image could not
  allocate its second strip: the main internal region was 7.7 KB short and the
  32 KB internal reserve holds 31.7 KB, so the display never came up; the
  product image had about 0.6 KB to spare. A 30,720-byte strip fits either
  region.
- **64-byte data-cache lines** (`sdkconfig.defaults.guition-esp32-4848s040`).
  Every PSRAM transfer moves in longer bursts: the bounce-buffer refill, the
  strip copies, the copied areas and LVGL's own reads. On the stress patterns
  frame rates rose by up to 23 % and core 0 load fell by up to 26 points. On
  the heaviest template the bounce-buffer interrupt ran more than 0.8 ms late
  four times a minute instead of nine, and twice with this whole amendment.
- **A 17.1 MHz pixel clock.** The panel refreshes at about 60.4 Hz instead of
  56.4, in step with a 60 Hz feed. 18 MHz (63.4 Hz) gained only on screens
  that already outran the feed and slowed the heavy ones, so it was rejected.
- **A 16-entry circle cache and the style cache.** `round-dial-480` draws
  circles of seven radii and LVGL kept the masks of four; the style cache is
  the one the JC1060P470C already uses. Together they take 12 % off that
  template's frame, pixel for pixel the same.
- **The light-screen scheduling above.** On a still screen core 1 falls from
  5.3 % to 1.9 % on `text_only` and from 9.2 % to 3.2 % on `round-dial-480`.
- **Code and read-only data in PSRAM** (`CONFIG_SPIRAM_XIP_FROM_PSRAM`).
  Without it every erase and write to flash — a font, image or firmware
  upload, a saved document — turns the cache off, the bounce buffers stop
  refilling, and the panel repeats one band of rows until the write ends. With
  it the cache stays on and the picture holds through an upload. Fonts and
  images are already drawn from their copies in external RAM, so nothing reads
  flash while it is written. Instruction fetches leave the flash bus as well:
  `round-dial-480` rose from 34 to 47–54 fps and `all_widgets` from 38 to 49,
  for about 0.7 MB of PSRAM (`docs/performance-baselines.md`).

Measured on a debug build with a 60 Hz feed, against the seamed partial mode
with the same 480×32 strips, before the scheduling and the caches (the
latencies are `lat_us`):

| Screen | Partial, 16 MHz | Tear-free, 17.1 MHz |
| --- | ---: | ---: |
| `text_only` | 111.1 fps, 5.4 ms | 60.4 fps, 24.3 ms |
| `text_16` | 59.9 fps, 26.7 ms | 60.4 fps, 23.4 ms |
| `huge_text_4` | 52.2 fps | 60.3 fps |
| `shapes_96` | 51.9 fps | 58.3 fps |
| `all_widgets` | 32.8 fps | 36.6 fps |
| `graphs_6` | 17.2 fps | 22.2 fps |
| `full_screen_bar` | 40.6 fps | 40.4 fps |
| `bars_24` | 37.5 fps | 34.0 fps |
| `indicators_12` | 38.9 fps | 30.3 fps |
| `guition-reference` template | 70.7 fps, 9.4 ms | 56.8 fps, 18.0 ms |
| `round-dial-480` template | 25.1 fps | 25.4 fps |

Frame rate stops at the panel's. Screens whose damage moves every frame, such
as `indicators_12`, pay for the copied areas on core 0. A full redraw after any
incremental frame was byte-identical to it on sixteen screens, and the same
frozen screen drew the same frame buffer, byte for byte, in both modes.

Packet to panel, read from a debug-build log of every burst, frame start,
hand-over and latch, before and after the scheduling, the caches and the arc
repaint described in `runtime-performance.md`:

| Screen | Before | After |
| --- | ---: | ---: |
| `text_only` | 54 ms, no repeats | 17 ms, 0.2–1 repeats/s |
| `round-dial-480` template | 180 ms, 25 fps | 90 ms, 38 fps |

The feed runs at 60.0 Hz and the panel at 60.4, so about 0.4 refreshes a second
have nothing new to show on any scheduling. `text_16`, `huge_text_4`,
`guition-reference` and `round-screen-480` are not light and keep their
latencies of 40–45 ms.

## Amendment: the T-Display-S3 sends complete frames behind the scan

The T-Display-S3's ST7789 scans its 320 rows along the long side of the
landscape picture, while the driver wrote that picture line by line across
them. Both moved at once, so a full redraw showed a diagonal seam in a new
place every time. The board has no tearing-effect line, but its read pin works:
the panel answers `GSCAN` with the row it is scanning.

The driver now takes LVGL's strips through `present` in the display interface,
which carries whether a strip ends the frame, so the driver knows nothing of
LVGL. Strips go into a PSRAM copy of the frame, full-width ones by DMA while
LVGL draws the next. After the last one each changed rectangle is turned into
the panel's row order, 32 rows at a time, and sent once the scan is far enough
past it, or not yet near it: writing a row is faster than scanning one. Panel
porches of 4 rows and the fastest frame rate bring a scan to about 8.1 ms,
where it took 16.4. The time of a row is measured at startup, and a panel whose
position cannot be read is written without waiting.

Arrival of a value at the board to the changed picture, on 880 fps video and
24 to 27 changes, with an experimental build of the same design (`±` is the
standard error):

| | Before | After |
| --- | ---: | ---: |
| Full screen, mean over it | 13.8 ± 0.2 ms | 13.7 ± 0.4 ms |
| Full screen, last part | 20.4 ms | 17.0 ms |

It costs about 22 KB of internal RAM for the two row buffers, about 3.5 KB for
the copy channel and 106 KB of PSRAM. Frames stop at the panel's rate: the
`lilygo-lap` lap time draws about 110 frames a second where it drew 200.
