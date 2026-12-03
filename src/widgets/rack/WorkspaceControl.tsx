/**
 * The header's workspace menu: switch the rack to a built-in or saved set of
 * tools, save the current set under a name, or forget a saved one.
 *
 * The button shows the workspace the rack matches exactly (same tools, same
 * order), or "Custom" once it has been changed by hand. Saving uses a small
 * dialog with a name field; saving under an existing name replaces it.
 */

import { useState } from 'react'
import { Group } from '../../components/controls.tsx'
import { Dropdown } from '../../components/dropdown.tsx'
import type { DropdownSection } from '../../components/dropdown.tsx'
import { Dialog } from '../../components/floating.tsx'
import { useStore } from '../../lib/store.ts'
import { settings } from '../../state/settings.ts'
import { TOOL_IDS, WORKSPACES, findTool } from '../registry.ts'
import { applyWorkspace, deleteWorkspace, savedWorkspaces, saveWorkspace } from './actions.ts'
import { knownIds, sameIds } from './model.ts'
import './rack.css'

/*
 * Menu values say what they do: "builtin:writing", "saved:My mix",
 * "delete:My mix", or "save".
 */
const BUILTIN = 'builtin:'
const SAVED = 'saved:'
const DELETE = 'delete:'
const SAVE = 'save'

/** A workspace's tools as a short list, for the option detail. */
function describe(tools: readonly string[]): string {
  const titles = knownIds(tools, TOOL_IDS).map((id) => findTool(id)!.title)
  return titles.length > 0 ? titles.join(', ') : 'no tools'
}

/** The dialog that names and saves the current set of tools. */
function SaveDialog({ open, onOpenChange }: { readonly open: boolean; readonly onOpenChange: (open: boolean) => void }) {
  const [name, setName] = useState('')
  const rack = useStore(settings, (state) => state.rack)
  const taken = savedWorkspaces().some((workspace) => workspace.name === name.trim())

  const save = () => {
    if (!name.trim()) return
    saveWorkspace(name)
    setName('')
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Save workspace">
      <form
        className="workspace-form"
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
      >
        <p className="panel-subline">Saves the open tools, in order: {describe(rack)}.</p>
        <input
          className="text-input"
          type="text"
          aria-label="Workspace name"
          placeholder="Name, such as Mixing"
          maxLength={40}
          value={name}
          autoFocus
          onChange={(event) => setName(event.target.value)}
        />
        <div className="workspace-form-actions">
          {taken && <span className="panel-subline">Replaces the saved one of that name.</span>}
          <button type="submit" className="button" disabled={!name.trim()}>
            Save
          </button>
        </div>
      </form>
    </Dialog>
  )
}

export function WorkspaceControl() {
  const rack = useStore(settings, (state) => state.rack)
  const savedSetting = useStore(settings, (state) => state.workspaces)
  const [saving, setSaving] = useState(false)

  const open = knownIds(rack, TOOL_IDS)
  const saved = savedWorkspaces(savedSetting)
  const matches = (tools: readonly string[]) => sameIds(open, knownIds(tools, TOOL_IDS))
  const current =
    WORKSPACES.find((workspace) => matches(workspace.tools))?.name ??
    saved.find((workspace) => matches(workspace.tools))?.name ??
    'Custom'

  const items: DropdownSection<string>[] = [
    {
      label: 'Workspaces',
      options: WORKSPACES.map((workspace) => ({
        value: BUILTIN + workspace.id,
        label: workspace.name,
        detail: describe(workspace.tools),
      })),
    },
  ]
  if (saved.length > 0) {
    items.push({
      label: 'Saved',
      options: saved.map((workspace) => ({
        value: SAVED + workspace.name,
        label: workspace.name,
        detail: describe(workspace.tools),
      })),
    })
  }
  items.push({
    label: 'Manage',
    options: [
      { value: SAVE, label: 'Save the open tools…', disabled: open.length === 0 },
      ...saved.map((workspace) => ({ value: DELETE + workspace.name, label: `Forget ${workspace.name}` })),
    ],
  })

  const choose = (value: string) => {
    if (value === SAVE) setSaving(true)
    else if (value.startsWith(BUILTIN)) {
      const workspace = WORKSPACES.find((entry) => entry.id === value.slice(BUILTIN.length))
      if (workspace) applyWorkspace(workspace.tools)
    } else if (value.startsWith(SAVED)) {
      const workspace = saved.find((entry) => entry.name === value.slice(SAVED.length))
      if (workspace) applyWorkspace(workspace.tools)
    } else if (value.startsWith(DELETE)) deleteWorkspace(value.slice(DELETE.length))
  }

  const isChecked = (value: string) =>
    (value.startsWith(BUILTIN) && WORKSPACES.find((entry) => BUILTIN + entry.id === value)?.name === current) ||
    (value.startsWith(SAVED) && value.slice(SAVED.length) === current)

  return (
    <Group label="Workspace">
      <Dropdown
        label="Workspace"
        items={items}
        isChecked={isChecked}
        onChoose={choose}
        trigger={(isOpen, props) => (
          <button
            type="button"
            className="button select-button"
            aria-label={`Workspace: ${current}`}
            data-open={isOpen}
            {...props}
          >
            <span className="select-value">{current}</span>
          </button>
        )}
      />
      <SaveDialog open={saving} onOpenChange={setSaving} />
    </Group>
  )
}
