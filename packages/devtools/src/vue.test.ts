import { PorterProvider } from "@priemskiyyy/porter-vue";
import { mount } from "@vue/test-utils";
import { afterEach, expect, test } from "vitest";
import { defineComponent, h, nextTick, shallowRef } from "vue";
import type { ShallowRef } from "vue";
import { renderToString } from "vue/server-renderer";

import { countSubscriptions, createPorter } from "src/porter.fixture";
import { PorterDevtools } from "src/vue";

afterEach(() => {
  localStorage.clear();
});

type TestPorter = ReturnType<typeof createPorter>["porter"];

const Application = (porter: Pick<ShallowRef<TestPorter>, "value">) =>
  defineComponent(
    () => () =>
      h(
        PorterProvider,
        { porter: porter.value },
        { default: () => h(PorterDevtools, { initialIsOpen: true }) },
      ),
  );

test("the Vue wrapper mounts the panel for the provider's Porter, follows another, and removes it on unmount", async () => {
  const first = createPorter();
  const second = createPorter("second");
  const current = shallowRef(first.porter);
  const wrapper = mount(Application(current));

  await nextTick();

  const host = wrapper.find("[data-porter-devtools]").element;

  expect(host.shadowRoot?.textContent).toContain("mock · write");
  expect(first.control.calls()).toEqual([]);

  current.value = second.porter;
  await nextTick();
  expect(host.shadowRoot?.textContent).toContain("second · write");

  wrapper.unmount();
  expect(host.shadowRoot?.childElementCount).toBe(0);
});

test("server rendering emits only the host element and observes nothing", async () => {
  const { porter, control } = createPorter();
  const { live, diagnostics } = countSubscriptions(porter.diagnostics);

  porter.diagnostics = diagnostics;

  const html = await renderToString(h(Application({ value: porter })));

  // The markers are the provider's slot fragment; inside it is the empty host alone.
  expect(html).toBe("<!--[--><div data-porter-devtools></div><!--]-->");
  expect(live).toEqual({ snapshots: 0, events: 0 });
  expect(control.calls()).toEqual([]);
});

test("the boolean shorthand opens the panel, as <PorterDevtools initial-is-open /> compiles to an empty string", async () => {
  const { porter } = createPorter();

  const wrapper = mount(
    defineComponent(
      () => () =>
        h(
          PorterProvider,
          { porter },
          {
            default: () => h(PorterDevtools, { "initial-is-open": "" }),
          },
        ),
    ),
  );

  await nextTick();

  const root = wrapper.find("[data-porter-devtools]").element.shadowRoot;

  expect(root?.querySelector("aside")).not.toBeNull();
  expect(root?.querySelector(".launcher")).toBeNull();

  wrapper.unmount();
});
