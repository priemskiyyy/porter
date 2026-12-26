import type { OperationAnswer } from "src/types/internal/OperationAnswer";

// A failed call answers as it is; a done one answers with the result the file
// method already built inside the guarded call.
export const getOperationResult = <TResult>(
  answer: OperationAnswer<TResult>,
) => {
  if (answer.status === "failed") {
    return answer;
  }

  return answer.value;
};
