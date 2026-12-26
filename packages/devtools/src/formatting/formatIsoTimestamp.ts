// A custom clock is outside the panel, and a date beyond the range of a Date has no ISO form.
export const formatIsoTimestamp = (timestamp: number) => {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString();
};
