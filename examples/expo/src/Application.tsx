import type { WriteMode } from "@priemskiyyy/porter";
import { usePorter } from "@priemskiyyy/porter-react";
import type React from "react";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import { getTransferFacts } from "example-shared/formatting/getTransferFacts";
import {
  ACCEPTED_CONTENT_TYPES,
  MAXIMUM_FILE_SIZE,
} from "example-shared/parcel/constants/limits";
import { DocumentPick } from "src/components/DocumentPick/DocumentPick";
import { DraftList } from "src/components/DraftList/DraftList";
import { Header } from "src/components/Header/Header";
import { LatestTransfer } from "src/components/LatestTransfer/LatestTransfer";
import { ModeSwitcher } from "src/components/ModeSwitcher/ModeSwitcher";
import { SharedFileList } from "src/components/SharedFileList/SharedFileList";
import { TransferList } from "src/components/TransferList/TransferList";
import { useSharedFiles } from "src/hooks/useSharedFiles";
import type { LocalFile } from "src/types/LocalFile";
import { COLORS } from "src/utils/constants/colors";
import { getDrafts } from "src/utils/getDrafts";

export const Application: React.FunctionComponent = () => {
  const porter = usePorter();
  const [mode, setMode] = useState<WriteMode>("create");
  const [drafts, setDrafts] = useState(getDrafts);
  const { files, refresh } = useSharedFiles();

  const handleDraftSave = ({ name, source }: LocalFile) => {
    porter
      .storage("drafts")
      .file(name)
      .write(source, { mode: "upsert" })
      .result.then(() => setDrafts(getDrafts()));
  };

  const handleUpload = ({ name, source }: LocalFile) => {
    porter
      .storage("inbox")
      .file(name)
      .write(source, {
        mode,
        validation: {
          size: { maximum: MAXIMUM_FILE_SIZE },
          contentTypes: ACCEPTED_CONTENT_TYPES,
        },
      })
      .result.then((outcome) => {
        if (getTransferFacts(outcome).confirmed === "yes") {
          refresh();
        }
      });
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Header />
      <ModeSwitcher mode={mode} onModeSelect={setMode} />
      <LatestTransfer />
      <DocumentPick onDraftSave={handleDraftSave} onUpload={handleUpload} />
      <DraftList drafts={drafts} onUpload={handleUpload} />
      <TransferList />
      <SharedFileList files={files} onRefresh={refresh} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { gap: 16, padding: 16, paddingTop: 64, paddingBottom: 40 },
});
