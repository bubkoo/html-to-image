/** A diagnostic deadline never replaces or extends the original test timeout. */
export function withinWitnessBudget(operation, deadline) {
  const remaining = deadline - Date.now()
  if (remaining <= 0)
    return Promise.reject(new Error('Witness budget exhausted'))
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('Witness budget exhausted')),
      remaining,
    )
    Promise.resolve()
      .then(() => {
        if (Date.now() >= deadline) throw new Error('Witness budget exhausted')
        return operation()
      })
      .then(
        (value) => {
          clearTimeout(timer)
          resolve(value)
        },
        (error) => {
          clearTimeout(timer)
          reject(error)
        },
      )
  })
}
