export const formatLauncherLabel = (unseenErrors: number) => {
  if (unseenErrors === 0) {
    return "Open Porter devtools";
  }

  if (unseenErrors === 1) {
    return "Open Porter devtools, 1 new error";
  }

  return `Open Porter devtools, ${unseenErrors} new errors`;
};
