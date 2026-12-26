import type { ReadResult } from "@priemskiyyy/porter";
import type React from "react";

import { ERROR_WORDS } from "example-shared/formatting/constants/errorWords";
import { noticeStyles } from "example-shared/ui/styles/noticeStyles";

type NoteAnswerProps = { answer: ReadResult<string> | null };

/** What `text()` answered, which is a result, never a rejection. */
export const NoteAnswer: React.FunctionComponent<NoteAnswerProps> = ({
  answer,
}) => {
  if (answer === null) {
    return null;
  }

  if (answer.status === "missing") {
    return (
      <p role="status" className={noticeStyles({ tone: "neutral" })}>
        No note is saved yet: text() answered missing.
      </p>
    );
  }

  if (answer.status === "failed") {
    return (
      <p role="status" className={noticeStyles({ tone: "danger" })}>
        {ERROR_WORDS[answer.error.code]}
      </p>
    );
  }

  return (
    <figure role="status" className={noticeStyles({ tone: "positive" })}>
      <blockquote className="min-w-0 break-words whitespace-pre-wrap">
        {answer.value}
      </blockquote>
    </figure>
  );
};
