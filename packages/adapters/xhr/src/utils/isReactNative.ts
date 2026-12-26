// React Native sets navigator.product; a browser answers "Gecko".
export const isReactNative = () =>
  typeof navigator !== "undefined" && navigator.product === "ReactNative";
