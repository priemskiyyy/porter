import type React from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "src/components/Button/Button";
import { Card } from "src/components/Card/Card";
import { EmptyState } from "src/components/EmptyState/EmptyState";
import { FileRow } from "src/components/FileRow/FileRow";
import type { LocalFile } from "src/types/LocalFile";
import { COLORS } from "src/utils/constants/colors";

type DraftListProps = {
  drafts: LocalFile[];
  onUpload: (file: LocalFile) => void;
};

export const DraftList: React.FunctionComponent<DraftListProps> = ({
  drafts,
  onUpload,
}) => (
  <Card
    title="Drafts"
    description="Saved into the app's documents by the Expo storage, so they outlive the picker's cache. Upload one to the inbox."
  >
    {drafts.length === 0 ? (
      <EmptyState
        title="No drafts"
        description="Pick a document above and save it as a draft."
      />
    ) : (
      <View role="list" accessibilityLabel="Drafts" style={styles.list}>
        {drafts.map((draft) => (
          <View key={draft.name} role="listitem" style={styles.item}>
            <FileRow
              name={draft.name}
              size={draft.source.size}
              contentType={draft.source.hints.contentType}
            >
              <Button
                label="Upload"
                accessibilityLabel={`Upload ${draft.name}`}
                variant="secondary"
                onPress={() => onUpload(draft)}
              />
            </FileRow>
          </View>
        ))}
      </View>
    )}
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
