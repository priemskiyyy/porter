/** Where Parcel's server listens, unless `.env` names the emulator's or the LAN's address. */
export const PARCEL_URL =
  process.env.EXPO_PUBLIC_PARCEL_URL ?? "http://127.0.0.1:4400";
