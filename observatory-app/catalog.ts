import { lazy } from "react";
export const paper = "https://arxiv.org/html/2612.23740v1";
export const bays = [
  {
    name: "The Filter",
    title: "Audited Discovery",
    slug: "filter",
    question: "Which findings would you report?",
    href: paper,
    position: 19.7,
    Instrument: lazy(() => import("./Filter")),
  },
  {
    name: "The Prism",
    title: "Contrastive Discovery",
    href: "/contrastive-discovery/",
    position: 49.6,
  },
  { name: "The Atlas", title: "In development", position: 77.1 },
];
