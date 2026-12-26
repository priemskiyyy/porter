import { expect, test } from "vitest";

import { styles } from "src/styles";

type Rgb = [number, number, number];

const [darkBlock = "", lightRest = ""] = styles.split(
  "@media (prefers-color-scheme: light)",
);

const lightBlock = lightRest.split("*, *::before")[0] ?? "";

const readTokens = (block: string) =>
  new Map(
    Array.from(
      block.matchAll(/--([a-z-]+): (#[0-9a-f]{6})/g),
      (match): [string, string] => [match[1] ?? "", match[2] ?? ""],
    ),
  );

const toRgb = (color: string): Rgb => {
  const value = Number.parseInt(color.slice(1), 16);

  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const toLinear = (channel: number) => {
  const unit = channel / 255;

  if (unit <= 0.03928) {
    return unit / 12.92;
  }

  return ((unit + 0.055) / 1.055) ** 2.4;
};

const toLuminance = ([red, green, blue]: Rgb) =>
  0.2126 * toLinear(red) + 0.7152 * toLinear(green) + 0.0722 * toLinear(blue);

const toContrast = (first: Rgb, second: Rgb) => {
  const [lighter = 0, darker = 0] = [
    toLuminance(first),
    toLuminance(second),
  ].sort((a, b) => b - a);

  return (lighter + 0.05) / (darker + 0.05);
};

const mix = (front: Rgb, back: Rgb, share: number): Rgb => [
  Math.round(front[0] * share + back[0] * (1 - share)),
  Math.round(front[1] * share + back[1] * (1 - share)),
  Math.round(front[2] * share + back[2] * (1 - share)),
];

const themes: [string, Map<string, string>][] = [
  ["dark", readTokens(darkBlock)],
  ["light", readTokens(lightBlock)],
];

const token = (tokens: Map<string, string>, name: string) => {
  const color = tokens.get(name);

  if (color === undefined) {
    throw new Error(`Expected the token --${name}`);
  }

  return toRgb(color);
};

const TEXT_ON_SURFACE: [string, string][] = [
  ["text", "bg"],
  ["muted", "bg"],
  ["accent-text", "bg"],
  ["ok", "bg"],
  ["warn", "bg"],
  ["error", "bg"],
  ["info", "bg"],
  ["text", "raised"],
  ["muted", "raised"],
  ["accent-text", "raised"],
  ["ok", "raised"],
  ["warn", "raised"],
  ["error", "raised"],
  ["muted", "hover"],
  ["error", "hover"],
  ["accent-text", "hover"],
  ["info", "hover"],
  ["text", "well"],
];

test.each(themes)(
  "%s theme: every text colour reaches 4.5:1 on the surface it is drawn on, the hovered row included",
  (_, tokens) => {
    const failing = TEXT_ON_SURFACE.flatMap(([foreground, surface]) => {
      const ratio = toContrast(
        token(tokens, foreground),
        token(tokens, surface),
      );

      if (ratio >= 4.5) {
        return [];
      }

      return [`${foreground} on ${surface}: ${ratio.toFixed(2)}`];
    });

    expect(failing).toEqual([]);
  },
);

test.each(themes)(
  "%s theme: the selected chip's text and the search field's border reach 4.5:1 and 3:1",
  (_, tokens) => {
    const selected = mix(token(tokens, "accent"), token(tokens, "bg"), 0.12);

    expect(
      toContrast(token(tokens, "accent-text"), selected),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      toContrast(token(tokens, "field"), token(tokens, "bg")),
    ).toBeGreaterThanOrEqual(3);
  },
);

test("a browser without color-mix still gets a solid panel, launcher and selected state", () => {
  expect(styles).toContain(
    "background: var(--bg); background: color-mix(in srgb, var(--bg) 94%, transparent);",
  );
  expect(styles).toContain(
    "background: var(--bg); background: color-mix(in srgb, var(--bg) 92%, transparent);",
  );
  expect(
    styles.match(
      /background: var\(--hover\); border-color: var\(--border\); background: color-mix/g,
    ),
  ).toHaveLength(2);
});

test("forced colours draw the status dots as distinct shapes from system colours", () => {
  expect(styles).toContain("@media (forced-colors: active)");
  expect(styles).toContain(
    '.dot[data-state="error"] { border-radius: 0; background: Mark; }',
  );
});
