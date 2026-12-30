// The server answers %3F for a ?, and storage-js escapes that once more. No key holds a % of its own: Supabase refuses it.
export const getSignedUri = (signedUrl: string) =>
  signedUrl.replaceAll("%253F", "%3F");
