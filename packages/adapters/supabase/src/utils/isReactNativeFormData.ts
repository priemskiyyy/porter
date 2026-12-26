// React Native's FormData serializes its parts through getParts and sends a Blob part with none of its bytes.
export const isReactNativeFormData = () => "getParts" in FormData.prototype;
