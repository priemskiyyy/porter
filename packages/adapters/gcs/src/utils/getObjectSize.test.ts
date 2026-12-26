import { expect, test } from "vitest";

import { getObjectSize } from "src/utils/getObjectSize";

const answer = (body: string) => ({ status: 200, headers: {}, body });

test("the object resource's own size is read, not one a custom metadata key spoofs", () => {
  const body = JSON.stringify({
    kind: "storage#object",
    metadata: { size: "999" },
    size: "100",
  });

  expect(getObjectSize(answer(body))).toBe(100);
});

test("a body that is cut, is no JSON, or holds no size says nothing", () => {
  for (const body of [
    '{"kind":"storage#object","size":"10',
    "not json",
    "[]",
    '{"size":100}',
    '{"name":"a"}',
    "",
  ]) {
    expect(getObjectSize(answer(body)), body).toBeNull();
  }
});
