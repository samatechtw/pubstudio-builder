# PubStudio agent operations

Generated from `describeTools()`. Run `pnpm test reference.spec.ts -u` to refresh.

Use `await PubStudio.apply({ ops: [{ op, input }] })`. See [Agent tools](agent-tools.md).

## addComponent

Create a component — or a whole component tree — under an existing parent in ONE op. Each node takes tag/name/content/role, style entries, `mixinIds`, `inputs`, `state`, runtime `events` and recursive `children` of the same shape (max 500 nodes, depth 25). Give `sourceId` to deep-copy a component that already exists in this site, or `customComponentId` to insert an instance of a custom component; neither combines with explicit `children`. The root id is returned in createdComponentIds, and every created id (including implicit source/custom descendants) in createdComponentTrees. Builtin ids from read({builtins:true}) are NOT valid sources — use insertBuiltin.

```json
{
  "type": "object",
  "properties": {
    "parentId": {
      "type": "string",
      "description": "Id of the component to add the new child under."
    },
    "parentIndex": {
      "type": "number",
      "description": "Index in the parent’s children. Appends when omitted."
    },
    "tag": {
      "$ref": "#/$defs/tag",
      "description": "HTML tag. Required unless `sourceId` or `customComponentId` is provided; sourced components use the source tag."
    },
    "name": {
      "type": "string",
      "description": "Component name shown in the builder tree."
    },
    "role": {
      "$ref": "#/$defs/ariaRole",
      "description": "ARIA role."
    },
    "content": {
      "type": "string",
      "description": "Inner HTML content. Only meaningful for text-bearing tags, and not combinable with `children` — content is hidden when a component has children."
    },
    "sourceId": {
      "type": "string",
      "description": "Id of a component in this site to copy tag, style, inputs, events and children from. Builtin ids are rejected. Not combinable with `children`."
    },
    "customComponentId": {
      "type": "string",
      "description": "Id of a definition registered with convertToCustomComponent, to instantiate. read({tree:{}}) marks instances as \"[custom: <id>]\". Not combinable with `children`."
    },
    "style": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "property": {
            "$ref": "#/$defs/cssProperty",
            "description": "CSS property, in kebab-case."
          },
          "value": {
            "type": "string",
            "description": "CSS value. May reference a theme variable as ${variable-name}."
          },
          "breakpointId": {
            "type": "string",
            "default": "breakpoint-1",
            "description": "Breakpoint id. Defaults to \"breakpoint-1\" (the desktop base that all smaller breakpoints inherit from). See read({site:true}) for the site breakpoints."
          },
          "pseudoClass": {
            "type": "string",
            "enum": [
              "default",
              ":visited",
              ":focus",
              ":hover",
              ":enabled",
              ":disabled",
              ":checked",
              ":active",
              "::placeholder"
            ],
            "default": "default",
            "description": "CSS pseudo-class."
          }
        },
        "additionalProperties": false,
        "required": [
          "property",
          "value"
        ]
      },
      "description": "Styles applied to the new component. Equivalent to setComponentStyle ops afterwards."
    },
    "mixinIds": {
      "type": "array",
      "items": {
        "type": "string",
        "description": "Style mixin id, e.g. \"my-site-s-4\". See read({mixins:true})."
      },
      "description": "Style mixins to attach, in cascade order — later mixins win. Equivalent to addComponentMixin ops afterwards."
    },
    "inputs": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "name": {
            "type": "string",
            "description": "Input name, e.g. \"href\"."
          },
          "value": {
            "description": "Input value."
          },
          "type": {
            "type": "string",
            "enum": [
              "string",
              "number",
              "boolean",
              "array",
              "component",
              "location"
            ],
            "default": "string",
            "description": "Value type. Only used when creating a new input."
          },
          "attr": {
            "type": "boolean",
            "default": true,
            "description": "Render as an HTML attribute. Only used when creating a new input."
          }
        },
        "additionalProperties": false,
        "required": [
          "name",
          "value"
        ]
      },
      "description": "Initial inputs, same vocabulary as setComponentInput. Inputs with attr:true render as HTML attributes (href, src, alt, target…)."
    },
    "state": {
      "type": "object",
      "additionalProperties": {},
      "description": "Initial state entries — the JSON values behaviors read and write at runtime."
    },
    "events": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "name": {
            "type": "string",
            "description": "Event name. Built-in types: click, load, error, clickOutside, mouseover, mouseleave, periodic, appear, scroll, scrollIntoView, input, submit, keyup, keydown."
          },
          "behaviors": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "behaviorId": {
                  "type": "string",
                  "description": "Behavior id, e.g. \"my-site-b-3\". See read({behaviors:true})."
                },
                "args": {
                  "type": "object",
                  "additionalProperties": {},
                  "description": "Arguments passed to the behavior, keyed by argument name."
                }
              },
              "additionalProperties": false,
              "required": [
                "behaviorId"
              ]
            },
            "description": "Behaviors to run, in order."
          }
        },
        "additionalProperties": false,
        "required": [
          "name",
          "behaviors"
        ]
      },
      "description": "Runtime events wired to behavior lists, same vocabulary as setComponentEvent."
    },
    "children": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/componentCreate"
      },
      "description": "Child components, created in array order with this same recursive shape. Ids are allocated during apply and reported in createdComponentTrees."
    }
  },
  "additionalProperties": false,
  "required": [
    "parentId"
  ]
}
```

## editComponent

Change a component’s name, tag, ARIA role or text content. Only the fields you pass are changed. Styles, inputs and events have their own ops.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "name": {
      "type": "string",
      "description": "Component name shown in the builder tree."
    },
    "tag": {
      "$ref": "#/$defs/tag",
      "description": "HTML tag."
    },
    "role": {
      "$ref": "#/$defs/ariaRole",
      "description": "ARIA role."
    },
    "content": {
      "type": "string",
      "description": "Inner HTML content."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId"
  ]
}
```

## removeComponent

Delete a component and its subtree. A page root cannot be removed — use replacePageRoot or removePage instead.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId"
  ]
}
```

## moveComponent

Move a component to a new parent and index. The index is the position among the target parent’s children after the component is detached from its old parent.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "parentId": {
      "type": "string",
      "description": "Id of the new parent."
    },
    "index": {
      "type": "number",
      "description": "Insertion index among the new parent’s children."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId",
    "parentId",
    "index"
  ]
}
```

## replacePageRoot

Swap a page’s root component for a copy of `sourceComponentId`, discarding the old root and its subtree. Use this to apply a whole layout to a page at once.

```json
{
  "type": "object",
  "properties": {
    "route": {
      "type": "string",
      "description": "Page route, starting with \"/\". See read({site:true})."
    },
    "sourceComponentId": {
      "type": "string",
      "description": "Component to copy as the new root."
    }
  },
  "additionalProperties": false,
  "required": [
    "route",
    "sourceComponentId"
  ]
}
```

## mergeComponentStyle

Copy the custom styles and mixins of `fromComponentId` onto `componentId`. Existing properties on the target are overwritten; properties it has that the source does not are kept.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component that receives the styles."
    },
    "fromComponentId": {
      "type": "string",
      "description": "Component to copy styles from."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId",
    "fromComponentId"
  ]
}
```

## convertToCustomComponent

Turn a component into a reusable custom component. The definition moves out of the page into the definition registry and an instance takes its place, so the page renders identically. Further instances come from addComponent({customComponentId}); editing the definition updates every instance. A page root, an existing instance, and anything already inside a definition cannot be converted.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId"
  ]
}
```

## removeCustomComponent

Delete a custom component definition and its tree. Refused while any instance still references it — detach or remove the instances first. read({customComponents:true}) reports where instances live.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Id of the custom component definition."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId"
  ]
}
```

## detachInstance

Replace an instance with an independent copy of what it currently renders: the definition structure with the instance’s own content, style, input and event overrides merged in. The copy no longer follows the definition.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Id of the instance to detach."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId"
  ]
}
```

## setInstanceOverride

Replace the content of one definition child, for this instance only. Other instances keep the definition value. `childId` is a definition descendant id — read({customComponents:[id]}) lists them. Omit `content` to clear the override. Instance-wide style and input changes use setComponentStyle/setComponentInput on the instance itself; per-child styles use setOverrideStyle with the same childId.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Id of the custom component instance."
    },
    "childId": {
      "type": "string",
      "description": "Definition descendant the override applies to."
    },
    "content": {
      "type": "string",
      "description": "Content for this child. Omit to clear the override."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId",
    "childId"
  ]
}
```

## setComponentStyle

Set or clear one CSS property on a component, for one breakpoint and pseudo-class. This is the component’s own style, which wins over any mixin it uses. Smaller breakpoints inherit from larger ones, so set the base value on the default breakpoint and only override where it differs. Use read({styles:{componentId,resolved:true}}) to see what is actually in effect.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "property": {
      "$ref": "#/$defs/cssProperty",
      "description": "CSS property, in kebab-case."
    },
    "value": {
      "type": "string",
      "description": "New value. Omit to remove the property. May reference a theme variable as ${variable-name} — see read({theme:true})."
    },
    "breakpointId": {
      "type": "string",
      "default": "breakpoint-1",
      "description": "Breakpoint id. Defaults to \"breakpoint-1\" (the desktop base that all smaller breakpoints inherit from). See read({site:true}) for the site breakpoints."
    },
    "pseudoClass": {
      "type": "string",
      "enum": [
        "default",
        ":visited",
        ":focus",
        ":hover",
        ":enabled",
        ":disabled",
        ":checked",
        ":active",
        "::placeholder"
      ],
      "default": "default",
      "description": "CSS pseudo-class."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId",
    "property"
  ]
}
```

## setOverrideStyle

Set or clear one CSS property in a component-scoped selector override, e.g. a child selector or a state selector that plain component styles cannot express.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "selector": {
      "type": "string",
      "description": "Selector scoped to the component, e.g. \"> div\" or \".active\"."
    },
    "property": {
      "$ref": "#/$defs/cssProperty",
      "description": "CSS property, in kebab-case."
    },
    "value": {
      "type": "string",
      "description": "New value. Omit to remove the property. May reference a theme variable as ${variable-name} — see read({theme:true})."
    },
    "breakpointId": {
      "type": "string",
      "default": "breakpoint-1",
      "description": "Breakpoint id. Defaults to \"breakpoint-1\" (the desktop base that all smaller breakpoints inherit from). See read({site:true}) for the site breakpoints."
    },
    "pseudoClass": {
      "type": "string",
      "enum": [
        "default",
        ":visited",
        ":focus",
        ":hover",
        ":enabled",
        ":disabled",
        ":checked",
        ":active",
        "::placeholder"
      ],
      "default": "default",
      "description": "CSS pseudo-class."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId",
    "selector",
    "property"
  ]
}
```

## removeOverrideStyle

Delete a component-scoped selector and every style under it, across all breakpoints. To clear one property instead, call setOverrideStyle with no value.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "selector": {
      "type": "string",
      "description": "Selector to remove entirely."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId",
    "selector"
  ]
}
```

## addComponentMixin

Attach a reusable style mixin to a component. Mixins apply below the component’s own styles, and later mixins in the list win over earlier ones.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "mixinId": {
      "type": "string",
      "description": "Style mixin id, e.g. \"my-site-s-4\". See read({mixins:true})."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId",
    "mixinId"
  ]
}
```

## removeComponentMixin

Remove a style mixin from a component. The mixin itself is untouched; use removeMixin to delete it from the site.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "mixinId": {
      "type": "string",
      "description": "Style mixin id, e.g. \"my-site-s-4\". See read({mixins:true})."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId",
    "mixinId"
  ]
}
```

## replaceComponentMixin

Replace one mixin with another on a component, keeping its position in the mixin list so the cascade is unchanged.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "oldMixinId": {
      "type": "string",
      "description": "Mixin currently on the component."
    },
    "newMixinId": {
      "type": "string",
      "description": "Mixin to use instead."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId",
    "oldMixinId",
    "newMixinId"
  ]
}
```

## setComponentInput

Set, change or remove a component input. Inputs with `attr: true` render as HTML attributes (href, src, alt, target…); others are values behaviors can read. Omit `value` to remove the input.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "name": {
      "type": "string",
      "description": "Input name, e.g. \"href\"."
    },
    "value": {
      "description": "Input value. Omit to remove the input."
    },
    "type": {
      "type": "string",
      "enum": [
        "string",
        "number",
        "boolean",
        "array",
        "component",
        "location"
      ],
      "default": "string",
      "description": "Value type. Only used when creating a new input."
    },
    "attr": {
      "type": "boolean",
      "default": true,
      "description": "Render as an HTML attribute. Only used when creating a new input."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId",
    "name"
  ]
}
```

## setComponentEvent

Wire a runtime event on a component to a list of behaviors, replacing any existing event of the same name. Omit `behaviors` to remove the event. Behaviors are created with setBehavior; list existing ones with read({behaviors:true}).

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "name": {
      "type": "string",
      "description": "Event name. Built-in types: click, load, error, clickOutside, mouseover, mouseleave, periodic, appear, scroll, scrollIntoView, input, submit, keyup, keydown."
    },
    "behaviors": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "behaviorId": {
            "type": "string",
            "description": "Behavior id, e.g. \"my-site-b-3\". See read({behaviors:true})."
          },
          "args": {
            "type": "object",
            "additionalProperties": {},
            "description": "Arguments passed to the behavior, keyed by argument name."
          }
        },
        "additionalProperties": false,
        "required": [
          "behaviorId"
        ]
      },
      "description": "Behaviors to run, in order. Omit to remove the event entirely."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId",
    "name"
  ]
}
```

## setComponentEditorEvent

Wire a builder-time event on a component. These run inside the builder only — they never appear in the published site. Omit `behaviors` to remove the event.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "name": {
      "type": "string",
      "enum": [
        "OnPageAdd",
        "OnPageRemove",
        "OnPageChange",
        "OnIsInputChange",
        "OnSelfAdded"
      ],
      "description": "Editor event name."
    },
    "behaviors": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "behaviorId": {
            "type": "string",
            "description": "Behavior id, e.g. \"my-site-b-3\". See read({behaviors:true})."
          },
          "args": {
            "type": "object",
            "additionalProperties": {},
            "description": "Arguments passed to the behavior, keyed by argument name."
          }
        },
        "additionalProperties": false,
        "required": [
          "behaviorId"
        ]
      },
      "description": "Behaviors to run, in order. Omit to remove the event entirely."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId",
    "name"
  ]
}
```

## setComponentState

Add, update, rename or remove an entry in a component’s state — the values behaviors read and write at runtime. Omit `value` to remove the entry; pass `newKey` to rename it.

```json
{
  "type": "object",
  "properties": {
    "componentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "key": {
      "type": "string",
      "description": "State key."
    },
    "value": {
      "description": "New value. Omit to remove the entry."
    },
    "newKey": {
      "type": "string",
      "description": "Rename the entry to this key."
    }
  },
  "additionalProperties": false,
  "required": [
    "componentId",
    "key"
  ]
}
```

## setBehavior

Create a behavior (omit `behaviorId`), update an existing one, or delete it with `remove: true`. `code` is the body of a function called with `helpers`, `behaviorContext` ({site, component, event}) and `args`. Wire it to a component with setComponentEvent. New ids are returned in createdBehaviorIds.

```json
{
  "type": "object",
  "properties": {
    "behaviorId": {
      "type": "string",
      "description": "Existing behavior id. Omit to create a new behavior."
    },
    "name": {
      "type": "string",
      "description": "Behavior name shown in the builder. Required on create."
    },
    "code": {
      "type": "string",
      "description": "JavaScript function body."
    },
    "remove": {
      "type": "boolean",
      "default": false,
      "description": "Delete the behavior. Component events still referencing it keep a dangling id, so clear those with setComponentEvent first."
    }
  },
  "additionalProperties": false
}
```

## setBehaviorArg

Declare, update or remove an argument a behavior accepts. Values are supplied per component in setComponentEvent({behaviors:[{args}]}). Omit `type` and `help` to remove the argument.

```json
{
  "type": "object",
  "properties": {
    "behaviorId": {
      "type": "string",
      "description": "Behavior id, e.g. \"my-site-b-3\". See read({behaviors:true})."
    },
    "name": {
      "type": "string",
      "description": "Argument name."
    },
    "type": {
      "type": "string",
      "enum": [
        "string",
        "number",
        "boolean",
        "array",
        "component",
        "location"
      ],
      "description": "Argument type. Omit to remove the argument."
    },
    "help": {
      "type": "string",
      "default": "",
      "description": "Help text shown in the builder."
    },
    "default": {
      "description": "Default value when a component omits the argument."
    }
  },
  "additionalProperties": false,
  "required": [
    "behaviorId",
    "name"
  ]
}
```

## addMixin

Create a reusable named style. Attach it to components with addComponentMixin. The new id is returned in createdMixinIds.

```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "description": "Human-readable mixin name."
    },
    "style": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "property": {
            "$ref": "#/$defs/cssProperty",
            "description": "CSS property, in kebab-case."
          },
          "value": {
            "type": "string",
            "description": "CSS value. May reference a theme variable as ${variable-name}."
          },
          "breakpointId": {
            "type": "string",
            "default": "breakpoint-1",
            "description": "Breakpoint id. Defaults to \"breakpoint-1\" (the desktop base that all smaller breakpoints inherit from). See read({site:true}) for the site breakpoints."
          },
          "pseudoClass": {
            "type": "string",
            "enum": [
              "default",
              ":visited",
              ":focus",
              ":hover",
              ":enabled",
              ":disabled",
              ":checked",
              ":active",
              "::placeholder"
            ],
            "default": "default",
            "description": "CSS pseudo-class."
          }
        },
        "additionalProperties": false,
        "required": [
          "property",
          "value"
        ]
      },
      "description": "Initial style entries for the mixin."
    }
  },
  "additionalProperties": false,
  "required": [
    "name"
  ]
}
```

## renameMixin

Change a mixin’s display name. Its id and styles are unchanged.

```json
{
  "type": "object",
  "properties": {
    "mixinId": {
      "type": "string",
      "description": "Style mixin id, e.g. \"my-site-s-4\". See read({mixins:true})."
    },
    "name": {
      "type": "string",
      "description": "New mixin name."
    }
  },
  "additionalProperties": false,
  "required": [
    "mixinId",
    "name"
  ]
}
```

## removeMixin

Delete a mixin from the site. Components still referencing it keep a dangling id, so detach it with removeComponentMixin first.

```json
{
  "type": "object",
  "properties": {
    "mixinId": {
      "type": "string",
      "description": "Style mixin id, e.g. \"my-site-s-4\". See read({mixins:true})."
    }
  },
  "additionalProperties": false,
  "required": [
    "mixinId"
  ]
}
```

## setMixinStyle

Set or clear one CSS property inside a mixin, for one breakpoint and pseudo-class. Every component using the mixin picks up the change.

```json
{
  "type": "object",
  "properties": {
    "mixinId": {
      "type": "string",
      "description": "Style mixin id, e.g. \"my-site-s-4\". See read({mixins:true})."
    },
    "property": {
      "$ref": "#/$defs/cssProperty",
      "description": "CSS property, in kebab-case."
    },
    "value": {
      "type": "string",
      "description": "New value. Omit to remove the property. May reference a theme variable as ${variable-name} — see read({theme:true})."
    },
    "breakpointId": {
      "type": "string",
      "default": "breakpoint-1",
      "description": "Breakpoint id. Defaults to \"breakpoint-1\" (the desktop base that all smaller breakpoints inherit from). See read({site:true}) for the site breakpoints."
    },
    "pseudoClass": {
      "type": "string",
      "enum": [
        "default",
        ":visited",
        ":focus",
        ":hover",
        ":enabled",
        ":disabled",
        ":checked",
        ":active",
        "::placeholder"
      ],
      "default": "default",
      "description": "CSS pseudo-class."
    }
  },
  "additionalProperties": false,
  "required": [
    "mixinId",
    "property"
  ]
}
```

## updateMixinOrder

Move a mixin within the site-wide mixin order, which decides the order the mixin stylesheets are emitted in.

```json
{
  "type": "object",
  "properties": {
    "mixinId": {
      "type": "string",
      "description": "Style mixin id, e.g. \"my-site-s-4\". See read({mixins:true})."
    },
    "index": {
      "type": "number",
      "description": "New position in the site mixin order, starting at 0."
    }
  },
  "additionalProperties": false,
  "required": [
    "mixinId",
    "index"
  ]
}
```

## addThemeVariable

Create a named theme value. Reference it from any style value as ${name}, e.g. setComponentStyle({property:"color", value:"${color-primary}"}).

```json
{
  "type": "object",
  "properties": {
    "key": {
      "type": "string",
      "description": "Variable name, without the ${} wrapper."
    },
    "value": {
      "type": "string",
      "description": "Variable value, e.g. \"#95b1d1\" or \"16px\"."
    }
  },
  "additionalProperties": false,
  "required": [
    "key",
    "value"
  ]
}
```

## editThemeVariable

Change a theme variable’s value, its name, or both. Renaming does not rewrite existing ${old-name} references — update those yourself.

```json
{
  "type": "object",
  "properties": {
    "key": {
      "type": "string",
      "description": "Existing variable name."
    },
    "newKey": {
      "type": "string",
      "description": "Rename the variable to this name."
    },
    "value": {
      "type": "string",
      "description": "New value. Keeps the current value when omitted."
    }
  },
  "additionalProperties": false,
  "required": [
    "key"
  ]
}
```

## removeThemeVariable

Delete a theme variable. Styles still referencing ${name} will resolve to nothing, so replace those first.

```json
{
  "type": "object",
  "properties": {
    "key": {
      "type": "string",
      "description": "Variable name to remove."
    }
  },
  "additionalProperties": false,
  "required": [
    "key"
  ]
}
```

## addThemeFont

Register a font for the site. Use source "google" with the font family name, "native" for a web-safe font, or "custom" with a `url` to a hosted font file. Apply it with setComponentStyle({property:"font-family"}).

```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "description": "Font family name, e.g. \"Roboto\"."
    },
    "source": {
      "type": "string",
      "enum": [
        "native",
        "google",
        "custom"
      ],
      "description": "Where the font comes from."
    },
    "url": {
      "type": "string",
      "description": "Font file URL. Required for source \"custom\"."
    },
    "fallback": {
      "type": "string",
      "enum": [
        "Arial",
        "Verdana",
        "Tahoma",
        "Trebuchet MS",
        "Times New Roman",
        "Georgia",
        "Garamond",
        "Courier New",
        "Brush Script MT"
      ],
      "description": "Web-safe fallback family."
    }
  },
  "additionalProperties": false,
  "required": [
    "name",
    "source"
  ]
}
```

## editThemeFont

Change a registered font’s family name, source, url or fallback. Fields you omit keep their current value.

```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "description": "Existing font family name."
    },
    "newName": {
      "type": "string",
      "description": "Rename the font family."
    },
    "source": {
      "type": "string",
      "enum": [
        "native",
        "google",
        "custom"
      ],
      "description": "New source."
    },
    "url": {
      "type": "string",
      "description": "New font file URL."
    },
    "fallback": {
      "type": "string",
      "enum": [
        "Arial",
        "Verdana",
        "Tahoma",
        "Trebuchet MS",
        "Times New Roman",
        "Georgia",
        "Garamond",
        "Courier New",
        "Brush Script MT"
      ],
      "description": "New web-safe fallback family."
    }
  },
  "additionalProperties": false,
  "required": [
    "name"
  ]
}
```

## removeThemeFont

Unregister a font. Styles that name the family still reference it, so update those first.

```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "description": "Font family name to remove."
    }
  },
  "additionalProperties": false,
  "required": [
    "name"
  ]
}
```

## addPage

Create a page with an empty root component. Pass `copyFromRoute` to start from a copy of an existing page’s content instead. The builder switches to the new page.

```json
{
  "type": "object",
  "properties": {
    "route": {
      "type": "string",
      "description": "New page route, starting with \"/\"."
    },
    "name": {
      "type": "string",
      "description": "Page name shown in the builder."
    },
    "public": {
      "type": "boolean",
      "default": true,
      "description": "Whether the page is included when published."
    },
    "copyFromRoute": {
      "type": "string",
      "description": "Route of a page whose content should be copied into the new page."
    }
  },
  "additionalProperties": false,
  "required": [
    "route",
    "name"
  ]
}
```

## editPage

Change a page’s route, name or public flag, and/or move it in the page order. Changing the route updates the home page reference when it points at this page.

```json
{
  "type": "object",
  "properties": {
    "route": {
      "type": "string",
      "description": "Current route of the page to edit."
    },
    "newRoute": {
      "type": "string",
      "description": "New route, starting with \"/\"."
    },
    "name": {
      "type": "string",
      "description": "New page name."
    },
    "public": {
      "type": "boolean",
      "description": "New public flag."
    },
    "index": {
      "type": "number",
      "description": "New position in the page order, starting at 0."
    }
  },
  "additionalProperties": false,
  "required": [
    "route"
  ]
}
```

## removePage

Delete a page and its component tree. The last remaining page cannot be removed, and neither can the home page — point setHomePage elsewhere first.

```json
{
  "type": "object",
  "properties": {
    "route": {
      "type": "string",
      "description": "Page route, starting with \"/\". See read({site:true})."
    }
  },
  "additionalProperties": false,
  "required": [
    "route"
  ]
}
```

## changePage

Switch the builder canvas to another page. Site content is unchanged; do this before taking a screenshot or reading rendered HTML for that page.

```json
{
  "type": "object",
  "properties": {
    "route": {
      "type": "string",
      "description": "Page route, starting with \"/\". See read({site:true})."
    }
  },
  "additionalProperties": false,
  "required": [
    "route"
  ]
}
```

## setHomePage

Make a page the site’s home page. It also moves to the front of the page order.

```json
{
  "type": "object",
  "properties": {
    "route": {
      "type": "string",
      "description": "Page route, starting with \"/\". See read({site:true})."
    }
  },
  "additionalProperties": false,
  "required": [
    "route"
  ]
}
```

## setPageHead

Add, replace or remove an entry in a page’s <head>. `title` is a plain string at index 0; meta, link and script are lists — omit `index` to append, or pass one to replace. Omit `value` to remove the entry at `index`.

```json
{
  "type": "object",
  "properties": {
    "route": {
      "type": "string",
      "description": "Page route, starting with \"/\". See read({site:true})."
    },
    "tag": {
      "type": "string",
      "enum": [
        "title",
        "meta",
        "link",
        "script"
      ],
      "description": "Head tag to write."
    },
    "value": {
      "description": "String for `title`; an object for the others, e.g. {\"name\":\"description\",\"content\":\"…\"} or {\"rel\":\"canonical\",\"href\":\"…\"}. Omit to remove."
    },
    "index": {
      "type": "number",
      "description": "Entry index. Appends when omitted."
    }
  },
  "additionalProperties": false,
  "required": [
    "route",
    "tag"
  ]
}
```

## setSiteHead

Add, replace or remove an entry in the site-wide <head> defaults, which every page inherits unless it sets its own. `title`, `description` and `base` are single entries at index 0; meta, link and script are lists — omit `index` to append. Omit `value` to remove.

```json
{
  "type": "object",
  "properties": {
    "tag": {
      "type": "string",
      "enum": [
        "title",
        "description",
        "base",
        "meta",
        "link",
        "script"
      ],
      "description": "Head tag to write."
    },
    "value": {
      "description": "String for `title`/`description`; an object for the others, e.g. {\"rel\":\"icon\",\"href\":\"…\"}. Omit to remove."
    },
    "index": {
      "type": "number",
      "description": "Entry index. Appends when omitted."
    }
  },
  "additionalProperties": false,
  "required": [
    "tag"
  ]
}
```

## setGlobalStyle

Create, rename, update or delete a named block of raw CSS emitted for the whole site. Use it for things the style system cannot express, such as keyframes or element selectors. Omit `css` to delete the block.

```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "description": "Global style name."
    },
    "css": {
      "type": "string",
      "description": "Raw CSS. Omit to delete the block."
    },
    "newName": {
      "type": "string",
      "description": "Rename the block to this name."
    }
  },
  "additionalProperties": false,
  "required": [
    "name"
  ]
}
```

## setBreakpoints

Replace the site’s responsive breakpoints wholesale — pass every breakpoint you want to keep, including the default one. Entries without an `id` are created; keep the existing ids to preserve styles already written against them.

```json
{
  "type": "object",
  "properties": {
    "breakpoints": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "description": "Existing breakpoint id. Omit to create a new one."
          },
          "name": {
            "type": "string",
            "description": "Display name."
          },
          "minWidth": {
            "type": "number",
            "description": "Minimum viewport width in px."
          },
          "maxWidth": {
            "type": "number",
            "description": "Maximum viewport width in px."
          }
        },
        "additionalProperties": false
      },
      "description": "The complete breakpoint set after the change."
    }
  },
  "additionalProperties": false,
  "required": [
    "breakpoints"
  ]
}
```

## setTranslations

Merge translation keys into one language. Pass null for a key to delete it. Keys are referenced from component content; see read({i18n:true}).

```json
{
  "type": "object",
  "properties": {
    "code": {
      "type": "string",
      "description": "Language code, e.g. \"en\"."
    },
    "translations": {
      "type": "object",
      "additionalProperties": {
        "type": "string"
      },
      "description": "Keys to set. A null value removes the key."
    }
  },
  "additionalProperties": false,
  "required": [
    "code",
    "translations"
  ]
}
```

## replaceTranslations

Replace every language and key at once. Use setTranslations for incremental edits; this is for bulk import.

```json
{
  "type": "object",
  "properties": {
    "translations": {
      "type": "object",
      "additionalProperties": {
        "type": "object",
        "additionalProperties": {
          "type": "string"
        }
      },
      "description": "Language code to translation map, replacing the whole i18n context."
    }
  },
  "additionalProperties": false,
  "required": [
    "translations"
  ]
}
```

## insertHtml

Convert one HTML element to editable components. Use inline CSS and literal theme tokens. Classes, ids, scripts, stylesheets and event handlers are unsupported. Use div for sections.

```json
{
  "type": "object",
  "properties": {
    "parentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "parentIndex": {
      "type": "number",
      "description": "Child index. Defaults to appending."
    },
    "html": {
      "type": "string",
      "description": "One HTML tree with up to 500 nodes and 25 levels."
    }
  },
  "additionalProperties": false,
  "required": [
    "parentId",
    "html"
  ]
}
```

## insertBuiltin

Insert a complete builtin from read({builtins:true}) with its children, styles and behaviors.

```json
{
  "type": "object",
  "properties": {
    "parentId": {
      "type": "string",
      "description": "Component id, e.g. \"my-site-c-12\". Find ids with read({tree:{}})."
    },
    "parentIndex": {
      "type": "number",
      "description": "Child index. Defaults to appending."
    },
    "sourceId": {
      "type": "string",
      "description": "Builtin component sourceId."
    }
  },
  "additionalProperties": false,
  "required": [
    "parentId",
    "sourceId"
  ]
}
```

## Shared definitions

```json
{
  "$defs": {
    "ariaRole": {
      "type": "string",
      "enum": [
        "none",
        "article",
        "banner",
        "code",
        "contentinfo",
        "definition",
        "dialog",
        "main",
        "menu",
        "navigation",
        "region",
        "paragraph",
        "searchbox",
        "tab",
        "tree",
        "treeitem"
      ]
    },
    "componentCreate": {
      "type": "object",
      "properties": {
        "tag": {
          "$ref": "#/$defs/tag",
          "description": "HTML tag. Required unless `sourceId` or `customComponentId` is provided; sourced components use the source tag."
        },
        "name": {
          "type": "string",
          "description": "Component name shown in the builder tree."
        },
        "role": {
          "$ref": "#/$defs/ariaRole",
          "description": "ARIA role."
        },
        "content": {
          "type": "string",
          "description": "Inner HTML content. Only meaningful for text-bearing tags, and not combinable with `children` — content is hidden when a component has children."
        },
        "sourceId": {
          "type": "string",
          "description": "Id of a component in this site to copy tag, style, inputs, events and children from. Builtin ids are rejected. Not combinable with `children`."
        },
        "customComponentId": {
          "type": "string",
          "description": "Id of a definition registered with convertToCustomComponent, to instantiate. read({tree:{}}) marks instances as \"[custom: <id>]\". Not combinable with `children`."
        },
        "style": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "property": {
                "$ref": "#/$defs/cssProperty",
                "description": "CSS property, in kebab-case."
              },
              "value": {
                "type": "string",
                "description": "CSS value. May reference a theme variable as ${variable-name}."
              },
              "breakpointId": {
                "type": "string",
                "default": "breakpoint-1",
                "description": "Breakpoint id. Defaults to \"breakpoint-1\" (the desktop base that all smaller breakpoints inherit from). See read({site:true}) for the site breakpoints."
              },
              "pseudoClass": {
                "type": "string",
                "enum": [
                  "default",
                  ":visited",
                  ":focus",
                  ":hover",
                  ":enabled",
                  ":disabled",
                  ":checked",
                  ":active",
                  "::placeholder"
                ],
                "default": "default",
                "description": "CSS pseudo-class."
              }
            },
            "additionalProperties": false,
            "required": [
              "property",
              "value"
            ]
          },
          "description": "Styles applied to the new component. Equivalent to setComponentStyle ops afterwards."
        },
        "mixinIds": {
          "type": "array",
          "items": {
            "type": "string",
            "description": "Style mixin id, e.g. \"my-site-s-4\". See read({mixins:true})."
          },
          "description": "Style mixins to attach, in cascade order — later mixins win. Equivalent to addComponentMixin ops afterwards."
        },
        "inputs": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "name": {
                "type": "string",
                "description": "Input name, e.g. \"href\"."
              },
              "value": {
                "description": "Input value."
              },
              "type": {
                "type": "string",
                "enum": [
                  "string",
                  "number",
                  "boolean",
                  "array",
                  "component",
                  "location"
                ],
                "default": "string",
                "description": "Value type. Only used when creating a new input."
              },
              "attr": {
                "type": "boolean",
                "default": true,
                "description": "Render as an HTML attribute. Only used when creating a new input."
              }
            },
            "additionalProperties": false,
            "required": [
              "name",
              "value"
            ]
          },
          "description": "Initial inputs, same vocabulary as setComponentInput. Inputs with attr:true render as HTML attributes (href, src, alt, target…)."
        },
        "state": {
          "type": "object",
          "additionalProperties": {},
          "description": "Initial state entries — the JSON values behaviors read and write at runtime."
        },
        "events": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "name": {
                "type": "string",
                "description": "Event name. Built-in types: click, load, error, clickOutside, mouseover, mouseleave, periodic, appear, scroll, scrollIntoView, input, submit, keyup, keydown."
              },
              "behaviors": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "behaviorId": {
                      "type": "string",
                      "description": "Behavior id, e.g. \"my-site-b-3\". See read({behaviors:true})."
                    },
                    "args": {
                      "type": "object",
                      "additionalProperties": {},
                      "description": "Arguments passed to the behavior, keyed by argument name."
                    }
                  },
                  "additionalProperties": false,
                  "required": [
                    "behaviorId"
                  ]
                },
                "description": "Behaviors to run, in order."
              }
            },
            "additionalProperties": false,
            "required": [
              "name",
              "behaviors"
            ]
          },
          "description": "Runtime events wired to behavior lists, same vocabulary as setComponentEvent."
        },
        "children": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/componentCreate"
          },
          "description": "Child components, created in array order with this same recursive shape. Ids are allocated during apply and reported in createdComponentTrees."
        }
      },
      "additionalProperties": false
    },
    "cssProperty": {
      "type": "string",
      "enum": [
        "-webkit-background-clip",
        "-webkit-text-fill-color",
        "align-content",
        "align-items",
        "align-self",
        "animation",
        "animation-delay",
        "aspect-ratio",
        "backdrop-filter",
        "background",
        "background-color",
        "background-image",
        "background-origin",
        "background-position",
        "background-repeat",
        "background-size",
        "border",
        "border-bottom",
        "border-bottom-left-radius",
        "border-bottom-right-radius",
        "border-color",
        "border-end-end-radius",
        "border-end-start-radius",
        "border-left",
        "border-radius",
        "border-right",
        "border-start-end-radius",
        "border-start-start-radius",
        "border-top",
        "border-top-left-radius",
        "border-top-right-radius",
        "border-width",
        "box-shadow",
        "bottom",
        "color",
        "clip-path",
        "cursor",
        "display",
        "fill",
        "filter",
        "float",
        "flex",
        "flex-direction",
        "flex-wrap",
        "font-family",
        "font-size",
        "font-style",
        "font-weight",
        "grid-template-areas",
        "grid-template-columns",
        "grid-template-rows",
        "grid-auto-flow",
        "grid-auto-rows",
        "grid-column",
        "grid-row",
        "column-gap",
        "row-gap",
        "height",
        "justify-content",
        "left",
        "letter-spacing",
        "line-height",
        "list-style",
        "margin",
        "mask",
        "max-height",
        "max-width",
        "min-height",
        "min-width",
        "object-fit",
        "object-position",
        "opacity",
        "outline",
        "outline-style",
        "overflow",
        "overflow-x",
        "overflow-y",
        "padding",
        "page-break-after",
        "pointer-events",
        "position",
        "right",
        "rotate",
        "scale",
        "scroll-behavior",
        "stop-color",
        "stroke",
        "text-align",
        "text-decoration",
        "text-overflow",
        "text-shadow",
        "text-transform",
        "top",
        "transform",
        "transform-origin",
        "transition",
        "translate",
        "user-select",
        "visibility",
        "white-space",
        "width",
        "word-break",
        "word-spacing",
        "word-wrap",
        "z-index"
      ]
    },
    "tag": {
      "type": "string",
      "enum": [
        "a",
        "button",
        "dialog",
        "div",
        "p",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "footer",
        "Form",
        "header",
        "nav",
        "img",
        "span",
        "source",
        "svg",
        "input",
        "textarea",
        "label",
        "ul",
        "ol",
        "li",
        "video",
        "youtube",
        "vue",
        "canvas"
      ]
    }
  }
}
```
