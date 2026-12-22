import { describeTools } from './describe-tools'

it('keeps the agent op reference in sync with the registry', async () => {
  const { opDetails, $defs } = describeTools({ all: true })
  const schema = (input: unknown) =>
    ['```json', JSON.stringify(input, null, 2), '```'].join('\n')
  const sections = [
    '# PubStudio agent operations',
    'Generated from `describeTools()`. Run `pnpm test reference.spec.ts -u` to refresh.',
    'Use `await PubStudio.apply({ ops: [{ op, input }] })`. See [Agent tools](agent-tools.md).',
  ]
  for (const op of opDetails ?? []) {
    sections.push('## ' + op.name, op.description, schema(op.input))
  }
  sections.push('## Shared definitions', schema({ $defs }))
  await expect(sections.join('\n\n') + '\n').toMatchFileSnapshot(
    '../../../../../../docs/agent-tools-reference.md',
  )
})
