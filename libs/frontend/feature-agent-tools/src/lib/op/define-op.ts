import { CommandType, ICommand } from '@pubstudio/shared/type-command'
import { ISite } from '@pubstudio/shared/type-site'
import { Schema } from '../schema/schema'

export interface IOpCtx {
  site: ISite
  // Breakpoint used when an op omits one
  breakpointId: string
  warn(message: string): void
}

export interface IOpDef<
  TData,
  TInput,
  TDerived extends keyof TData,
  TOmitted extends Partial<Record<keyof TData, string>>,
> {
  /** Agent-facing name, e.g. 'setComponentStyle'. Unique across the registry. */
  name: string
  command: CommandType
  title: string
  /** Used be describeTools() generated docs. */
  description: string
  input: Schema<TInput>
  /** Command data fields derived from live site state — the undo half. */
  derived: readonly TDerived[]
  /** Fields deliberately not exposed, each with a reason that lands in the docs. */
  omitted: TOmitted
  // NoInfer keeps `input` the only place TInput is inferred from
  resolve(ctx: IOpCtx, input: NoInfer<TInput>): OpCommands
  /** Sample input against a site; powers the round-trip test and the docs. */
  example(site: ISite): NoInfer<TInput>
}

/* oxlint-disable typescript/no-explicit-any */
export type AnyOpDef = IOpDef<any, any, any, any>
/* oxlint-enable typescript/no-explicit-any */

// Identity helper. The TData binding is explicit so `derived`/`omitted` are checked
// against the command data type, while everything else is inferred.
export const defineOp =
  <TData>() =>
  <
    TInput,
    TDerived extends keyof TData,
    TOmitted extends Partial<Record<keyof TData, string>>,
  >(
    def: IOpDef<TData, TInput, TDerived, TOmitted>,
  ): IOpDef<TData, TInput, TDerived, TOmitted> =>
    def

export interface IExcludedOp {
  excluded: true
  reason: string
}

export const excluded = (reason: string): IExcludedOp => ({ excluded: true, reason })

export type OpEntry = AnyOpDef | IExcludedOp

export const isOp = (entry: OpEntry): entry is AnyOpDef => !('excluded' in entry)

// Use a generator when later commands depend on changes made by earlier commands.
// Apply each command before requesting the next. Collecting them all first can leave
// generated IDs unavailable or cause multiple commands to install the same behavior.
export type OpCommands = ICommand | Iterable<ICommand>
export const commandSequence = (commands: OpCommands): Iterable<ICommand> =>
  Symbol.iterator in commands ? commands : [commands]
