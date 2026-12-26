import { Porter } from "@priemskiyyy/porter";
import { http } from "@priemskiyyy/porter-http";
import { memory } from "@priemskiyyy/porter-memory";

import { createGrants } from "example-shared/backend/createGrants";
import { createNetworkLog } from "example-shared/backend/createNetworkLog";
import { createParcelBucket } from "example-shared/backend/createParcelBucket";
import { createParcelServer } from "example-shared/backend/createParcelServer";
import { createParcelLab } from "example-shared/lab/createParcelLab";

/**
 * One Parcel: its Porter over the real HTTP and memory adapters, the
 * simulated bucket and server they talk to, the lab that breaks them and the
 * log of every request. Nothing leaves the page.
 */
export const createParcelRuntime = () => {
  const lab = createParcelLab();
  const network = createNetworkLog();
  const grants = createGrants();
  const bucket = createParcelBucket({ lab, network, grants });
  const server = createParcelServer({ lab, network, bucket, grants });

  const porter = new Porter({
    storages: {
      inbox: http({
        transport: bucket.transport,
        modes: ["create", "upsert"],
        prepare: server.sign,
        complete: server.confirm,
      }),
      notes: memory({ quota: { bytes: 65_536, files: 20 } }),
    },
    limits: { concurrency: 2, history: 30 },
    retry: { attempts: 3, delay: { base: 800, maximum: 4_000 } },
  });

  return { porter, lab, network, bucket, server };
};
