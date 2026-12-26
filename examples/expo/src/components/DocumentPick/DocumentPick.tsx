import { source } from "@priemskiyyy/porter";
import { getDocumentAsync } from "expo-document-picker";
import type React from "react";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "src/components/Button/Button";
import { Card } from "src/components/Card/Card";
import { EmptyState } from "src/components/EmptyState/EmptyState";
import { FileRow } from "src/components/FileRow/FileRow";
import type { LocalFile } from "src/types/LocalFile";
import { getKeyName } from "src/utils/getKeyName";

type DocumentPickProps = {
  onDraftSave: (file: LocalFile) => void;
  onUpload: (file: LocalFile) => void;
};

export const DocumentPick: React.FunctionComponent<DocumentPickProps> = ({
  onDraftSave,
  onUpload,
}) => {
  const [picked, setPicked] = useState<LocalFile | null>(null);

  const handlePickPress = async () => {
    const asset = (await getDocumentAsync()).assets?.[0];

    if (asset === undefined) {
      return;
    }

    setPicked({
      name: getKeyName(asset.name),
      source: source.uri(asset.uri, {
        name: asset.name,
        contentType: asset.mimeType,
        size: asset.size,
      }),
    });
  };

  return (
    <Card
      title="Pick a document"
      description="The picker copies it into the app's cache and answers its file URI. Porter takes only the URI, and the upload task streams the bytes from disk."
    >
      {picked === null ? (
        <EmptyState
          title="Nothing picked"
          description="Pick any file. The inbox takes images, videos, PDFs and text up to 25 MB."
        />
      ) : (
        <View style={styles.picked}>
          <FileRow
            name={picked.name}
            size={picked.source.size}
            contentType={picked.source.hints.contentType}
          />
          <View style={styles.actions}>
            <Button
              label="Save as a draft"
              variant="secondary"
              onPress={() => onDraftSave(picked)}
            />
            <Button
              label="Upload to the inbox"
              variant="primary"
              onPress={() => onUpload(picked)}
            />
          </View>
        </View>
      )}
      <Button
        label={picked === null ? "Pick a document" : "Pick another"}
        variant="secondary"
        onPress={handlePickPress}
      />
    </Card>
  );
};

const styles = StyleSheet.create({
  picked: { gap: 12 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
