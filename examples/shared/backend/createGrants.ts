// The signatures the Parcel server issued, which the bucket checks.
export const createGrants = () => {
  const issued = new Set<string>();
  let sequence = 0;

  return {
    issue: () => {
      sequence += 1;

      const grant = `grant-${sequence}`;

      issued.add(grant);

      return grant;
    },
    isValid: (grant: string | null) => grant !== null && issued.has(grant),
  };
};
