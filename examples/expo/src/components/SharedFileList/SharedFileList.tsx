import type React from "react";
import { StyleSheet, View } from "react-native";

import { ERROR_WORDS } from "example-shared/formatting/constants/errorWords";
import { Button } from "src/components/Button/Button";
import { Card } from "src/components/Card/Card";
import { EmptyState } from "src/components/EmptyState/EmptyState";
import { FileRow } from "src/components/FileRow/FileRow";
import type { SharedFiles } from "src/types/SharedFiles";
import { COLORS } from "src/utils/constants/colors";
import { PARCEL_URL } from "src/utils/constants/parcelUrl";

type SharedFileListProps = { files: SharedFiles; onRefresh: () => void };

const Files: React.FunctionComponent<{ files: SharedFiles }> = ({ files }) => {
  if (files.state === "loading") {
    return (
      <EmptyState
        title="Asking Parcel"
        description={`GET ${PARCEL_URL}/files`}
      />
    );
  }

  if (files.state === "failed") {
    return (
      <EmptyState
        title="Parcel's server did not answer"
        description={`${ERROR_WORDS[files.code]} Is it running at ${PARCEL_URL}?`}
      />
    );
  }

  if (files.files.length === 0) {
    return (
      <EmptyState
        title="The inbox is empty"
        description="Upload a file. It appears here once Parcel confirms it."
      />
    );
  }

  return (
    <View role="list" accessibilityLabel="Shared files" style={styles.list}>
      {files.files.map((file) => (
        <View key={file.key} role="listitem" style={styles.item}>
          <FileRow
            name={file.name}
            size={file.size}
            contentType={file.contentType}
          />
        </View>
      ))}
    </View>
  );
};

export const SharedFileList: React.FunctionComponent<SharedFileListProps> = ({
  files,
  onRefresh,
}) => (
  <Card
    title="Shared files"
    description="What Parcel's server confirmed, as the studio sees it. It refreshes after every confirmed upload."
  >
    <Files files={files} />
    <Button label="Refresh" variant="secondary" onPress={onRefresh} />
  </Card>
);

const styles = StyleSheet.create({
  list: { marginVertical: -10 },
  item: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.sunken,
  },
});
