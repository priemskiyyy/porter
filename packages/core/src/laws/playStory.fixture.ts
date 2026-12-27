import { findBroken } from "src/laws/findBroken.fixture";
import { World } from "src/laws/World.fixture";
import type { Act } from "src/laws/World.fixture";

export type Story = {
  acts: Act[];
  /** One more act, inside of the callback with this number. */
  inside: { at: number; act: Act } | null;
};

/** Plays one story and asks after each act. It always ends with the end, after which nothing may be left. */
export const playStory = async ({ acts, inside }: Story) => {
  const world = new World({ inside });

  for (const act of [...acts, "dispose"] satisfies Act[]) {
    world.perform(act);
    await world.rest();

    const broken = findBroken(world);

    if (broken !== null) {
      return {
        broken: `${broken}, after "${act}"`,
        callbacks: world.callbacks,
      };
    }
  }

  return { broken: null, callbacks: world.callbacks };
};
