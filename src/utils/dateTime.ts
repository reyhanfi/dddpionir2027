/** Parse local dates, browser datetime values, and PostgreSQL timestamptz text. */
export function parseDateTime(value: string): Date {
  let normalized = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) normalized += 'T00:00:00';
  normalized = normalized.replace(/^(\d{4}-\d{2}-\d{2})\s+(?=\d{2}:)/, '$1T')
    .replace(/([+-]\d{2})$/, '$1:00')
    .replace(/([+-]\d{2})(\d{2})$/, '$1:$2')
    .replace(/(\.\d{3})\d+/, '$1');
  // Reject non-date input instead of relying on browser-specific date guessing.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?$/.test(normalized)) {
    return new Date(NaN);
  }
  return new Date(normalized);
}

export function hasDateTime(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}/.test(value.trim());
}
