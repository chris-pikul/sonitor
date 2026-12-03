/**
 * Everything that changes the rack, in one place, so the launcher, the
 * command palette, the module menus and the workspace menu all behave the
 * same. The open tools and their collapsed state are saved settings.
 */

import { session } from '../../state/session.ts'
import { settings } from '../../state/settings.ts'
import type { SavedWorkspace } from '../../state/settings.ts'
import { ui } from '../../state/ui.ts'
import { TOOL_IDS } from '../registry.ts'
import { knownIds, moveBeside, moveTo, sameIds, withId, withoutId } from './model.ts'

/** The open tools, in order, with anything unknown or repeated dropped. */
export function rackIds(): string[] {
  return knownIds(settings.get().rack, TOOL_IDS)
}

function collapsedIds(): string[] {
  return knownIds(settings.get().rackCollapsed, TOOL_IDS)
}

/**
 * Scrolls a module into view and moves focus to it, once it has been laid
 * out (two frames: one to render, one for the masonry to measure it). By
 * default it scrolls only as far as needed; `'start'` brings its title bar
 * to the top, as the phone's jump strip does.
 */
export function revealTool(id: string, block: ScrollLogicalPosition = 'nearest'): void {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const element = document.querySelector<HTMLElement>(`[data-module="${id}"]`)
      if (!element) return
      element.scrollIntoView({ block })
      element.focus({ preventScroll: true })
    }),
  )
}

/** Shows the tool launcher, putting the key finder away (they share the corner of the work area). */
export function showLauncher(): void {
  ui.set({ launcherOpen: true })
  session.set({ selecting: false })
}

/** Opens a tool at the end of the rack (or finds it if open), unfolds it, and shows it. */
export function openTool(id: string): void {
  if (!TOOL_IDS.has(id)) return
  settings.set({ rack: withId(rackIds(), id), rackCollapsed: withoutId(collapsedIds(), id) })
  ui.set({ launcherOpen: false, paletteOpen: false })
  revealTool(id)
}

export function closeTool(id: string): void {
  settings.set({ rack: withoutId(rackIds(), id), rackCollapsed: withoutId(collapsedIds(), id) })
}

export function setCollapsed(id: string, collapsed: boolean): void {
  const current = collapsedIds()
  settings.set({ rackCollapsed: collapsed ? withId(current, id) : withoutId(current, id) })
}

/** Folds every open tool, or unfolds them all. */
export function setAllCollapsed(collapsed: boolean): void {
  settings.set({ rackCollapsed: collapsed ? rackIds() : [] })
}

export function closeAllTools(): void {
  settings.set({ rack: [], rackCollapsed: [] })
}

/** Moves a tool to a position in the rack. */
export function moveTool(id: string, index: number): void {
  settings.set({ rack: moveTo(rackIds(), id, index) })
}

/** Moves a tool to just before or after another (a drop). */
export function dropTool(id: string, target: string, after: boolean): void {
  settings.set({ rack: moveBeside(rackIds(), id, target, after) })
}

/* ---------------------------------------------------------------------------
 * Workspaces
 * ------------------------------------------------------------------------ */

/** The saved workspaces, skipping any entry that is not the expected shape. */
export function savedWorkspaces(list: unknown = settings.get().workspaces): SavedWorkspace[] {
  if (!Array.isArray(list)) return []
  return list.filter(
    (entry): entry is SavedWorkspace =>
      typeof entry === 'object' && entry !== null && typeof entry.name === 'string' && Array.isArray(entry.tools),
  )
}

/** Replaces the open tools with a workspace's, all unfolded. */
export function applyWorkspace(tools: readonly string[]): void {
  settings.set({ rack: knownIds(tools, TOOL_IDS), rackCollapsed: [] })
}

/** Saves the open tools under a name, replacing a saved workspace of the same name. */
export function saveWorkspace(name: string): void {
  const trimmed = name.trim()
  if (!trimmed) return
  const others = savedWorkspaces().filter((workspace) => workspace.name !== trimmed)
  settings.set({ workspaces: [...others, { name: trimmed, tools: rackIds() }] })
}

export function deleteWorkspace(name: string): void {
  settings.set({ workspaces: savedWorkspaces().filter((workspace) => workspace.name !== name) })
}

/** Whether the open tools are exactly a workspace's, in order. */
export function isCurrentWorkspace(tools: readonly string[]): boolean {
  return sameIds(rackIds(), knownIds(tools, TOOL_IDS))
}
