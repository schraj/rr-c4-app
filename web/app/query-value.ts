// A value of an address's query, read as legacy's Request.QueryString[name] reads it: the name in any letter case,
// and several values joined by ","; null when the name is absent.
export function queryValueOf(url: URL, name: string): string | null {
  const wanted = name.toLowerCase();
  const values = [...url.searchParams].filter(([key]) => key.toLowerCase() === wanted).map(([, value]) => value);
  return values.length === 0 ? null : values.join(",");
}
