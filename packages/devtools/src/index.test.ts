import { expect, test } from "vitest";

import * as api from "src/index";
import * as react from "src/react";
import * as solid from "src/solid";
import * as svelte from "src/svelte";
import * as vue from "src/vue";

test("each entry exposes its panel and nothing else", () => {
  expect(Object.keys(api)).toEqual(["PorterDevtools"]);
  expect(Object.keys(react)).toEqual(["PorterDevtools"]);
  expect(Object.keys(vue)).toEqual(["PorterDevtools"]);
  expect(Object.keys(solid)).toEqual(["PorterDevtools"]);
  expect(Object.keys(svelte)).toEqual(["createDevtools"]);
});
