// Set the mode before loading any shared modules that read server environment variables.
process.env.CAFEMARKET_RUNTIME = "netlify"

export function readyRuntime<
  T extends { checkProduction: () => Promise<void> },
>(load: () => Promise<T>) {
  let ready: Promise<T> | undefined
  return () =>
    (ready ??= load()
      .then(async (runtime) => {
        await runtime.checkProduction()
        return runtime
      })
      .catch((error: unknown) => {
        ready = undefined
        throw error
      }))
}
