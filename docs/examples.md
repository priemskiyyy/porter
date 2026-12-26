---
description: "Parcel, the Porter demo: a file-sharing inbox that runs a simulated storage inside the page, with a lab that slows, drops and refuses uploads so every state shows."
---

# The Parcel demo

Parcel is a small file-sharing inbox for a studio, built on Porter. The page runs a simulated storage in the browser, so nothing leaves your machine, and a lab breaks it on purpose: a slow network, a dropped connection, a lost answer, an expired grant, a full quota.

- **React** is the full tour: the inbox, the latest transfer with its three facts, every transfer, the storages and what each cannot do, the lab beside the network log, and the timeline, with the devtools panel, which the examples mount while developing and in a build made with `VITE_PORTER_DEVTOOLS=true`, as the demo and the browser tests are.
- **Vue, Solid and Svelte** show the inbox and the latest transfer with the same simulated storage.
- **Expo** picks real files, keeps drafts on the device and uploads them to the example server over real HTTP.

```sh
pnpm install
pnpm build
pnpm dev
```

The examples live in the repository's `examples/` folder, each with its own README.
