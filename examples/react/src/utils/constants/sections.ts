import type { Section } from "src/types/Section";
import type { SectionId } from "src/types/SectionId";

export const SECTIONS: Record<SectionId, Section> = {
  app: { number: 1, title: "Send a file to the studio", label: "Try it" },
  transfers: {
    number: 2,
    title: "Every transfer, as it ended",
    label: "Transfers",
  },
  storages: {
    number: 3,
    title: "Two storages, one contract",
    label: "Storages",
  },
  lab: { number: 4, title: "Break the upload", label: "Lab" },
  timeline: { number: 5, title: "Watch it happen", label: "Timeline" },
};

export const SECTION_IDS: SectionId[] = [
  "app",
  "transfers",
  "storages",
  "lab",
  "timeline",
];
