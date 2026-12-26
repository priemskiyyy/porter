// A string, because an environment variable is one.
const FLAG: string | undefined = import.meta.env.VITE_PORTER_DEVTOOLS;

/** Whether a page mounts the devtools panel: while developing, or in a build made with VITE_PORTER_DEVTOOLS=true, as the demo and the browser tests do. */
export const SHOW_DEVTOOLS = import.meta.env.DEV || FLAG === "true";
