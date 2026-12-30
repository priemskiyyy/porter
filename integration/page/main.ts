import { gcsScenarios } from "porter-integration/page/gcs";
import { httpScenarios } from "porter-integration/page/http";
import { s3Scenarios } from "porter-integration/page/s3";
import { supabaseScenarios } from "porter-integration/page/supabase";
import { tusScenarios } from "porter-integration/page/tus";
import { xhrScenarios } from "porter-integration/page/xhr";

const pageScenarios = Object.freeze({
  s3: s3Scenarios,
  gcs: gcsScenarios,
  supabase: supabaseScenarios,
  tus: tusScenarios,
  http: httpScenarios,
  xhr: xhrScenarios,
});

declare global {
  // Playwright calls the scenarios with page.evaluate.
  var scenarios: typeof pageScenarios;
}

globalThis.scenarios = pageScenarios;
