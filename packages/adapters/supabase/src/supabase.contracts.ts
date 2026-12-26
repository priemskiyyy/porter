import { Porter, source } from "@priemskiyyy/porter";
import type { createClient } from "@supabase/supabase-js";
import { expectTypeOf } from "vitest";

import { supabase } from "src/supabase";
import type { SupabaseStorageLike } from "src/types/SupabaseStorageLike";

declare const client: ReturnType<typeof createClient>;

const photos = supabase({ sdk: client.storage, bucket: "photos" });
const porter = new Porter({ storages: { photos } });

expectTypeOf(client.storage).toExtend<SupabaseStorageLike>();
expectTypeOf(photos.native).toEqualTypeOf<typeof client.storage>();

// @ts-expect-error The storage takes supabase.storage, not one bucket's file API.
supabase({ sdk: client.storage.from("photos"), bucket: "photos" });

const file = porter.storage("photos").file("a.jpg");

file.write(source.bytes(new Uint8Array()), { mode: "create" });

// @ts-expect-error supabase-js cannot stream a file URI.
file.write(source.uri("file:///a.jpg"), { mode: "create" });
