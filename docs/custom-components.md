# Custom Components

A custom component (called "reusable" in the UI) is a component definition that other
pages instantiate. Editing a definition updates every instance. The menu shows an inert
thumbnail of the definition without running its events or widgets.

## Data model

- Each definition is a parentless root in `context.components`, listed in
  `context.customComponentIds`. `iterateCustomComponents` walks them for style generation.
- An instance is a single node linked via `customSourceId`. It has no children of its own.
- `renderChildren(context, component)` returns the component's children, or for an instance,
  stand-ins for the definition's children. Each stand-in gets:
  - element id `${hostId}_${defChildId}`, where the host is the instance or the stand-in
    above it, so the id is the expansion path (real ids never have `_`). A path keeps ids
    unique when one definition instantiates another twice.
  - `customSourceId = defChildId`, so content, inputs, events and the `.defChildId` style
    class are inherited through the same paths a stored instance node uses.
  - the nested definition's class as a mixin, when the definition child is itself an
    instance. Expansion stops when a definition would expand itself.
- **Per-instance edits** are on the instance as `instanceOverrides[defChildId]`, which
  supports `content` and `inputs`. `style.overrides[defChildId]` has child styles, emitted as
  `.instanceId .defChildId`.

`isCustomComponentPart` walks to the root, so membership needs no bookkeeping. It replaced
the v2 `customChildIds` set.

## Style precedence

Definition rules are emitted into the `custom` stylesheet, which the builder and the
renderer place before the page stylesheet. At equal specificity the later rule wins, so:

    definition mixins < definition styles < instance mixins < instance styles

## Lifecycle

| Command                    | Behavior                                                                     |
| -------------------------- | ---------------------------------------------------------------------------- |
| `ConvertToCustomComponent` | Detach from page, register component, insert an instance at the old position |
| `RemoveCustomComponent`    | Unregister and delete the definition tree; refused while instances exist     |
| `DetachInstance`           | Replace an instance with an independent copy of what it currently renders    |
| `EditComponent`            | Rename a definition, from the custom menu or the edit screen                 |
| `SetInstanceOverride`      | Set or clear one instance's content override for a definition child          |

## Editing one instance's children

Clicking an expanded child on the canvas selects the instance and records which
definition child was clicked in `editor.selectedInstanceChildId`. The component menu then
shows a Child panel that writes `SetInstanceOverride` — the v3 replacement for editing a
v2 shell node. Per-child styles go through the existing child style overrides, which list
the whole expansion for an instance. Events stay definition-level.

## Component edit screen

A definition is not on any page, so it is edited in a synthetic arena page
(`component-arena.ts`). `getActivePage` returns the arena while `editor.editingComponentId`
is set. Definition edits use the normal canvas, component tree, style menus and undo stack;
scaffolding remains editor-only.

Anything in the arena other than the definition is scaffolding, containers that
constrain width, background colors, sibling content. It is stored per definition in
`editor.componentArenas[definitionId]` with a `__arena_slot` placeholder marking where
the definition mounts, and never enters `context.customComponents`, release rendering or
SSG output. Scaffolding is dimmed in the tree and outlined on the canvas.

Scaffolding is editor state, and two rules keep it out of the site:

- **Its ids are `__arena_*`, never generated from `context.nextId`.** The exact arena-id
  pattern cannot overlap a generated `<namespace>-c-<number>` id. Arenas stored with the
  previous reserved ids or site ids are renumbered when the screen next opens.
- **Its edits are applied but not recorded in `site.history`** (`arena-history.ts`). A
  reload restores the history without materializing any arena, so an undo of a scaffolding
  command would have no target. Mixed batches retain only their site commands, while a
  single command that moves content across the arena boundary is refused. Scaffolding
  edits are therefore not undoable, and the arena is discarded from
  `context.components` when the screen closes.

Converting scaffolding into a definition is refused (`canBecomeCustom`) — the definition
would be deleted with the arena.

Creating, pasting or moving an instance inside its own definition is also refused. The
check follows nested definition references, so indirect cycles are rejected as well.

Entering records the current selection in `editor.componentEditReturnId`; Done restores it
so the instance you came from is selected again. A recorded selection that is itself in a
definition or the arena — after a reload, where the definition was the saved selection — is
dropped instead, leaving nothing selected.

## Migration v2 → v3

See `migrate-v2-v3.ts`

1. Instance subtrees are collapsed, top level `content`/`inputs` become `instanceOverrides`,
   and custom styles/existing overrides are re-keyed from shell ids to definition child ids,
   then deleted.
2. Behavior args that referenced a shell id change to the definition child, and
   the remapping is logged. State changes there are shared by every instance, per-shell
   targeting is not representable in v3.
3. Each definition is detached from its page and an instance is inserted at its old
   position, so the origin page renders identically.

The migration is one-way. It runs on load and the caller clears site history afterward,
because stored commands were recorded against the v2 tree.

Sites saved at v3 do not load in a v2 frontend, so web and SSG deploy together.
