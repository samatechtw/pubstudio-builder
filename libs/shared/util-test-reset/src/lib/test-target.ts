// CI runs disposable containers on default ports. Local runs require the test launcher.
export const testTarget = (key: string, port: number): string => {
  const ci = process.env.GITHUB_ACTIONS === 'true'
  const url = `http://127.0.0.1:${ci ? port : port + 10000}`
  if (!ci && process.env.PUBSTUDIO_TEST_NAMESPACE !== 'pubstudio-test') {
    throw new Error('Missing isolated test stack. Run the package test script.')
  }
  if ((process.env[key] ?? (ci ? url : '')) !== url) {
    throw new Error(`Refusing unsafe ${key}. Expected ${url}`)
  }
  return url
}
