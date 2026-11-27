/**
 * The app's icons, stored as SVG path data and drawn by `Icon` in controls.tsx.
 *
 * They are Material Symbols (https://fonts.google.com/icons) in the Sharp
 * style at weight 300, optical size 24, unfilled. Sharp corners and a thin
 * line match the rest of the UI. Material Symbols are licensed under the
 * Apache License 2.0.
 *
 * To add an icon:
 * 1. Find it on fonts.google.com/icons with the style set to Sharp, weight
 *    300, grade 0, optical size 24, fill off, and download the SVG. The same
 *    file is in the google/material-design-icons repository at
 *    `symbols/web/<name>/materialsymbolssharp/<name>_wght300_24px.svg`.
 * 2. Copy the `d` attribute of its single `<path>` into the table below,
 *    under a name that says what the icon means in this app.
 *
 * If Material Symbols has nothing suitable, draw one to match: a 960 unit
 * square with the origin at the bottom left of the artwork (the viewBox is
 * `0 -960 960 960`), square corners, 60 unit strokes, as a single filled path.
 */

/** Every icon uses this viewBox, which is how Material Symbols are drawn. */
export const ICON_VIEW_BOX = '0 -960 960 960'

export const ICONS = {
  /** Material Symbols `add`: increase, octave up. */
  add:
    'M450-450H220v-60h230v-230h60v230h230v60H510v230h-60v-230Z',
  /** Material Symbols `remove`: decrease, octave down. */
  remove:
    'M220-450v-60h520v60H220Z',
  /** Material Symbols `close`: close a popover. */
  close:
    'M256-213.85 213.85-256l224-224-224-224L256-746.15l224 224 224-224L746.15-704l-224 224 224 224L704-213.85l-224-224-224 224Z',
  /** Material Symbols `abc`: note names on the keys. */
  noteNames:
    'M645.39-366.15v-227.7h187.69V-520h-47.69v-26.15h-92.31v132.3h92.31V-440h47.69v73.85H645.39Zm-259.24 0v-227.7H550L573.85-570v66.15L550-480l23.85 23.85V-390L550-366.15H386.15Zm47.7-137.7h92.3v-42.3h-92.3v42.3Zm0 90h92.3v-42.3h-92.3v42.3Zm-306.93 47.7v-227.7h187.69v227.7h-47.69V-430h-92.31v63.85h-47.69Zm47.69-111.54h92.31v-68.46h-92.31v68.46Z',
  /** Material Symbols `123`: scale degrees on the keys. */
  degrees:
    'M227.69-366.15v-180h-60v-47.7h107.69v227.7h-47.69Zm137.7 0v-131.54h120.76v-48.46H365.39v-47.7h168.46v131.54H413.08v48.46h120.77v47.7H365.39Zm238.46 0v-47.7h120.77v-48.46h-80.77v-35.38h80.77v-48.46H603.85v-47.7h168.46v227.7H603.85Z',
  /** Material Symbols `keyboard`: play from the computer keyboard. */
  typing:
    'M100-220v-520h760v520H100Zm60-60h640v-400H160v400Zm164.62-44.62h310.76v-70.76H324.62v70.76Zm-120-120h70.76v-70.76h-70.76v70.76Zm120 0h70.76v-70.76h-70.76v70.76Zm120 0h70.76v-70.76h-70.76v70.76Zm120 0h70.76v-70.76h-70.76v70.76Zm120 0h70.76v-70.76h-70.76v70.76Zm-480-120h70.76v-70.76h-70.76v70.76Zm120 0h70.76v-70.76h-70.76v70.76Zm120 0h70.76v-70.76h-70.76v70.76Zm120 0h70.76v-70.76h-70.76v70.76Zm120 0h70.76v-70.76h-70.76v70.76ZM160-280v-400 400Z',
  /** Material Symbols `settings_input_svideo`: MIDI input (a DIN connector). */
  midi:
    'M479.88-100q-78.03 0-147.33-29.9-69.29-29.9-121.02-81.63-51.73-51.73-81.63-121.02-29.9-69.3-29.9-147.33 0-78.98 29.96-147.97 29.96-69 81.58-120.61 51.61-51.62 121-81.58T479.88-860q78.89 0 147.93 29.96t120.65 81.58q51.62 51.61 81.58 120.61Q860-558.86 860-479.88q0 78.03-29.96 147.38t-81.58 120.96q-51.61 51.62-120.61 81.58Q558.86-100 479.88-100Zm.12-380Zm-180 30.77q21.15 0 35.96-14.81 14.81-14.81 14.81-35.96t-14.81-35.96q-14.81-14.81-35.96-14.81t-35.96 14.81q-14.81 14.81-14.81 35.96t14.81 35.96q14.81 14.81 35.96 14.81Zm360 0q21.15 0 35.96-14.81 14.81-14.81 14.81-35.96t-14.81-35.96q-14.81-14.81-35.96-14.81t-35.96 14.81q-14.81 14.81-14.81 35.96t14.81 35.96q14.81 14.81 35.96 14.81Zm-300 180q21.15 0 35.96-14.81 14.81-14.81 14.81-35.96t-14.81-35.96q-14.81-14.81-35.96-14.81t-35.96 14.81q-14.81 14.81-14.81 35.96t14.81 35.96q14.81 14.81 35.96 14.81Zm240 0q21.15 0 35.96-14.81 14.81-14.81 14.81-35.96t-14.81-35.96q-14.81-14.81-35.96-14.81t-35.96 14.81q-14.81 14.81-14.81 35.96t14.81 35.96q14.81 14.81 35.96 14.81Zm-180-340h120q21.77 0 36.27-14.5 14.5-14.5 14.5-36.27 0-21.77-14.5-36.27-14.5-14.5-36.27-14.5H420q-21.77 0-36.27 14.5-14.5 14.5-14.5 36.27 0 21.77 14.5 36.27 14.5 14.5 36.27 14.5ZM480-160q133 0 226.5-93.5T800-480q0-133-93.5-226.5T480-800q-133 0-226.5 93.5T160-480q0 133 93.5 226.5T480-160Z',
  /** Material Symbols `warning`: panic, stop all sound. */
  panic:
    'M74.62-140 480-840l405.38 700H74.62ZM178-200h604L480-720 178-200Zm302-47.69q13.73 0 23.02-9.29t9.29-23.02q0-13.73-9.29-23.02T480-312.31q-13.73 0-23.02 9.29T447.69-280q0 13.73 9.29 23.02t23.02 9.29Zm-30-104.62h60v-200h-60v200ZM480-460Z',
  /** Material Symbols `graphic_eq`: frequency readout. */
  frequency:
    'M295-257.69v-444.62h60v444.62h-60ZM450-100v-760h60v760h-60ZM140-413.85v-132.3h60v132.3h-60Zm465 156.16v-444.62h60v444.62h-60Zm155-156.16v-132.3h60v132.3h-60Z',
  /** Material Symbols `expand_more`: collapse a panel downward. */
  collapse:
    'M480-358.46 253.85-584.62 296-626.77l184 184 184-184 42.15 42.15L480-358.46Z',
  /** Material Symbols `expand_less`: expand a collapsed panel upward. */
  expand:
    'm296-358.46-42.15-42.16L480-626.77l226.15 226.15L664-358.46l-184-184-184 184Z',
  /** Material Symbols `tune`: open settings for a control. */
  settings:
    'M450-130v-220h60v80h320v60H510v80h-60Zm-320-80v-60h220v60H130Zm160-160v-80H130v-60h160v-80h60v220h-60Zm160-80v-60h380v60H450Zm160-160v-220h60v80h160v60H670v80h-60Zm-480-80v-60h380v60H130Z',
  /** Material Symbols `play_arrow`: hear a note or chord. */
  play:
    'M340-236.16v-487.68L723.07-480 340-236.16ZM400-480Zm0 134 210.77-134L400-614v268Z',
  /** Material Symbols `keep` (formerly `push_pin`): keep something marked on the instruments. */
  pin:
    'M620-471.54 691.54-400v60H510v220l-30 30-30-30v-220H268.46v-60L340-471.54V-760h-40v-60h360v60h-40v288.46ZM354-400h252l-46-46v-314H400v314l-46 46Zm126 0Z',
  /** Material Symbols `chevron_left`: towards the left, such as pulling the dock out or moving an item earlier. */
  left:
    'M560-253.85 333.85-480 560-706.15 602.15-664l-184 184 184 184L560-253.85Z',
  /** Material Symbols `chevron_right`: towards the right, such as pushing the dock away or moving an item later. */
  right:
    'm517.85-480-184-184L376-706.15 602.15-480 376-253.85 333.85-296l184-184Z',
  /** Material Symbols `stop`: stop playback. */
  stop:
    'M320-640v320-320Zm-60 380v-440h440v440H260Zm60-60h320v-320H320v320Z',
  /** Material Symbols `repeat`: loop playback. */
  loop:
    'M286.15-100 140-246.15l146.15-146.16 42.16 43.39-72.77 72.77h430.61v-160h60v219.99H255.54l72.77 72.77L286.15-100Zm-72.3-423.85v-219.99h490.61l-72.77-72.77L673.85-860 820-713.85 673.85-567.69l-42.16-43.39 72.77-72.77H273.85v160h-60Z',
  /** Material Symbols `search`: find. */
  search:
    'M781.69-136.92 530.46-388.16q-30 24.77-69 38.77-39 14-80.69 14-102.55 0-173.58-71.01-71.03-71.01-71.03-173.54 0-102.52 71.01-173.6 71.01-71.07 173.54-71.07 102.52 0 173.6 71.03 71.07 71.03 71.07 173.58 0 42.85-14.38 81.85-14.39 39-38.39 67.84l251.23 251.23-42.15 42.16ZM380.77-395.38q77.31 0 130.96-53.66 53.66-53.65 53.66-130.96t-53.66-130.96q-53.65-53.66-130.96-53.66t-130.96 53.66Q196.15-657.31 196.15-580t53.66 130.96q53.65 53.66 130.96 53.66Z',
} as const

export type IconName = keyof typeof ICONS
