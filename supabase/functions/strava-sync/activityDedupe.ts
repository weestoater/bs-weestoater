export function deduplicateActivitiesById<T extends { id: number }>(
  activities: readonly T[],
): T[] {
  const unique = new Map<number, T>();
  for (const activity of activities) {
    if (!unique.has(activity.id)) unique.set(activity.id, activity);
  }
  return [...unique.values()];
}
