// React Native's FormData serializes its parts through getParts, sending each
// from a `uri` or a string, so a Blob built in JavaScript goes out empty.
export const isReactNativeFormData = () => "getParts" in FormData.prototype;
