import { createApp } from "vue";

import { createParcelRuntime } from "example-shared/runtime/createParcelRuntime";
import Application from "src/Application.vue";
import "src/style.css";

const runtime = createParcelRuntime();

createApp(Application, { runtime }).mount("#root");
