# ADR 0020: Screen Navigation

Status: Accepted; completes the seam ADR 0014 left open. Amended in schema 7:
any widget may carry a tap that navigates, which narrows — but does not
remove — the rule that navigation is unauthored. Amended in schema 15: whether
the transition animates is authored too. Amended in schema 27: a screen can
leave the swipe loop. Amended by
[ADR 0027](0027-partial-render-buffers-and-unsynchronized-scan-out.md): the
controller now also switches the display into its tear-free rendering mode for
the duration of every transition and back one refresh after the new screen
settles, so the frame-rate trade the amendment below describes still holds but
the drawing underneath it changed. Extended by [ADR 0048, shared layers](0048-shared-layers.md): a shared layer
on the display's top layer is shown, hidden or moved when a screen is shown.

## Context

ADR 0014 made the screen an explicit composition primitive and then stopped one
step short on purpose: it said navigation, gestures, and transitions "require
their own decision", and it left a single function that resolves a configured
screen to an LVGL screen, returning the display's active screen for index zero
and nothing for any other index. `kMaximumScreens` has been 1 ever since, so the
structure has been carrying a screen count it never used.

Everything downstream of that function was already written for many screens. The
parser and the validator loop over screens, the control protocol reports a screen
index in its errors, geometry resolves each widget's parent from the widget's own
`screen_index`, and z-ordering already runs per screen. What was missing was a
second screen object and a reason to load it.

The reason arrived with input (ADR 0019). A driver on a Guition board can now
swipe.

## Decision

Raise the screen count to four and navigate between them by horizontal swipe,
by a widget's tap, and by the buttons, keys and screen rules of
[ADR 0038](0038-pc-buttons-drive-the-board.md).

Four is a navigation bound, not a memory one. A screen costs its reference table
because the widgets live in the dashboard pool, and the per-type caps stay
dashboard-wide budgets — four screens do not buy four times the widgets. What
bounds the count is how many screens a driver can plausibly reach mid-corner.

Screen zero remains the display's active screen and screens above it are created
and owned by the composition. The asymmetry is deliberate. The boot splash, the
initial black paint, and the forced-refresh invalidation all reach for the
display's active screen, and keeping index zero as that object leaves every one
of them correct without a second mechanism. Teardown loads screen zero before
deleting the screens it owns, because LVGL will not delete the screen that is
loaded.

Navigation is behaviour of the composition, and a screen carries one navigation
property, `in_loop`. The order is the order the screens are authored in,
movement wraps at both ends, and the gesture is the same on every screen. A
screen with `in_loop: false` is passed by: swipes and next or previous screen
skip it, a swipe on it does nothing, and only a screen rule, a `goto_screen`
tap, a show or hold screen button or the return home shows it, which is what
keeps an idle screen out of reach mid-race. The first screen and the home screen
stay in the loop, so the board always starts and returns somewhere a swipe can
leave.

The transition is LVGL's own animated screen load, which does not delete the
screen it leaves. Screens outlive navigation; only a configuration replacement
destroys them.

A full recomposition returns to screen zero. A rebuilt dashboard has new
screen objects, and continuing to show "screen three" across a document that may
no longer have one is a way to display a screen the author is not editing. An
incremental apply (ADR 0016) keeps the screen objects and so keeps the screen
being shown, which is what a live preview of an edit on that screen wants.

Widgets on screens that are not loaded are neither drawn nor computed. LVGL
already drops an invalidation whose object belongs to a screen that is neither
loaded nor animating out, so nothing hidden reaches the panel; on top of that,
the shared widget timers and the slot controller skip every instance whose
screen is neither active nor animating out, so a hidden widget does not read its
sources or format its value either. The gate this ADR once declared deliberately
unbuilt is built: it lives in the shared collection rather than in each widget
type, which is what made it cheap enough to be worth having.

Showing a screen wakes the timers and the slot controller once, so the screen
catches up on the pass that follows rather than on its next period. Graph widgets
are exempt from the gate: their sampler runs on a task of its own and the ring
it fills is drained by the render, so a graph that stopped rendering would
overflow the ring and come back with a hole in its history.
The widget state, bindings and LVGL objects all persist, so a screen returns
showing current values rather than being rebuilt.

A board without a digitizer reaches its other screens through PC buttons, its
own keys and screen rules (ADR 0038), not through an escape hatch in this
decision.

## Amendment: authored navigation

Introduced in schema 7.

Swiping is the whole of navigation only on a dashboard the driver can swipe on,
and only where a swipe is the gesture that fits. A readout that doubles as a
button — `LAP`, `PIT` — and a corner of the screen that goes back are both
things a dashboard wants to say, and neither is expressible by "the gesture is
the same on every screen".

So a widget may carry one **action**: `next_screen`, `previous_screen`, or
`goto_screen`. A tap on that object performs it.

The claim this replaces read "navigation is behaviour of the composition, not a
property in the document". What stays true is narrower and is what the original
decision was actually protecting: **the order of the screens, the swipe, and the
transition remain unauthored.** What this amendment authors is only which
objects also move the dashboard; which buttons and rules move it is
`dashboard.controls` (ADR 0038).

`goto_screen` names its target by the screen's `id`, not by its position. Ids
exist for exactly this — ADR 0013 kept them so that "selection, history, and any
future addressing survive reordering and deletion" — and a document that reads
`"screen": "pit"` says where a tap goes, which `"screen": 2` does not. The name
is resolved to an index once, in the composition, beside where a font family is
resolved and for the same reason: a tap looks nothing up.

A slot already spends its tap on cycling its pages, so a slot that carried an
action as well would give one tap two meanings. Validation refuses it rather
than ranking them.

A widget with an action on one of a slot's pages consumes the tap, and the slot
does not cycle. That is not a rule of its own — it is what event bubbling
already does, and it is the behaviour an author would expect from a button
drawn inside an area.

Bindings live in the navigation controller, which already owns the screens and
the active index, and are bounded at `kMaximumActions`, 32 for the whole
dashboard. They are
re-established after any rebuild: applying a configuration replaces a widget's
LVGL object, and the replacement carries neither the clickable flag nor the
callback.

## Amendment: authored transition

Introduced in schema 15.

The animated screen load draws both screens for every frame it runs: the one
arriving and the one being left, each composited at its own offset. A screen
carrying a handful of readouts absorbs that; a screen filled to the widget caps
does not, and the drop is visible for exactly as long as the swipe lasts — the
one moment the driver is looking at the transition rather than at a value.

So a dashboard carries `transition`: `slide`, the animation described above, or
`none`, which replaces the screen in a single frame. It governs every move
between screens, whether a swipe or a tap asked for it, and both paths reach it
through one function in the controller so the two cannot be drawn differently.

The claim this narrows read "the order of the screens, the swipe, and the
transition remain unauthored". The order and the swipe still are. The transition
is not, and what remains true of it is smaller: **there is one transition for
the whole dashboard, and it is a choice between animating and not.** Neither the
direction nor the duration is authorable — the direction is what the navigation
means rather than a preference, and a duration would be a third answer to a
question that has two.

Dashboard-wide rather than per screen, because the cost belongs to the pair. A
screen that declared itself instant would still be animated out of when the
driver swiped back to it from a neighbour that had not, so the property would
hold in one direction and quietly fail in the other. Naming the dashboard is the
only place the answer is the same whichever way the swipe goes.

The controller takes it as a setting rather than as a parameter of `attach()`.
A document may change how it moves and nothing else — an edit no widget pass
would notice — so every apply sets it, including the incremental one, which is
what lets the configurator's live preview show the change without a rebuild.

## Consequences

- A dashboard may hold up to four screens, and the driver swipes, taps or
  presses a button to move between them.
- Adding a screen costs a reference table; the widget budget is unchanged and
  still shared across every screen.
- The order of the screens and the swipe are fixed. Which objects move the
  dashboard is authorable, as one property per widget; which buttons, keys and
  rules move it, in `dashboard.controls`; whether the move animates, as one
  property for the dashboard; and whether a screen is in the loop, per screen.
- A dashboard dense enough to stutter mid-swipe has an answer that costs nothing
  at rest: `transition: none` removes the frames that draw two screens at once
  without touching what either screen holds.
- An empty transparent shape is an invisible rectangle that takes a tap, which
  is how "this corner goes back" is expressed without a widget to press.
- A tap target costs a binding and makes one object clickable; 32 of them is the
  dashboard-wide bound, and going past it is rejected as `invalid_widget` at
  `action`.
- On the T-Display-S3, which has no touch, only its two keys, PC buttons and
  screen rules move between screens; with none of them authored it shows only
  its first screen.
- The single function ADR 0014 named is still the only place that decides what an
  LVGL screen is, and screen zero still behaves exactly as it did.
- Hidden screens cost memory and nothing else — no draw time and no value
  computation — except for graphs, which keep sampling so their history stays
  continuous. A widget that has been off-screen shows the current value on
  return rather than a stale one, one refresh after the screen appears.
- Applying a configuration that needs a full recomposition is visible as a jump
  back to the first screen; an incremental apply stays on the current one.
- Transitions are LVGL's stock animations, and the choice between them is one
  bit. A per-screen duration, a second animation to pick from, or vertical
  navigation would each be a further extension of this decision.
