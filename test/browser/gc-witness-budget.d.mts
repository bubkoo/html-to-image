export function withinWitnessBudget<T>(
  operation: () => Promise<T> | T,
  deadline: number,
): Promise<T>
