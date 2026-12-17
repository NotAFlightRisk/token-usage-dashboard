export function countOptionLabels(options: string[], format: (value: string) => string) {
  const counts = new Map<string, number>();
  for (const option of options) {
    const name = format(option);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return counts;
}

export function filterOptions(
  options: string[],
  query: string,
  format: (value: string) => string
): string[] {
  const needle = query.toLowerCase();
  return options.filter(
    (option) =>
      format(option).toLowerCase().includes(needle) || option.toLowerCase().includes(needle)
  );
}
