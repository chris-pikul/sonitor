/**
 * The command palette: Cmd K (Ctrl K elsewhere) opens a text box over the
 * work area that runs anything in the app by name. Type to filter, arrow keys
 * to choose, Enter to run, Escape to close.
 *
 * It offers the named commands (open or show a tool, switch workspace, fold
 * or close tools, find key, show the dock or instruments, stop all sound)
 * plus suggestions made from the text itself: a tempo, a reference pitch, a
 * scale to work in, or a chord to look up or hear (see commands.ts).
 */

import { useEffect, useId, useRef, useState } from 'react'
import { IconButton } from '../../components/controls.tsx'
import { auditionChord } from '../../input/audition.ts'
import { metronomeState, toggleMetronome } from '../../input/metronome.ts'
import { panic } from '../../input/player.ts'
import { PALETTE_SHORTCUT } from '../../lib/platform.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import { settings } from '../../state/settings.ts'
import { ui } from '../../state/ui.ts'
import { formatChord, formatScale } from '../../theory/index.ts'
import { lookUpChord } from '../chords/state.ts'
import { TOOLS, TOOL_IDS, WORKSPACES } from '../registry.ts'
import {
  applyWorkspace,
  closeAllTools,
  closeTool,
  openTool,
  savedWorkspaces,
  setAllCollapsed,
  showLauncher,
} from './actions.ts'
import { matchesQuery, parseIntents } from './commands.ts'
import { knownIds } from './model.ts'
import './rack.css'

interface Command {
  readonly id: string
  readonly label: string
  /** Shown at the right, quieter: what kind of command it is. */
  readonly hint: string
  readonly keywords?: readonly string[]
  readonly run: () => void
}

/** Opens and closes the palette from the keyboard, wherever focus is. */
function useShortcut() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.altKey && !event.repeat) {
        event.preventDefault()
        ui.set({ paletteOpen: !ui.get().paletteOpen })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}

/** The commands that do not depend on what was typed, for the current state of the app. */
function namedCommands(): Command[] {
  const { rack, chordDockOpen, instrumentCollapsed } = settings.get()
  const { selecting, scale } = session.get()
  const open = new Set(knownIds(rack, TOOL_IDS))

  const tools = TOOLS.flatMap((tool): Command[] => {
    const show: Command = {
      id: `tool:${tool.id}`,
      label: `${open.has(tool.id) ? 'Show' : 'Open'} ${tool.title}`,
      hint: 'Tool',
      keywords: [...(tool.keywords ?? []), ...tool.description.split(' ')],
      run: () => openTool(tool.id),
    }
    if (!open.has(tool.id)) return [show]
    return [show, { id: `close:${tool.id}`, label: `Close ${tool.title}`, hint: 'Tool', run: () => closeTool(tool.id) }]
  })

  const workspaces = [...WORKSPACES, ...savedWorkspaces()].map(
    (workspace): Command => ({
      id: `workspace:${workspace.name}`,
      label: `Workspace: ${workspace.name}`,
      hint: 'Workspace',
      run: () => applyWorkspace(workspace.tools),
    }),
  )

  return [
    ...tools,
    ...workspaces,
    { id: 'launcher', label: 'Browse all tools', hint: 'Tools', keywords: ['launcher', 'catalog', 'add'], run: showLauncher },
    { id: 'fold', label: 'Fold all tools', hint: 'Tools', keywords: ['collapse'], run: () => setAllCollapsed(true) },
    { id: 'unfold', label: 'Unfold all tools', hint: 'Tools', keywords: ['expand'], run: () => setAllCollapsed(false) },
    { id: 'close-all', label: 'Close all tools', hint: 'Tools', run: closeAllTools },
    {
      id: 'find-key',
      label: selecting ? 'Stop finding the key' : 'Find key',
      hint: 'Tools',
      keywords: ['finder', 'detect'],
      run: () => session.set({ selecting: !selecting }),
    },
    {
      id: 'dock',
      label: chordDockOpen ? 'Hide the chord reference' : 'Show the chord reference',
      hint: 'Layout',
      keywords: ['dock', 'chords'],
      run: () => settings.set({ chordDockOpen: !chordDockOpen }),
    },
    {
      id: 'instruments',
      label: instrumentCollapsed ? 'Show the instruments' : 'Hide the instruments',
      hint: 'Layout',
      keywords: ['piano', 'guitar', 'keyboard', 'collapse'],
      run: () => settings.set({ instrumentCollapsed: !instrumentCollapsed }),
    },
    ...(scale
      ? [{ id: 'no-scale', label: 'Clear the scale', hint: 'Scale', keywords: ['none', 'key'], run: () => session.set({ scale: undefined }) }]
      : []),
    {
      id: 'metronome',
      label: metronomeState.get().playing ? 'Stop the metronome' : 'Start the metronome',
      hint: 'Time',
      keywords: ['click', 'beat'],
      run: toggleMetronome,
    },
    { id: 'panic', label: 'Stop all sound', hint: 'Sound', keywords: ['panic', 'silence', 'mute'], run: panic },
  ]
}

/** Suggestions made from the typed text. */
function intentCommands(query: string): Command[] {
  return parseIntents(query).flatMap((intent): Command[] => {
    switch (intent.kind) {
      case 'tempo':
        return [{ id: 'tempo', label: `Set tempo to ${intent.bpm} BPM`, hint: 'Tempo', run: () => settings.set({ bpm: intent.bpm }) }]
      case 'a4':
        return [{ id: 'a4', label: `Set A4 to ${intent.hz} Hz`, hint: 'Tuning', run: () => settings.set({ a4: intent.hz }) }]
      case 'scale':
        return [
          {
            id: 'scale',
            label: `Work in ${formatScale(intent.scale)}`,
            hint: 'Scale',
            run: () => session.set({ scale: intent.scale }),
          },
        ]
      case 'chord': {
        const symbol = formatChord(intent.chord)
        return [
          { id: 'chord-look', label: `Look up ${symbol}`, hint: 'Chord', run: () => lookUpChord(query.trim()) },
          { id: 'chord-play', label: `Play ${symbol}`, hint: 'Chord', run: () => auditionChord(intent.chord) },
        ]
      }
    }
  })
}

/** The header button that opens the palette, for those who do not know the shortcut. */
export function PaletteButton() {
  const open = useStore(ui, (state) => state.paletteOpen)
  return (
    <span data-palette-toggle>
      <IconButton
        icon="search"
        label={`Command palette (${PALETTE_SHORTCUT})`}
        pressed={open}
        onClick={() => ui.set({ paletteOpen: !open })}
      />
    </span>
  )
}

export function CommandPalette() {
  useShortcut()
  const open = useStore(ui, (state) => state.paletteOpen)
  if (!open) return null
  return <PaletteBox />
}

/** The open palette. Mounted fresh each time, so it always starts empty. */
function PaletteBox() {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const box = useRef<HTMLDivElement>(null)
  // Re-render when what the commands describe changes (a tool opens, the dock folds).
  useStore(settings, (state) => state)
  useStore(session, (state) => state.scale)
  useStore(session, (state) => state.selecting)

  const commands = [
    ...intentCommands(query),
    ...namedCommands().filter((command) => matchesQuery(query, command.label, command.keywords)),
  ]
  const current = Math.min(active, commands.length - 1)

  const close = () => ui.set({ paletteOpen: false })
  const run = (command: Command | undefined) => {
    if (!command) return
    close()
    command.run()
  }

  // A click anywhere outside closes it.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element
      // The header's palette button toggles it itself.
      if (box.current && !box.current.contains(target) && !target.closest('[data-palette-toggle]')) close()
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [])

  // Keep the chosen command in view as the arrow keys move through a long list.
  useEffect(() => {
    document.getElementById(`${listId}-${current}`)?.scrollIntoView({ block: 'nearest' })
  }, [current, listId])

  return (
    <div className="palette" ref={box} role="dialog" aria-label="Command palette">
      <div className="palette-search">
        <input
          className="text-input"
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={commands.length > 0 ? `${listId}-${current}` : undefined}
          aria-label="Command"
          placeholder="Open a tool, set 128 bpm, E dorian, Dm7…"
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setActive((current + 1) % Math.max(1, commands.length))
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              setActive((current - 1 + commands.length) % Math.max(1, commands.length))
            } else if (event.key === 'Enter') {
              event.preventDefault()
              run(commands[current])
            } else if (event.key === 'Escape') {
              event.preventDefault()
              close()
            }
          }}
        />
        <IconButton icon="close" label={`Close (Esc). ${PALETTE_SHORTCUT} opens it again`} onClick={close} />
      </div>
      {commands.length === 0 ? (
        <p className="palette-empty">Nothing matches “{query.trim()}”.</p>
      ) : (
        <ul className="palette-list" id={listId} role="listbox" aria-label="Commands">
          {commands.map((command, index) => (
            <li
              key={command.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === current}
              className="palette-option"
              onPointerMove={() => index !== current && setActive(index)}
              onClick={() => run(command)}
            >
              <span className="palette-label">{command.label}</span>
              <span className="palette-hint">{command.hint}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
