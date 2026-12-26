import { useClipboard } from "src/hooks/useClipboard";

type CopyButtonProps = {
  text: string;
};

export const CopyButton = (props: CopyButtonProps) => {
  const { hasCopied, copy, reset } = useClipboard();

  return (
    <>
      <button
        type="button"
        class="copy"
        onClick={() => copy(props.text)}
        onPointerLeave={reset}
        onBlur={reset}
      >
        {hasCopied() ? "Copied" : "Copy"}
      </button>
      <span class="visually-hidden" role="status">
        {hasCopied() ? "Copied" : ""}
      </span>
    </>
  );
};
