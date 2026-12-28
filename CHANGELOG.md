# Changelog

Changes to Pitrig, newest first.

Each entry is one short line: what changes for the user, without the details,
under **Added**, **Changed**, **Fixed** or **Removed**. It opens with a bold
label: `Configurator`, `SimHub plugin`, `Development`, `All boards`,
`Display boards`, or a board's name, several joined by commas. A released
heading names its firmware, as in `## 0.3.1 — 2026-11-02 — firmware 0.3.1`. The
configurator shows a board the entries for it, and its build fails on an entry
without a known label.

| Number | Source | Governs |
| --- | --- | --- |
| Configurator | `configurator/package.json` | The desktop application, and the release tag |
| Firmware | `firmware/version.txt` | The board image, reported by `@PR:INFO` |
| Configuration schema | `configuration/configuration_schema.json` | The documents a board accepts |

A firmware accepts one configuration schema. After a schema change the board
shows its built-in dashboard until its configuration is saved again; **Update
board** does that for you, and nothing is erased. A partition table change needs
a cable flash and erases the configuration, fonts and images. The first line of
a release says when either applies.

## Unreleased

The schema (29) and the partition table are the same, so a board keeps its configuration, fonts and images. With an older SimHub plugin the tab of a board says that an update is ready or that it is in safe mode only once the board has been chosen. Two Guition ESP32-4848S040 with older firmware are told apart by their USB ports, so when they change places their names and unsaved work do too.

**Added**

- **Configurator.** All boards are connected at once: they are tabs at the top, and you only choose which one to edit. SimHub keeps feeding the others.
- **Configurator.** Each board keeps its own unsaved work while you edit another one, after it is unplugged and after Pitrig is closed.
- **Configurator.** A board that was unplugged connects again by itself, also on another USB port.
- **Configurator.** A board can have a name of its own, and boards of the same model are numbered.
- **All boards, Configurator.** A board is known by its chip, so its name and unsaved work follow it to another USB port.

**Changed**

- **Configurator.** There is no Connect button, port list or speed any more. A port can still be chosen by hand under Add a board.
- **Configurator.** The Updates button is at the top right, beside Add a board.
- **SimHub plugin.** It tells the configurator the firmware of each board and whether it is in safe mode, so the tabs show it.

**Fixed**

- **Configurator.** While a lamp layer plays on the board, the Modules page says so instead of "not on the board".

## 0.7.0 — 2026-12-27 — firmware 0.7.0

Update the configurator, the SimHub plugin and the boards together; the schema (29) and the partition table are the same, so a board keeps its configuration, fonts and images. With an older plugin the new flags, the car alongside, the start lights and the fields made from SimHub properties or formulas stay empty, the game and the car do not change the LED profile, idle screens miss the class place and the lap colours once the game closes, and in LMU a full yellow flag can cover the new yellow flag by sector. A board with older firmware refuses the new lamp features, more lamp layers, pictures or settings than before, and the fields made from SimHub properties or formulas; the configurator offers to update it. An older configurator does not change a board that uses any of these, the new flags, the car alongside or the start lights, and asks for an update. A display board now refuses a damaged font file: configurator 0.6.5 and older do not name it, and the board has no fonts until a good set is saved. The notice about newer firmware on a board's screen first appears with the next release.

**Added**

- **Display boards.** Once after connecting, or after the game if one runs, the screen says for 15 seconds that SimHub or Pitrig on the PC has newer firmware for the board.
- **SimHub plugin.** The new Car controls tab gives a wheel knob exact positions: traction control, ABS, brake bias and more in LMU and Assetto Corsa, brake bias in AC EVO and ACC.
- **SimHub plugin.** Four new flags: full course yellow, one lap to green, furled black and disqualified (not checked in games yet).
- **SimHub plugin.** AMS2, AC EVO and RaceRoom send more flags, such as double yellow (not checked yet).
- **SimHub plugin.** New fields tell of a car beside you and show the start lights (not checked in games yet).
- **SimHub plugin.** Turn signals, headlights, the rain light, wipers and the starter come from every game SimHub reads them in (not checked yet).
- **SimHub plugin.** The anonymous usage statistics say why no board gets data while a game runs, such as a busy port.
- **SimHub plugin.** Status lists a USB port that may hold a Guition ESP32-4848S040, with a button that checks it.
- **Configurator.** Add layer opens a window with over 300 ready-made items for LED strips and matrices, shown as they move.
- **Configurator.** Lamp sets fill a whole device: leave out what you do not need and choose a look for each flag.
- **Configurator.** A rev bar for an LED matrix can be set up freely, or drawn lamp by lamp.
- **Configurator.** Four colour schemes repaint everything a lamp device got from Add layer.
- **Configurator.** Add layer has the four new flags, the start lights and a car alongside.
- **Configurator.** Add layer has a place won or lost, the best lap, a new incident and a cup at the finish.
- **All boards, Configurator.** The rules of a lamp layer can watch different fields, and need any or all of them.
- **All boards, Configurator.** A lamp layer can light for a while when a value changes, goes up or goes down.
- **All boards, Configurator.** Lamp layers can stand in groups with a shared switch and shared rules.
- **All boards, Configurator, SimHub plugin.** LED profiles show other lamp groups for each game and car, or at a button.
- **All boards, Configurator.** Lamp layers can fade in and out, and a bar can light its last lamp partly.
- **All boards, Configurator.** A lamp layer is transparent or not: its background can hide the layers below on the whole strip or matrix.
- **All boards, Configurator.** An LED matrix can show words and text fields in Latin capitals.
- **All boards, Configurator.** Each frame of a lamp picture can have its own time.
- **All boards, Configurator.** The colour order of an LED strip or matrix can be chosen.
- **All boards, Configurator.** An LED strip or matrix holds up to 48 lamp layers instead of 32, and 20 pictures instead of 8.
- **All boards, Configurator, SimHub plugin.** Any SimHub property, or an NCalc or JavaScript formula, can be a field for lamps and screens.
- **Configurator.** The Pictures tab has ready pictures to add.
- **Configurator.** An LED matrix can show which sector a yellow flag is in (ACC, LMU).
- **Configurator.** The T-Display lap timer, Round dial 480, Retro cluster and GF Rally Mode templates have a screen for when no game runs.
- **Configurator.** Closing Pitrig while it works on a board asks first.
- **Configurator.** The installer and the firmware archives carry the licences of the third-party code in them.

**Changed**

- **All boards.** The thin digit 4 on an LED matrix has straight strokes.
- **SimHub plugin.** The Buttons tab is now Board controls and says where its actions are set.
- **SimHub plugin.** The Status, Settings, Board controls and About tabs are drawn: the way of the data from the game to each board, a car with its temperature windows, and each button with its action.
- **SimHub plugin.** The class place, the places gained in class, the last pit stop and the colours of the last and best lap stay after the game closes, until a new session.
- **Configurator.** Names and descriptions of telemetry fields are in the language of the interface; the search finds both languages.
- **Configurator.** Widget, slot page, screen and lamp rules show comparisons in words, such as "at or above".
- **Configurator.** New, duplicated and pasted widgets, and widgets moved to a layer, appear on top of the others.
- **Configurator.** A lamp layer names what it paints and how it moves in words, such as "Built-in motion" or "Picture", and the drawings of an LED strip are called Pictures too.
- **Configurator.** The idle screen of the Endurance and Race templates shows the class place first, or the overall place when the class place is not known.
- **Configurator.** The 7-inch Endurance and Race templates hide the lamps whose data the game does not send.
- **Configurator.** Electron is updated with security fixes.

**Fixed**

- **SimHub plugin.** When SimHub closes during a game, the boards show what they have for the time without a game (not checked on a board yet).
- **SimHub plugin.** A Guition ESP32-4848S040 moved to another USB port is found again without opening the configurator.
- **SimHub plugin, Guition ESP32-4848S040.** The numbers no longer freeze after the board is plugged in again while SimHub runs.
- **Guition ESP32-4848S040.** A connected configurator no longer makes the board search all its memory every five seconds, which could lose incoming data.
- **SimHub plugin.** Laps left and fuel to finish no longer read too high when the leader will lap you.
- **SimHub plugin.** Tyre and brake averages leave out missing readings.
- **SimHub plugin.** With Custom Shaders Patch, Assetto Corsa shows the chosen traction control and ABS steps on cars that only showed 0 or 1.
- **SimHub plugin.** Weather icons match the cloud cover in iRacing and LMU.
- **SimHub plugin.** The track map shows no position numbers while a car ahead is in the garage, instead of wrong ones.
- **SimHub plugin.** A long driver name no longer cuts off the last columns of a row.
- **SimHub plugin.** A board handed back by the configurator always gets its telemetry.
- **SimHub plugin.** A board that restarts into or out of safe mode is noticed without replugging it.
- **SimHub plugin.** A preview on another computer no longer interrupts telemetry to a connected board.
- **SimHub plugin.** A button released while the game changes no longer stays pressed.
- **SimHub plugin.** Status shows a port that cannot be opened, and a board moved to another port is then found.
- **SimHub plugin.** A port the configurator holds no longer shows as used by another program.
- **SimHub plugin.** Settings no longer offers another port for the configurator, which cut the link between them.
- **All boards.** A held button is no longer released for a moment while data keeps coming.
- **All boards.** A lamp strip that lost power or caught a glitch shows the right picture again within a second.
- **All boards.** Lamps go dark when the board restarts on request.
- **All boards.** Lamp layers that watch the same field keep their order when they come on together.
- **Display boards.** A failed touch reading no longer restarts the board or turns one press into two.
- **Display boards.** A dashboard sent after one that failed to start is shown whole.
- **Display boards.** Rules, captions and sprites follow the running lap timer.
- **Display boards.** Graphs, track maps and captions with a clear or half-transparent background show the colour behind them, also on shared layers.
- **Display boards.** Car numbers on the track map leave no traces.
- **Display boards.** A rule colour keeps the background gradient, and a removed gradient disappears.
- **Display boards.** A rule that recolours the background of a graph or track map recolours its plot too.
- **Display boards.** A rule tints a picture also when its colour is the widget's border colour.
- **Display boards.** An arc gradient with a see-through colour fades out instead of turning white.
- **Display boards.** A sprite shows its chosen frame while its value is unavailable.
- **Display boards.** With predicted smoothing, a value that stops shows its true reading, and readings close together no longer make it jump.
- **Configurator, Display boards.** A damaged font file is refused when it is added or saved.
- **Configurator.** A shared dashboard with a damaged font opens and lists the font as missing.
- **Configurator.** A failed or cancelled save says when the board has lost its fonts or images, and how to restore them.
- **Configurator.** A save refused by a busy board no longer shows the board as having lost its fonts or images.
- **Configurator.** The table preview cuts rows that do not fit, as the board does.
- **Configurator.** A board reconnects after its link speed is changed, and the warning on the Protocol page says so.
- **Configurator.** Installing Pitrig finds a board with another link speed, and asks before erasing when nothing answers.
- **Configurator.** An installation no longer hangs when the cable is pulled.
- **Configurator.** The SimHub link starts by itself once its port is free.
- **Configurator.** A setup from an earlier release is converted part by part, and a part that cannot be converted is reported once, with the reason.
- **Configurator.** The SimHub plugin installs when the administrator question is answered late, or SimHub's folder has non-English letters.
- **Configurator.** Adding several fonts at once no longer fails.
- **Configurator.** An indicator without room for its lamps is reported before saving, with what to change.
- **Configurator.** A dashboard moved to a smaller display keeps room for its lamps, or names the indicator that has none.
- **Configurator.** A rule on a yes/no or flag field always shows its comparison.
- **Configurator.** The lists of the screen change rules are no longer cut in longer languages.
- **Configurator.** The hint of the screen change rules says that telemetry stops when SimHub closes, not when the game does.
- **Configurator.** The list of boards shows the whole name and screen size.
- **Configurator.** Lamp count, matrix size and picture size apply on Enter, so typing no longer cuts layers and drawings.
- **Configurator.** Layers of an LED matrix keep their place in the picture when the matrix is turned.
- **Configurator.** Show on the board lights the layers of flags too.
- **Configurator.** The Install Pitrig window opens from every page and stays open when you change the page.
- **Configurator.** A shared template carries the images and fonts of its settings and pages, and names what did not fit.
- **Configurator.** Tables scale when a dashboard moves to another screen size.
- **Configurator.** A fully transparent colour stays transparent instead of falling back to the default.
- **Configurator.** The preview shows gradients, see-through backgrounds and tinted pictures as the board does.
- **Configurator.** The preview draws a container's caption over its widgets, and a border with square fill corners over the content, as the board does.
- **Configurator.** The lamp preview follows the same rules as the board.
- **Configurator.** Live changes reach the board again after it refused one.
- **Configurator.** Templates with non-Latin names no longer replace each other.
- **Configurator.** Escape closes only the top window.
- **Configurator.** Ctrl or Cmd with 1 to 7 no longer changes the workspace behind an open window.
- **Configurator.** Renaming or deleting a screen or slot updates the buttons and rules that use it.
- **Configurator.** Screen links from an inserted template lead to the right screen when shared layers run out.
- **Configurator.** Duplicate and copy take the whole selection once, and Select all skips hidden and locked widgets.
- **Configurator.** Pasting again places the copy beside the original, not inside it.
- **Configurator.** A name or size being typed is kept when you click another widget.
- **Configurator.** Undo returns to a screen that exists.
- **Configurator.** Shortcuts work with a Cyrillic keyboard layout.
- **Configurator.** Widgets keep their place inside a container when both are dragged, and the container snaps by its own edges.
- **Configurator.** The preview shows repeated spaces.
- **Development.** The release check stops on changed firmware under an old version and on a changelog the build cannot read.
- **Development.** The generators stop on an unknown key in the configuration schema and the SimHub mappings.

## 0.6.5 — 2026-12-20 — firmware 0.6.5

Boards need no update, but the configurator changes that say "with this firmware" need it. The new tyre surface temperature needs this SimHub plugin, an older one leaves it empty, and configurator 0.6.0 does not open a dashboard that shows it or save to a board that holds one. The tyre carcass temperature in Le Mans Ultimate needs this plugin too, an older one leaves it empty.

**Added**

- **Configurator.** "Report a problem" at the bottom of the left column sends a problem report, with the details you choose, to the developer.
- **SimHub plugin.** "Report a problem" on the Status tab and in About sends a problem report, with the details you choose, to the developer.
- **SimHub plugin.** New field: the tyre surface temperature, the mean across the tread, in Le Mans Ultimate, Assetto Corsa and AC EVO.
- **SimHub plugin.** The tyre carcass temperature now works in Le Mans Ultimate.
- **Development.** `tools/release.py` prepares a release, and CI refuses one whose versions, changelog heading or telemetry records are incomplete.
- **Development.** The telemetry catalog fails when a released field changes its type, unit, text or the word of a code.
- **Development.** `python3 tools/check_all.py` runs every check of a release and names the contract files and the feat or fix commits without a changelog line since the last release.
- **Development.** A comment or a file over 300 lines in the firmware, configurator, plugin or tools code now fails the checks.
- **Development.** The checks open the last release's templates, and the files it saves from them, in the new configurator, check that the last release opens what the new one writes or calls it newer, and list what changed in the schema, the telemetry catalog and the protocol.
- **Development.** The checks fail when a hand copy of the board list, a board's facts, an asset limit or format version or the time formats differ between the firmware, the configurator and the build files.
- **Development.** The checks build the board's configuration code of this release and the last one for the computer, check what each takes of what both configurators save, and check that a board updated from the last release loads what it stored or Update board saves it again.
- **Development.** The checks also compare LED, button and link settings between this release and the last one.
- **Development.** The checks change the templates one value at a time and fail when the configurator saves what the board refuses, cannot open what the board takes, or reads back something other than what it saved.
- **Development.** The checks drive the SimHub plugin's lap, fuel and standings calculations through simulated races and fail when a plugin fix from 0.3.0 to 0.6.0 stops working.
- **Development.** The checks fail on a broken link or heading anchor between the markdown documents.
- **Development.** The checks fail when an English interface text changed after its translations were made.
- **Development.** The checks build each display board's dashboard for the computer and fail when a template, a test configuration or a template the last release saved does not start on its board, or another one cannot be applied live, also while the screen slides.

**Changed**

- **Configurator.** A shared layer is deleted with the "−" beside the "+", as a screen is, not from the inspector.
- **Configurator.** A 0.5.1 dashboard not yet opened in 0.6.0 keeps the old tyre surface temperature as the new field.
- **Configurator.** Every whole-number setting is checked against the range the board stores, so a value the board would refuse is caught before saving.
- **Configurator.** Dragging widgets on a large dashboard is faster, and problem markers now update when the mouse is released.
- **Configurator.** Update board takes firmware only from a release that lists its checksum.
- **Configurator.** Configuration problems, upload and size messages, counts and hints read as whole sentences in every interface language, with ids in the language's quotes and units on numbers.
- **Configurator, Display boards.** The memory check before Save to board uses the board's real free memory with this firmware, so a dashboard that fits is no longer refused, and a dashboard whose images need a larger free block than the board has is saved with a restart.
- **Configurator.** The app loads only the interface language in use, which makes it about 1.4 MB smaller.
- **Development.** CI runs on named Ubuntu and Windows images and an exact Python.

**Fixed**

- **Display boards.** A dashboard saved or applied while the screen slides to another is no longer refused, and the board no longer uses screen memory it has freed.
- **Configurator, Display boards.** With this firmware, Save to board sends a changed picture that has the same name and size as the one on the board.
- **Configurator, All boards.** With this firmware, the configurator notices a board that restarted on its own while connected and reads its fonts and pictures again.
- **All boards.** When the buttons cannot start after a configuration change, the board reports it and keeps the previous configuration running, instead of answering that it applied it.
- **Display boards.** A slot that returns to its first page after more than ten minutes is refused, as the configurator already did.
- **Display boards.** A save sent right after start-up no longer waits for the start-up logo's two seconds.
- **Display boards.** A dashboard change that starts or stops the lap timer while telemetry arrives can no longer crash the board.
- **Configurator.** A setting of the wrong kind, a list longer than the board holds and a table row on a field that is not text are caught before saving, instead of the board refusing the document.
- **Configurator.** A configuration whose PC buttons pass their limits opens, and Save to board names the limit.
- **Configurator.** A long PC button name typed with accented or non-Latin letters is cut to fit instead of stopping Save to board.
- **Configurator.** Reading a nearly full dashboard from a board no longer fails.
- **Configurator.** Messages about a draft for another board show board names instead of internal ids.
- **Configurator.** The preview reads game numbers and on/off values exactly as the board does.
- **Configurator.** In a small window the dashboard toolbar no longer covers its tabs, and range labels show a unit symbol such as % instead of an English word.
- **Configurator.** Save, Update board and the asset pages tell a lost link or no answer from a refusal or a busy board.
- **Development.** The debugger's bench shows the telemetry ticks it skips while another request holds the link.
- **Development.** A SimHub plugin built from the sources reports the release's version, not 0.1.1.
- **SimHub plugin.** A telemetry field the plugin does not know is named once in the SimHub log instead of being dropped silently.
- **SimHub plugin.** A document read the board refuses now stops at once; only a busy answer is asked again.
- **Development.** `tools/idf-env.sh` works in zsh when no ESP-IDF version is installed under `~/.espressif`.
- **Development.** A JC1060P470C built with the USB-Serial-JTAG fallback no longer loses telemetry sent faster than it reads it.

## 0.6.0 — 2026-12-14 — firmware 0.6.0

The configuration schema rises to 29, and the partition table is the same: after the board update, **Update board** saves the configuration again and nothing is erased. Dashboards with shared layers or a table need the new firmware, and so do dashboards that use the new fields, the `unavailable` rule, a sign-free number, the new clock parts or lap format, a screen out of the swipe order, a rule on silent telemetry, a change step, a following map, a colour with alpha or a slot page kept in the cycle by a rule. The flags and the standings now travel as one number and eight packed rows, so a board and the SimHub plugin must both come from this release: an older board with this plugin shows no flags or standings, and an older plugin leaves them empty on a new board. Telemetry fields are renamed and tidied up: files, templates and dashboards convert themselves when they open, and a board's saved dashboard converts when this configurator connects, with the old copy kept in Configs. Restart SimHub after the update: an older plugin leaves the new and changed fields empty and shows SimHub's °F and gallons as °C and litres. Temperatures reach the board in °C and fuel in litres: choose "as in SimHub" for a number that should follow SimHub's °F or gallons. Dashboards with an image that plays its frames or a pop-up that stays a set time, an LED layer with frame fading turned off, a turned display and the T-Display-S3's own buttons need the new firmware too, and after a rollback to older firmware the display is upright; an older configurator cannot open a dashboard with such an image, pop-up or LED layer. The configurator stops a save to a board on 0.5.1 or older: update the board first.

**Added**

- **Configurator.** New templates: Race and Rally for 7-inch boards, Rally and Endurance/Race (one for both) for 4-inch boards.
- **Display boards, Configurator.** An image with several frames can play them by itself, each for a set time.
- **SimHub plugin, Configurator.** The plugin shows a new Pitrig release, and its Update everything button updates the configurator, the plugin and the boards; it asks for the board's port and confirms before writing.
- **SimHub plugin.** Le Mans Ultimate sends wheel lock and spin, sector yellow flags, the wipers, the weather and whether a lap counts.
- **SimHub plugin.** The Status page says when SimHub still runs the old plugin and when a board cannot read its saved settings.
- **Display boards, Configurator.** A pop-up page can stay a set time from when its rule starts and then step aside, even while the rule still holds.
- **All boards, Configurator.** A looping LED picture fades from one frame into the next, so the matrix flags move smoothly; a layer can turn this off.
- **Display boards, Configurator.** The Firmware page can turn the display 180° for a board mounted upside down, at no cost in speed.
- **Configurator, SimHub plugin.** The Contact section links the Pitrig Discord server.
- **LilyGO T-Display-S3, Configurator.** The two buttons on the front of the board can change screens and pages and do every other action of the Controls page, without SimHub, and the PC sees them as gamepad buttons.
- **Configurator.** The Layers panel can list only the slots, with their pages as chips: a page shows on the canvas while you point at its chip, and an unfolded slot lists only the chosen page.
- **Configurator.** Unsaved work is kept while you edit and comes back after a crash or a restart.
- **Configurator.** A bar at the bottom of every page says how a save goes and why it failed, with Try again and Cancel.
- **Configurator.** A red chip names every problem of a dashboard and opens the widget, with or without a board.
- **Configurator.** While it looks for a board, the configurator names the port it tries, and with two boards it asks which one to use.
- **Configurator.** An empty canvas offers the first steps, and an empty dashboard the best starters for your board.
- **Configurator.** Without a game, the canvas and the template cards show sample values instead of zeros; a switch turns them off.
- **Configurator.** On the canvas, Cmd/Ctrl+L locks a widget, Alt+click reaches the one below, a style can be copied and pasted, and a double-click keeps a tool on.
- **Configurator.** The layer list has a search, shows how many widgets a group holds and marks the one with a problem.
- **Configurator.** On the Modules page, undo works on every tab, layers can be dragged and copied to another device, and lamps can be reached with the keyboard.
- **Configurator.** A wiring test and a test of all lamps that change nothing, a one-click limit to 500 mA, and the ready layers Low fuel and Pit now.
- **SimHub plugin.** The plugin says why a board does not answer, counts down to the next try, and says when a board is ready and which game feeds it.
- **Configurator.** A dashboard template can offer settings: in the editor, add a setting under Template settings, edit each choice on the canvas, and whoever uses the template picks the choices; older configurators open such a template as its base dashboard.
- **Display boards, Configurator.** Shared layers: widgets that several screens show, such as a centre column or a settings row, are stored once and keep their slot page on every screen.
- **SimHub plugin.** New fields: the cars one class place ahead and behind, a relative table around the player on track and the session's fastest lap.
- **Display boards.** A dashboard can hold 240 shapes instead of 128.
- **SimHub plugin.** New field: places gained in the player's class.
- **SimHub plugin.** New fields: the stint time and the lap of the stint.
- **SimHub plugin.** New fields: held tyre values, a pressure state per wheel and the front and rear compounds from the game or TeamLINQ.
- **Display boards, Configurator.** A table column can take its text colour from a state cell.
- **SimHub plugin.** Standings and relative rows carry the state of the last and best lap.
- **Display boards, Configurator.** A slot page can stay in the tap cycle only while a rule holds, so a page for data the game does not send is skipped.
- **All boards, Configurator.** Colours take an alpha channel, `#AARRGGBB` as in SimHub, and the colour picker gains an alpha slider.
- **SimHub plugin.** New fields: the game running and a race-start launch state.
- **SimHub plugin.** New fields: yellow flags by sector, the debris, slow-car, final-lap and double-yellow flags, DRS as one state, flashing headlights, iRacing incidents and their limit, and tyre and brake temperatures graded against from–to windows you can set in the plugin, one for dry tyres, wet tyres, front brakes and rear brakes.
- **SimHub plugin.** New fields: the lap time to show as the estimate, what it is based on, and whether the best lap is the session's fastest.
- **SimHub plugin.** A setting reads the lap estimate and delta, tyre pressures and temperatures, the fuel average and the fuel left from the Lovely Plugin's TeamLINQ data when it sends them.
- **Display boards, Configurator.** A styling rule, a slot page, a screen rule or a lamp can follow a value the game does not send.
- **Display boards, Configurator.** A screen can stay out of swipes and open only by a screen rule, and a screen rule can wait for telemetry to stop.
- **Display boards, Configurator.** A page that appears on a change can wait for a whole step, such as a whole degree.
- **Display boards, Configurator.** A track map can follow the player, zoom out with speed and write each car's position in its dot.
- **Display boards, Configurator.** New table widget: rows of packed text fields in columns, with the player's row and class colours, such as a standings table.
- **Display boards, Configurator.** A number can drop its sign, a clock can show its hours and minutes, its minutes or its seconds on their own, and a lap can keep its minutes under one (0:12.770).
- **SimHub plugin.** New fields: tyre compound, wheel locking and spinning, weather now and in 10 and 30 minutes, track condition level, last pit stop time, LMU virtual energy per lap, whether a game runs, each sector's gap, whether the map's cars come in race order, the hybrid deployment mode as a number and an eleven-row standings table around the player.
- **Display boards, Configurator.** Coded values show as words, such as the gear as N and R, and a number can follow SimHub's units ("as in SimHub").
- **Display boards, Configurator.** A number can keep a set count of digits as it grows: 5.23, 23.5, 235.
- **SimHub plugin.** New fields: SimHub's units, the current flag as a code and the session kind.

**Changed**

- **Configurator.** An Updates button in the header lists available updates, in place of the banner that moved the page.
- **Configurator.** In the layer list, the page buttons of every slot stay in its row and wrap on the right.
- **All boards, Configurator.** The rainbow on an LED matrix runs diagonally instead of row by row, and every LED rainbow shows each colour and each blend between two colours equally wide instead of pausing on red, green and blue.
- **Configurator.** The squares of the chequered flag on an LED matrix move evenly.
- **Configurator.** The Endurance templates keep every card, row and state in its own named group, for easier editing by hand.
- **Configurator.** A yellow sector in the 7-inch Endurance also shows on its best laps and lap review pages.
- **Configurator.** A click on the canvas selects the widget you see, not an empty slot or a hidden widget above it.
- **Configurator.** A widget dragged on the canvas stays in its group while the pointer is inside the group.
- **Configurator.** Dragging a selected widget on the canvas moves that widget, not the group around it.
- **Configurator.** Releases no longer carry a macOS build; Pitrig is released for Windows, and macOS can be built from source.
- **Development.** The configurator remembers the SimHub connection and can reset it.
- **Development.** The Protocol page shows one telemetry indicator instead of link measurements.
- **Configurator.** The idle line of the Endurance templates is a row of dashes that moves faster and evenly.
- **Configurator.** The Endurance wiper icon shows the speed, and the engine icon turns grey with the ignition off.
- **SimHub plugin.** In Le Mans Ultimate without TeamLINQ, the whole-tyre temperature and its grade follow the mean of the inner layer of the rubber.
- **SimHub plugin.** With Lovely Plugin installed, the Settings tab picks the first source, Pitrig or TeamLINQ, and the other fills what the first leaves empty; all the fuel figures come from one source, and laps left always from Pitrig.
- **Configurator.** My class in the Endurance templates no longer shows last lap times and the CLOSING or LOSING note, and its rows stand as in All classes.
- **Configurator.** The telemetry field list has short names, group and game filters, and the description of the field below it.
- **Configurator.** Positions, lap numbers and counts in the Endurance, Race and 4-inch templates change at once instead of gliding.
- **Display boards.** Widgets on a slot page that is not showing no longer take drawing time.
- **Guition JC1060P470C.** Busy screens, such as the Endurance main screen, draw more frames per second.
- **Configurator.** In the pit lane only LIMITER OFF blinks in the templates, and the 4-inch Endurance templates show it on a small plate.
- **Configurator.** Drizzle and heavy rain have clearer weather icons in the templates.
- **Configurator.** Fuel time in the 7-inch Endurance templates reads hours and minutes from one hour on.
- **Configurator.** The low-fuel banner of the 4-inch Endurance templates shows for 8 s, then steps aside.
- **Configurator.** The 4-inch damage page stays 4 s, and fuel from 100 l shows without a decimal.
- **Configurator.** A flag pop-up in the 7-inch Endurance templates shows above an alert pop-up.
- **Display boards.** With "As in SimHub" units, numbers show at least two decimals in bar and one in psi and gallons.
- **Display boards.** A pop-up for a change made while its screen was hidden no longer opens when the screen comes back.
- **SimHub plugin.** Fuel time is the fuel laps times the last clean lap, else the best lap, and fuel laps and time stay empty below 0.1 l per lap.
- **SimHub plugin.** Laps left follow the leader in a timed race, read 1 once the leader finishes and 0 once you finish.
- **SimHub plugin.** Laps left stay empty on the Assetto Corsa grid until the start.
- **SimHub plugin.** Fuel to finish leaves out the part of the lap already driven and reads 0 once you finish.
- **SimHub plugin.** A lap limit of 1000 laps or more counts as none, so such a race runs on its clock.
- **SimHub plugin.** Fuel at finish is the plain forecast at the line, without the margins.
- **SimHub plugin.** Damage hits and tyre averages start again with each session.
- **SimHub plugin.** In Le Mans Ultimate the optimal lap adds the best sectors of valid laps.
- **SimHub plugin.** Hybrid values stay at 0 % instead of disappearing.
- **Configurator.** One Save to board button, with the other ways to save under More; Cmd/Ctrl+S still saves a file and now says so.
- **Configurator.** Opening a file, using a template or loading from the board can be undone.
- **Configurator.** A failed connection says why and what to do next, and a Pitrig USB port is tried first.
- **Configurator.** A board in safe mode has a Save and restart button, and a board newer than Pitrig one that updates Pitrig.
- **Configurator.** The canvas stays in place when you select a widget, resize handles keep their size at every zoom and stand outside small widgets, and the grid pulls only near a line.
- **Configurator.** The toolbar over the canvas has two rows, and the align and distribute buttons are always in view.
- **Configurator.** While you drag a widget, Escape puts it back, Alt drops a copy, Shift keeps one direction, and a notice with Undo says when it moved to another group.
- **Configurator.** The telemetry picker searches by words and shows plain names first.
- **Configurator.** Templates made for your display come first, and Use opens the canvas.
- **Configurator.** A click on a lamp only shows its layer; lamps change only while Pick lamps is on.
- **Configurator.** The Modules page keeps the lamps in view beside their settings.
- **Configurator.** Matrix wiring is set with words and drawings, and Add run splits the last run in two.
- **Configurator.** A number outside its limits is marked and explained instead of being changed without a word.
- **Configurator.** A file that cannot be saved says why.
- **SimHub plugin.** A busy link port is tried again every 5 s, and number fields show their limits and refuse a wrong number.
- **Configurator.** The Controls page works like a game's controls screen: choose an action and press a button, with a question before a button is reused and a guide through the main actions.
- **Configurator.** Using another dashboard keeps the button actions that still apply to it.
- **SimHub plugin.** The Buttons tab tests a press and lists what each button does.
- **SimHub plugin.** The plugin's tabs are tidier and fit narrow and wide windows, and Settings says where the Lovely Plugin's values come from now.
- **Configurator.** The anonymous usage statistics also say which starter dashboard, display and settings a board uses; the switch on the Info page still turns them off.
- **Configurator.** Endurance shows sector and race flags, an idle screen, class pace, launch, DRS, iRacing incidents and the track wetness in percent, colours tyres by the plugin's temperature windows and brake cells only when warm or hot, shows tyre wear as a bar that turns orange below 50 % and red below 25 %, hides tyre wear, brake temperatures and the weather forecast a game does not send, skips the battery page without a hybrid, no longer swaps the weather row for the water and oil cells when the engine runs hot, and its TC, TC CUT, ABS, BB and MAP cells show NA and change to another setting on a tap.
- **Configurator.** The Endurance race page puts the class place first, with the overall place under it.
- **Configurator.** Endurance blinks at two speeds, at most 2.5 times a second, and Full holds the centre steady at the shift point.
- **Configurator.** Endurance shows the stint time and lap in place of the sector delta, colours the middle tyre number and the brake temperatures by the plugin's windows, and its waiting screen centres the logo without the START THE GAME line.
- **Configurator.** A dashboard file brings every image it carries, so a page chosen at Use draws its pictures.
- **Display boards.** A board keeps about 270 KB less memory for its dashboard and 6 KB less of its internal memory.
- **Display boards, SimHub plugin, Configurator.** The nine flags and the 35 standings fields are sent as one flag number and eight standings rows; dashboards keep their old field names, which the board and the configurator work out from the new fields.
- **Display boards, SimHub plugin, Configurator.** A dashboard carries the list of fields it reads, so a new field needs no new firmware.
- **Configurator.** A dashboard with renamed or retired fields converts itself when it opens, and the message after opening a file names what was removed.
- **SimHub plugin.** Temperatures reach a board of this release in °C and fuel in litres, whatever unit SimHub shows.
- **SimHub plugin.** The fuel margin can add reserve laps, and PIT NOW keeps them and waits for the first completed lap.
- **Display boards.** A board keeps about 63 KB less memory for its dashboards.

**Removed**

- **SimHub plugin, Configurator.** Fields that no game sends: engine power and damage, gearbox shifting and damage, session name and phase, stability control, push to pass, horn, speed limiter, suspension and gearbox damage, virtual safety car, penalty message, tyre surface temperature and flat spots, brake wear and ABS per wheel.

**Fixed**

- **Guition JC1060P470C.** The backlight turns off again before the board restarts.
- **Configurator.** Font weights, icon groups and other texts that stayed English or used a wrong word are translated.
- **Configurator.** Inspector labels are no longer cut off in Ukrainian, German and Polish.
- **Configurator.** The canvas zoom, grid and reach boxes show their range instead of silently changing a value.
- **Configurator.** Save progress shows kilobytes and megabytes instead of bytes.
- **Configurator.** Coloured borders show their own colour instead of the plain grey one.
- **Configurator.** A board unplugged during a save gives one notice: connect it and save again.
- **Configurator.** A broken kept draft that cannot be set aside is no longer reported as set aside.
- **Configurator.** The first install says that ESP32-P4 v3 chips are not supported yet, instead of a revision error.
- **Configurator.** Telemetry, button reports and the plugin's status from SimHub are no longer dropped when sent together.
- **All boards.** Dim LEDs no longer flicker while an LED picture moves, and on a small matrix or strip colours blend without visible steps.
- **LilyGO T-Display-S3.** Flags and other large changes no longer tear diagonally across the screen.
- **SimHub plugin.** A penalty shows a type in Le Mans Ultimate, Assetto Corsa and iRacing, an iRacing disqualification counts as one, and a further penalty reopens a closed alert.
- **SimHub plugin.** With TeamLINQ on, Assetto Corsa Competizione no longer shows valid laps as invalid.
- **Display boards.** A screen button no longer closes the idle screen: it picks the screen that appears after it.
- **Display boards.** A board no longer stays on its idle screen after a save.
- **Display boards.** A dashboard with groups inside groups no longer restarts the board.
- **Configurator.** Endurance Clean shows incidents, DRS, launch, yellow sectors, flag pop-ups and the weather in their places, not up to 20 px too low.
- **Configurator.** The grey engine icon of the Endurance templates no longer has a dark box behind it, and I/O tyre colours use 100 °C as the hot end; in Le Mans Ultimate M follows its own number too.
- **Configurator.** A busy port of another USB device no longer hides that no board was found.
- **Configurator.** A board with a special build on its service port is no longer offered a release that would cut its connection.
- **Display boards.** A bar with a see-through colour shows what is behind it instead of remains of an older picture.
- **SimHub plugin.** Assetto Corsa Competizione shows a race lap as invalid from the moment you leave the track, and the last lap colour and best lap follow it.
- **Configurator.** Lap, penalty and flag pop-ups in the 7-inch Endurance and Race templates leave after a few seconds instead of hiding the delta while their rule holds.
- **Display boards.** A board no longer stays on its idle screen when data flows again.
- **Display boards.** The lap timer stops when the game stops its lap time, for example while paused.
- **SimHub plugin.** LAST STOP counts only a stop entered from the track, not time in the garage or a move to the pit box through the menu.
- **SimHub plugin.** The standings keep your row when you are last of 11 or more cars.
- **SimHub plugin.** Class colours no longer swap at the session start, and a class rival just ahead no longer shows +1L.
- **SimHub plugin.** In Assetto Corsa Competizione a yellow flag no longer also raises a double yellow.
- **SimHub plugin.** The sector review no longer flickers as it ends.
- **Configurator.** With no car ahead, the 7-inch Endurance templates show a dash instead of an old gap.
- **Configurator.** A new binding starts in the new field's units, and the Units box recognises the templates' psi.
- **Configurator.** A button only holds a page that is out of its slot's loop, which the board would otherwise skip, and a new button on a row takes the row's kind.
- **Configurator.** The preview no longer keeps the last live values after SimHub closes.
- **SimHub plugin.** Laps left no longer flicker during a lap, and fuel to finish no longer jumps at the line.
- **SimHub plugin.** Checkered flag was shown no longer turns on from a flag before the race starts.
- **SimHub plugin.** Stint, energy and sector fields no longer stop in an Assetto Corsa race over laps.
- **SimHub plugin.** In the second lap of a timed race, laps left come from the all-time best, not the slow start lap.
- **SimHub plugin.** In the first lap of a race the fuel figures stay empty instead of a far too high fuel to finish.
- **Configurator.** A click on a widget no longer moves it.
- **Configurator.** A double-click on the canvas opens a container.
- **Configurator.** A right click on a widget opens its own menu and keeps the selection.
- **Configurator.** A board in safe mode can be saved to when nothing differs.
- **SimHub plugin.** With two boards, each board hears only its own buttons.
- **SimHub plugin.** The lap estimate no longer uses SimHub's session estimate before the session has a best lap.
- **SimHub plugin.** The class position in ACC no longer reads one place behind the overall position.
- **SimHub plugin.** Class standings, class rivals, the track map's ahead and behind cars and the gaps follow the live order, so they no longer name the wrong neighbour mid-lap.
- **SimHub plugin.** On the track map, a car a lap up or down is coloured so even when it is just behind or ahead of you on track.
- **SimHub plugin.** Practice and qualifying without a lap limit count as timed before the start, so a dashboard shows the session clock.
- **Display boards.** A value or a lamp strip no longer disappears under its own inset background, as in a lit setting box.
- **Configurator.** The preview no longer draws what a hidden group or box holds.
- **SimHub plugin.** A TC, TC cut or ABS level of −1 or below arrives as no value, so the dashboard shows its N/A text.
- **Development.** Every telemetry field names its wire id and `telemetry/released_wire_ids.json` keeps every id a release sent, so adding a field never renumbers the others.
## 0.5.1 — 2026-12-01 — firmware 0.5.1

Same schema and partition table: a board update keeps the configuration. A Guition JC1060P470C with the 2026 panel needs firmware 0.5.1, and this configurator to switch a board that already holds a dashboard.

**Added**

- **Guition JC1060P470C.** Boards with the panel sold since 2026 work; a board without a saved dashboard asks you to hold a tick on the picture that looks right.
- **Configurator.** The Firmware page sets which screen panel a Guition JC1060P470C drives.

**Changed**

- **Configurator.** The Firmware page lists what a board update changes without a click.

**Fixed**

- **Guition JC1060P470C.** The screen is reset through its own pin at start, no longer through the RS485 port's receive line.
- **Configurator.** A long label in an update's list of changes no longer runs into its text.
- **Configurator.** Install from a file refuses a firmware image made for another board, which would leave the board without a link.
- **Configurator.** A board whose newer firmware reports a value this version does not know still connects.
- **Configurator.** An ESP32-S3 DevKitC-1 takes four LED outputs, as its firmware does.
- **Configurator.** The time of the last update check is written in the interface language.
- **SimHub plugin.** A value that is not a number is no longer sent as the text "NaN".
- **SimHub plugin.** A field that fails to read no longer stops the stream to every board; the plugin logs it once.
- **Guition ESP32-4848S040, Configurator.** Save to board refuses UART pins or a port the board cannot use instead of storing them and losing the link.
- **All boards.** Safe mode no longer reads the stored dashboard and modules, so a document that crashes the board cannot keep it out of safe mode too.
- **All boards.** A live dashboard edit no longer resets held buttons, screen rules and the return-home timer unless the controls changed.
- **SimHub plugin.** A port a board once used is forgotten after three starts without a Pitrig answer, so another USB serial device there goes back to SimHub's Arduino scan.
- **Configurator.** Messages no longer name the removed Update board button.
- **Configurator.** A board whose newer firmware names fonts or images in a new way still connects.
- **Development.** Telemetry wire ids are locked in `telemetry/wire_ids.json`, so adding a field never renumbers the others.
- **All boards.** A live dashboard edit no longer makes a widget briefly draw another widget's field.
- **All boards.** A brightness step pressed just before Reset to factory is no longer stored again after the reset.
- **All boards.** A lap timer on a caption or an image frame now runs, and a lap timer on any field but the lap time is refused on every widget, as the configurator does.
- **Configurator.** A board, file or template holding a document an earlier version let through opens again; the Configs page names what to fix and Save to board waits for it.
- **Configurator.** A graph with no room for its plot, an image frame past the last and a lamp bound to an unknown field are caught before Save to board.
- **Configurator.** Two outputs with one id, a colour in another format, a number beyond one billion or a fractional serial speed is caught before Save to board, not refused by the board.
- **Configurator.** A gauge or indicator without a value is drawn at 0, as the board draws it.
- **Configurator.** An upload the board refuses fails at once instead of five seconds later.
- **Configurator.** Template thumbnails no longer restart the blinking and held styles of the live canvas.
- **Configurator.** Support details name a document state this version does not know as the board reported it.

## 0.5.0 — 2026-11-26 — firmware 0.5.0

Same schema and partition table: a board update keeps the configuration. Dashboards with the new field or a sweeping graph need firmware 0.5.0, and the 0.4.1 configurator cannot open a board that holds one. An older configurator does not list the templates this one saves.

**Added**

- **Display boards, Configurator.** A graph can sweep across its plot like a heart monitor instead of scrolling, which costs far less to draw.
- **All boards, SimHub plugin.** New field: the distance left to the end of the lap or the rally stage.
- **Configurator, SimHub plugin.** The Info page and the plugin's About tab link to the contact form on pitrig.com and show the email address.
- **Configurator.** The interface in Ukrainian, Korean, Polish, German and Spanish, taken from the system language or chosen on the Info page.
- **SimHub plugin.** Its pages in Ukrainian, Korean, Polish, German and Spanish, in the language the configurator uses.
- **Configurator.** A saved template's card shares it as one file; Open on the Templates page adds a received one.
- **Configurator.** Install Pitrig on the Firmware page flashes a board still on its factory firmware, or one whose firmware cannot update itself, over the USB cable.
- **Configurator.** Save to board stops when a dashboard's fonts and images will not fit in the working memory of a Guition ESP32-4848S040 or JC1060P470C, and says how much they need.
- **Development.** A firmware build fails when its static memory passes its board's ceiling in `tools/memory_budget.json`.
- **Development.** The `@PR:` and `@PT:` line prefixes are generated from one file, and CI fails on a prefix written by hand.
- **Development.** The debugger's bench has a Graphs 6 pattern that sweeps.
- **Development.** Debug builds report in `@PR:DIAG` how much the display port copies, by CPU and by DMA, and how long strips wait for it.

**Changed**

- **Guition JC1060P470C.** Colours and images match the configurator's preview: white is no longer blue and mid-tones are lighter; the screen is about a third dimmer.
- **Display boards.** LVGL 9.6 draws text faster, and busy screens show up to four more frames a second.
- **All boards.** About 14 KB more internal memory and 380 KB more external memory stay free for dashboards, fonts and images.
- **Display boards.** A graph keeps its samples instead of a picture of its plot, so it takes 2 KB of external memory at any size and draws faster, scrolling or sweeping.
- **Display boards.** A bar redraws only the part its value moves, unless it has both rounded corners and a gradient, so screens with many bars draw faster.
- **Configurator.** The T-Display lap timer starter has the Endurance look, with larger last and best times.
- **Configurator.** Saved templates, widgets too, keep their images and fonts in one file; removing an image from the PC no longer breaks them.

**Fixed**

- **Display boards.** Graph lines are smooth: no steps on gentle slopes or where the graph samples faster than its telemetry arrives, no notches at bends, and each sample sits exactly at its value.
- **Configurator.** Save to board, Update board, uploads and a restart wait for a board check or a live change instead of stopping with "another device operation is already running".
- **Configurator.** Messages about the font limit, update recovery, picture colours and board sync are correct and translated.
- **Configurator.** While Save to board, Update board or a restart runs, the other board actions are disabled and say what is running, and none can send its commands in between.
- **Configurator.** Saving to a board on older firmware says whether the board refused the dashboard, could not read it, did not finish the check or stayed busy.
- **Configurator.** Connecting right after a board starts no longer fails while it is still loading its fonts.
- **Configurator.** A board that answered late or stayed busy no longer reads as one that refused the dashboard, and a save the board stored without answering is not reported as failed.
- **Configurator.** Turning the Modules preview off always clears its values on the board.
- **Configurator.** A language change or an app update waits for a running board action before the app restarts.
- **Guition ESP32-4848S040.** A board restarted while it starts no longer hangs on its touch controller, and starts without touch if the controller does not answer.
- **Configurator.** A board set up by a newer Pitrig connects read-only, and a banner asks to update Pitrig.
- **Configurator.** Install Pitrig asks before it erases a JC1060P470C or a DevKitC-1 on a port that cannot show Pitrig, and refuses one that runs Pitrig there.
- **SimHub plugin.** In a timed race the fuel to finish, the fuel to add and the pit call count the laps to the flag, so the last stint no longer runs short.
- **Development.** Debug builds of the Guition ESP32-4848S040 no longer lose serial bytes, which broke font uploads and long commands.
- **Development.** A push to `release` no longer replaces the files of a published release.

## 0.4.1 — 2026-11-22 — firmware 0.4.1

Same schema and partition table: a board update keeps the configuration. Dashboards with the new fields or past the old limits need firmware 0.4.1, and an older configurator cannot open a board that holds one.

**Added**

- **All boards, SimHub plugin.** New fields: ACC's rain forecast, direction indicators, headlights, rain light and wiper speed.
- **SimHub plugin.** AC EVO sends its TC cut, headlights, direction indicators, rain light, wiper speed, oil temperature and pressure, and each tyre's inner, middle and outer temperature.
- **Configurator.** The field picker shows which fields AC EVO sends.
- **All boards, SimHub plugin.** New fields: standings around the player, overall and in the class, and the optimal lap.
- **SimHub plugin.** LMU's laps left on virtual energy.
- **All boards, SimHub plugin.** New fields: brake pad and disc life in ACC and AC EVO, and a hit counter for damage.
- **Configurator.** Endurance comes in two versions on one card, Full and Clean without on-screen shift lights; Use and Add ask which.
- **Configurator.** Endurance blocks switch to standings, best laps, a hybrid page and a damage drawing of the car; race control covers the delta.
- **Development.** A Guition JC1060P470C build option moves the link to the top USB port when native USB has no PC.
- **Display boards, Configurator.** Track map widget: the track being driven with every car on it, the sectors, the pit lane and the finish line.
- **SimHub plugin.** Sends the track map from SimHub's own map of the track, with the pit lane learnt from the cars that drive it.
- **Configurator.** Endurance has a second screen with the track map beside the centre column; swipe to it.

**Changed**

- **Configurator.** Endurance has shift lights across the top, telltales beside the gear and one row of controls.
- **All boards, Configurator.** A dashboard holds up to 240 text widgets, 24 slots, 128 shapes, 16 indicator strips and 192 KB.
- **Configurator.** Endurance marks the current lap INVALID as soon as it is cut.
- **Configurator.** Endurance shows brake pad and disc life in place of the brake temperature bar where the game sends them, and the damage view opens on every hit.
- **Configurator.** Endurance's track map screen no longer shows the water and oil temperature warnings.
- **Configurator.** Endurance's right wheels mirror the left in the brake pad and disc life bars: pads outside, discs inside.

**Fixed**

- **SimHub plugin.** A cut ACC lap shows INVALID as the last lap.
- **Configurator.** Endurance shows the fuel left at the finish in one colour at a time: red at 0.0 or below, amber to 0.5, green above.
- **SimHub plugin.** SimHub's Arduino port scan skips the Pitrig boards the plugin knows, so it no longer leaves a board on its USB-Serial-JTAG port in download mode.
- **Configurator.** A board on a USB-UART bridge or the USB-Serial-JTAG port reconnects as soon as it has restarted.
- **Configurator.** A screen with many slots lists them on more rows instead of past the toolbar's edge.
- **Guition JC1060P470C, LilyGO T-Display-S3, Espressif ESP32-S3-DevKitC-1.** A board sent data over USB without a pause no longer restarts after about ten seconds.
- **All boards.** A board starts with more stack to spare, which a large dashboard with a track map or slot conditions came close to using up.
- **SimHub plugin.** LMU's laps left on virtual energy leave out the part-lap from when SimHub started or the session changed.
- **SimHub plugin.** The track map keeps a bounded record of where sectors start, so a long session no longer grows it.
- **Configurator.** Saving to a board on older firmware first asks the board whether it accepts the configuration; if not, it names the firmware needed, offers Update board and leaves the board as it was.

## 0.4.0 — 2026-11-20 — firmware 0.4.0

Same schema and partition table: a board update keeps the configuration. Dashboards with the new options need firmware 0.4.0.

**Added**

- **Configurator.** **Share…** saves a dashboard with its images and fonts as one `.pitrigdash` file; **Open…** opens it.
- **Configurator.** `Save to board` installs the images a dashboard uses.
- **Configurator.** `Save to board` downloads missing Google fonts by itself.
- **Configurator.** New starter dashboard: GF Rally Mode, 480×480.
- **Configurator.** New starter dashboard: Endurance, 1024×600.
- **Configurator.** **Update board** lists what changes on that board.
- **Configurator.** Firmware that cannot update itself gets a link to the web flasher.
- **Configurator, Display boards.** Times without leading zeros, and a delta that always shows four digits.
- **Configurator, Display boards.** A sector over a minute shows as 1:38.4 and over ten as 10:06, so it keeps its width.
- **Configurator, Display boards.** A styling rule can recolour the widget's caption.
- **Configurator, Display boards.** A text widget can draw a missing value in its own colour.
- **SimHub plugin.** New field: places gained or lost since the start.
- **SimHub plugin.** New field: the working tyre temperature, the core where a game sends no inner, middle and outer, as ACC.
- **SimHub plugin.** ACC damage gives an approximate repair time for each zone and the whole car.

**Changed**

- **Guition ESP32-4848S040.** No more tearing; the screen refreshes at 60 Hz.
- **Guition ESP32-4848S040.** Values reach the screen faster: 17 ms instead of 54.
- **Guition ESP32-4848S040.** Busy screens draw faster.
- **Display boards.** Ring arcs that change colour redraw faster.
- **Display boards.** Circles, rings and arcs draw faster.
- **Display boards.** The boot animation is smoother and lighter.
- **Configurator.** Images stay in the PC image library until `Save to board`.
- **Configurator.** The Round dial 480 template has a new design.
- **Configurator.** The SimHub plugin panel shows only the plugin, its boards and what to do next.
- **Configurator.** The Transport section says what it is for.
- **Configurator.** The Configs page holds only files and one recent list; **Reset to factory** moved to Firmware.
- **Configurator.** Buttons have their own **Controls** tab: each button and what it does on one row.
- **Configurator.** Screen rules and the return home moved to the canvas, under **Automatic screen changes**.
- **Configurator.** The Firmware page shows the board's version and one update button.
- **Configurator.** The Info page shows versions with next steps, board health and details to copy.
- **SimHub plugin.** Hybrid modes show the name the game documents, or else the mode number.
- **SimHub plugin.** The engine map and the session type show what the game reports; damage reads in percent.
- **SimHub plugin.** Lap and delta colours compare with your class's best lap; sectors with the session's best.
- **SimHub plugin.** A finished lap's sectors stay on screen for five seconds.
- **SimHub plugin.** On a lap that sets your best, the delta to the best shows the gain over the previous one.
- **SimHub plugin.** Tyre pressure and wear, brake temperature and fuel read as missing while the game sends 0.
- **SimHub plugin.** The pit call stays off when the fuel lasts to the finish.
- **SimHub plugin.** Fuel level, use and laps show three significant figures.
- **SimHub plugin.** Repair time comes only from iRacing, which reports it.
- **Configurator, SimHub plugin.** Usage reports tell a new install from an update; only official builds send them.
- **Development.** Every dependency is pinned to one exact version; updates wait seven days and a review.
- **Development.** Lint rejects import cycles in the configurator.

**Fixed**

- **Configurator.** Images with soft edges look the same on the board as on the canvas.
- **Configurator.** `Save to board` puts back fonts and images the board lost.
- **Configurator.** A configuration without a link speed no longer cuts off the Guition ESP32-4848S040.
- **Guition JC1060P470C.** After a dashboard change the board keeps the faster drawing mode.
- **Guition ESP32-4848S040.** Saving to the board or updating it no longer garbles the screen.
- **SimHub plugin.** Usage reports name the right SimHub version.
- **SimHub plugin.** At a rolling start the laps remaining no longer jump before the line.
- **Configurator.** The installers include the licence of the bundled fonts.
- **Development.** The Guition ESP32-4848S040 debug image starts with a display again.
- **Development.** Build tools no longer use a vulnerable `minimatch`.
- **Development.** The configurator builds from a Windows checkout again.

**Removed**

- **Development.** The Guition JC1060P470C full-screen render mode.
- **Configurator.** Per-part tools, raw JSON and the change list on Configs; the Pitrig Debugger still has the first two.
- **Configurator.** Saving a named copy inside Pitrig; **Save…** writes a file, and old copies stay in the recent list.
- **Configurator.** The Race DDU starter dashboard.

## 0.3.2 — 2026-11-16 — firmware 0.3.1

Same firmware and schema: boards need no update.

**Added**

- **Configurator, SimHub plugin.** Anonymous usage reports; one switch on the Info page turns them off.

**Removed**

- **Configurator.** No more builds for Intel Macs and Linux.

## 0.3.1 — 2026-11-02 — firmware 0.3.1

Same schema: a board update keeps the configuration. In SimHub, switch off any
Custom Serial device on the board's port.

**Added**

- **SimHub plugin.** New plugin page with Status, Settings, Buttons and About tabs.
- **SimHub plugin.** The plugin works out more values: positions, fuel, deltas, sectors, pit call.
- **All boards, SimHub plugin.** Seven new fields: damage grades, repair time, track condition, rain forecast.
- **Configurator.** **Units** in the inspector: speed, temperature, pressure, fuel and revs.

**Changed**

- **All boards.** Room for 350 telemetry fields instead of 256.
- **Configurator.** Bundled dashboards show tyre pressure in psi.
- **SimHub plugin.** Settings apply at once and keep the session.

**Fixed**

- **Guition JC1060P470C.** Wide values no longer leave digits beside their widget.
- **SimHub plugin.** Tyre and oil pressure no longer depend on SimHub's display units.

**Removed**

- **Configurator.** The Custom Serial Device profile and its export.

## 0.3.0 — 2026-10-27 — firmware 0.3.0

New schema 27: after the update the board shows its built-in dashboard until
its configuration is saved again. **Update board** does this for you.

**Added**

- **Configurator.** **Update board** backs up, installs, restarts and restores the configuration in one step.
- **Configurator.** Checks for updates daily and installs itself on Windows.
- **Configurator.** **Download and update** gets the firmware for the connected board.
- **Configurator.** **Update plugin** replaces an old Pitrig plugin in SimHub.
- **All boards, SimHub plugin.** PC buttons and a switch change screens and pages, dim the display and LEDs.
- **All boards, SimHub plugin.** Screens can come forward on a game event, such as the pit lane.
- **Configurator.** **Buttons** page: name, assign and test up to 16 buttons.
- **All boards, Configurator.** A slot can go back to its first page after a while.
- **All boards.** Conditions can follow one button with `bit_set`.
- **SimHub plugin.** The plugin finds the board and feeds it; the Windows installer adds it to SimHub.
- **Configurator.** The configurator works while SimHub runs.
- **Configurator.** Live values in the previews and the telemetry catalog.
- **All boards, SimHub plugin.** New field `engine.shift_progress` for shift-light bars.
- **All boards, Configurator.** An LED layer covers any set of lamps, in several parts.
- **All boards, Configurator.** LED animations drawn frame by frame.
- **All boards.** Five more LED animations: comet, theater chase, sparkle, strobe and bounce.
- **All boards.** **Switch-off margin** stops LED layers flickering at a threshold.
- **Configurator.** A large lamp preview with a simulator; **Show on the board** tries it on the real LEDs.
- **Configurator.** The layer list groups layers and marks problems.
- **All boards, SimHub plugin.** Game data for ACC, AC, iRacing and LMU: damage, weather, electronics, hybrid, penalties.
- **Development.** A development build of the plugin writes a trace log.

**Changed**

- **SimHub plugin.** Shift points follow the car's own values where the game reports them.
- **Configurator.** The shift-lights preset uses `engine.shift_progress`.
- **Configurator.** The lamp preview shows colours at full strength.
- **All boards, Configurator.** Strip layers use `parts` instead of `from` and `count`; files convert on open.
- **Configurator.** Race DDU timers show `00:00.000` instead of `N/A` before data.
- **Configurator.** The dashboard-only SimHub profile includes speed and lap time when needed.

**Fixed**

- **SimHub plugin.** 43 fields that were always empty now carry game data.
- **All boards, Configurator.** A blinking LED layer can cover the layers under it (**Covers**).
- **SimHub plugin.** Class position matches position in a single-class race.
- **SimHub plugin.** Fuel fields stay empty until measured, so fuel warnings do not fire on the grid.
- **SimHub plugin.** `session.time_remaining` is empty before a lap race starts.
- **SimHub plugin.** A first lap or sector counts as a personal best.
- **Configurator.** Commands are sent again when the board is busy.
- **Configurator.** The safe-mode notice no longer squeezes the page.
- **Configurator.** Long property names wrap instead of being cut.
- **Configurator.** Dependencies updated for published vulnerabilities.

## 0.2.0 — 2026-10-18 — firmware 0.2.0

Same schema: a board update keeps everything. Export the SimHub profile again
for the new fields.

**Added**

- **All boards, Configurator.** Shift lights per gear: `engine.shift_percent` and `engine.redline_reached`.
- **All boards, Configurator.** Pace status for the lap and sectors: yellow, green, purple.
- **All boards, Configurator.** Fuel left at the finish and a pit-now flag.
- **All boards, Configurator.** Tyre and brake averages over the last laps.
- **Configurator.** The profile export sets the fuel reserve and the laps to average.

**Changed**

- **Configurator.** The shift-lights preset follows the current gear's shift point.
- **Configurator.** `session.lap.last_delta_best` compares with the best before the last lap.
- **Configurator.** Gaps and positions come from SimHub's leaderboard; class position works in multi-class.
- **Configurator.** The sector delta is live.
- **Configurator.** Fuel to add keeps the reserve and fits the tank.
- **Configurator.** Computed fields send nothing while no game runs.

**Fixed**

- **Configurator.** The black-and-orange mechanical flag reaches the board.
- **Configurator.** Eleven fields that were always empty now carry values.
- **Configurator.** Zero sector and best times read as empty.
- **SimHub plugin.** 60 Hz fields update on every tick and never stay stale.

## 0.1.1 — 2026-10-04 — firmware 0.1.1

Same schema: a board update keeps everything.

**Changed**

- **Configurator.** Own dialogs and drop-down lists; destructive actions show a red button.
- **All boards.** Smoother LED fades.
- **Configurator.** The Windows installer is named `Pitrig-Setup-<version>.exe`.

**Fixed**

- **Configurator.** Drop-down lists on Windows open after a dialog.
- **Configurator.** Dependencies updated for a published vulnerability.

## 0.1.0 — 2026-09-14

First release, schema 26: an ESP32 board becomes a sim racing dashboard.

**Added**

- Four boards: LilyGO T-Display-S3, Guition ESP32-4848S040, Guition JC1060P470C, ESP32-S3-DevKitC-1 (LEDs only).
- A dashboard editor with widgets, conditional styles, screens and a live preview.
- A template library and layout transfer between boards.
- A font library, sent to the board on save.
- 228 telemetry fields from a SimHub Custom Serial profile.
- RGB LED strips and matrices.
- One USB cable for telemetry, configuration and a gamepad.
- Firmware updates over USB, with rollback.

**Known limits**

- No buttons or encoders yet.
- Nothing is signed: on macOS run `xattr -dr com.apple.quarantine` once.
- One serial port, one program: close the configurator before the game.
