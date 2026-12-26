import type { CheckReport } from "src/types/CheckReport";

// A suite throws on its first failing check, with the reason as the cause.
export const getCheckReport = async (
  suite: string,
  run: () => Promise<{ passed: string[] }>,
): Promise<CheckReport> => {
  try {
    const { passed } = await run();

    return { suite, status: "passed", passed };
  } catch (error) {
    if (!(error instanceof Error)) {
      return {
        suite,
        status: "failed",
        message: "The suite threw a value that is not an Error.",
        cause: null,
      };
    }

    return {
      suite,
      status: "failed",
      message: error.message,
      cause: error.cause instanceof Error ? error.cause.message : null,
    };
  }
};
