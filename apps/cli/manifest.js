import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { parse, babelParse } from 'vue/compiler-sfc'

// Keep these in sync with the Platform API and the builder's internal inputs.
const reservedProps = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'managedKey',
  'pubstudio:max-lines',
  'key',
  'ref',
  'innerHTML',
  'textContent',
  'is',
])
const runtimeTypes = { String: 'string', Number: 'number', Boolean: 'boolean' }
const tsTypes = {
  TSStringKeyword: 'string',
  TSNumberKeyword: 'number',
  TSBooleanKeyword: 'boolean',
}
const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const validLabel = (value) =>
  typeof value === 'string' && value.trim() && Buffer.byteLength(value) <= 100

const literal = (node) => {
  if (['StringLiteral', 'NumericLiteral', 'BooleanLiteral'].includes(node?.type)) {
    return node.value
  }
  if (
    node?.type === 'UnaryExpression' &&
    node.operator === '-' &&
    node.argument.type === 'NumericLiteral'
  ) {
    return -node.argument.value
  }
}
const fields = (node) =>
  Object.fromEntries(
    (node?.properties ?? []).map((p) => [p.key?.name ?? p.key?.value, p.value]),
  )

export async function manifest(file, sidecar) {
  const source = await readFile(file, 'utf8')
  const { descriptor } = parse(source, { filename: file })
  let metadata = {}
  try {
    metadata = JSON.parse(await readFile(sidecar, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error
    }
  }
  if (
    !isObject(metadata) ||
    (metadata.props !== undefined && !isObject(metadata.props))
  ) {
    throw Error(sidecar + ': expected an object with optional props')
  }
  const displayName = metadata.displayName ?? basename(file, '.vue')
  if (!validLabel(displayName)) {
    throw Error(sidecar + ': invalid displayName')
  }

  const props = Object.create(null)
  const unresolved = new Set()
  function setDefault(name, value) {
    const fallback = literal(value)
    if (!props[name]) {
      unresolved.add(name)
    } else if (typeof fallback === props[name].type) {
      props[name].default = fallback
    } else if (metadata.props?.[name]?.default === undefined) {
      throw Error(file + ': specify a default for ' + name + ' in ' + sidecar)
    }
  }

  function inferProps(call) {
    const runtime = call.arguments[0]
    const typed = call.typeParameters?.params[0]
    if (runtime?.type === 'ObjectExpression') {
      for (const [name, value] of Object.entries(fields(runtime))) {
        const options = fields(value)
        const constructor = (options.type ?? value)?.name
        const required = literal(options.required)
        if (
          !Object.hasOwn(runtimeTypes, constructor) ||
          (options.required && typeof required !== 'boolean')
        ) {
          unresolved.add(name)
          continue
        }
        props[name] = { type: runtimeTypes[constructor], required: required ?? false }
        if (Object.hasOwn(options, 'default')) {
          setDefault(name, options.default)
        }
      }
    } else if (typed?.type === 'TSTypeLiteral') {
      for (const member of typed.members) {
        const name = member.key?.name ?? member.key?.value
        const type = tsTypes[member.typeAnnotation?.typeAnnotation.type]
        if (type) {
          props[name] = { type, required: !member.optional }
        } else {
          unresolved.add(name)
        }
      }
    } else if (!metadata.props) {
      throw Error(file + ': declare props in ' + sidecar)
    }
  }

  function inspect(node) {
    if (!node || typeof node !== 'object') {
      return
    }
    if (node.type === 'CallExpression' && node.callee?.name === 'defineProps') {
      inferProps(node)
    }
    // Infer the declaration before handling defaults on its enclosing expression.
    for (const child of Object.values(node)) {
      inspect(child)
    }
    if (
      node.type === 'VariableDeclarator' &&
      node.init?.callee?.name === 'defineProps' &&
      node.id.type === 'ObjectPattern'
    ) {
      for (const member of node.id.properties) {
        if (member.value?.type !== 'AssignmentPattern') {
          continue
        }
        const name = member.key?.name ?? member.key?.value
        setDefault(name, member.value.right)
      }
    }
    if (node.callee?.name === 'withDefaults') {
      for (const [name, value] of Object.entries(fields(node.arguments[1]))) {
        setDefault(name, value)
      }
    }
  }
  if (descriptor.scriptSetup) {
    const { content, lang } = descriptor.scriptSetup
    inspect(
      babelParse(content, {
        sourceType: 'module',
        sourceFilename: file,
        plugins: [
          ...(['ts', 'tsx'].includes(lang) ? ['typescript'] : []),
          ...(['jsx', 'tsx'].includes(lang) ? ['jsx'] : []),
        ],
      }).program,
    )
  }
  for (const name of unresolved) {
    if (!Object.hasOwn(metadata.props ?? {}, name)) {
      throw Error(file + ': describe prop ' + name + ' in ' + sidecar)
    }
  }
  for (const [name, overrides] of Object.entries(metadata.props ?? {})) {
    if (!isObject(overrides)) {
      throw Error(sidecar + ': invalid metadata for ' + name)
    }
    props[name] = { ...props[name], ...overrides }
  }
  for (const [name, prop] of Object.entries(props)) {
    if (reservedProps.has(name) || /^on[^a-z]/.test(name)) {
      throw Error(file + ': reserved prop name ' + name)
    }
    if (
      !validLabel(name) ||
      !['string', 'boolean', 'number'].includes(prop.type) ||
      (prop.required !== undefined && typeof prop.required !== 'boolean') ||
      (prop.label !== undefined && !validLabel(prop.label)) ||
      (prop.default !== undefined && typeof prop.default !== prop.type) ||
      (typeof prop.default === 'number' && !Number.isFinite(prop.default))
    ) {
      throw Error(sidecar + ': invalid metadata for ' + name)
    }
  }
  return {
    schemaVersion: 1,
    displayName,
    props,
  }
}
