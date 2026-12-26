import type React from "react";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";

import { runChecks } from "src/checks/runChecks";
import type { CheckReport } from "src/types/CheckReport";
import { deliverReports } from "src/utils/deliverReports";

type Run =
  | { state: "running" }
  | { state: "done"; reports: CheckReport[]; delivered: boolean };

const getLine = (report: CheckReport) => {
  if (report.status === "passed") {
    return `PASS ${report.suite}: ${report.passed.length} checks`;
  }

  return `FAIL ${report.suite}: ${report.message} ${report.cause ?? ""}`;
};

export const Application: React.FunctionComponent = () => {
  const [run, setRun] = useState<Run>({ state: "running" });

  useEffect(() => {
    const finish = async () => {
      const reports = await runChecks();
      const delivered = await deliverReports(reports);

      setRun({ state: "done", reports, delivered });
    };

    finish();
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Porter device checks</Text>
      {run.state === "running" ? (
        <Text>Running…</Text>
      ) : (
        <>
          {run.reports.map((report) => (
            <Text key={report.suite}>{getLine(report)}</Text>
          ))}
          <Text>
            {run.delivered
              ? "Reported to the backend."
              : "The backend did not answer; the results above were not reported."}
          </Text>
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  content: { gap: 12, padding: 24, paddingTop: 80 },
  title: { fontSize: 22, fontWeight: "600" },
});
