import { lazy, type ComponentType } from "react";

export type Project = {
  title: string;
  about: string;
  venue: string;
  href: string;
  image?: string; // its object on its own. Without one, a cloth covers it
  name?: string;
  play?: ComponentType<any>; // opens in the page. Its href has no last slash, so that its links to the paper load it
};
// The first three stand in the 3D room, in this order (see model.ts). Add new ones
// after them: one entry here makes a card below the room.
export const projects: Project[] = [
  {
    title: "Audited Discovery",
    about: "Controlling False Discoveries via Auditing Scientific Agents",
    venue: "Preprint 2026",
    href: "/audited-discovery",
    image: "/audited.webp",
    name: "The Iris",
    play: lazy(() => import("./Iris")),
  },
  {
    title: "Contrastive Discovery",
    about: "Open-Ended Scientific Discovery over Competing Explanations",
    venue: "NeurIPS 2026",
    href: "/contrastive-discovery/",
    image: "/contrastive.webp",
    name: "The Prism",
  },
  {
    title: "AgentSSL",
    about: "Can MLE Agents Leverage Unlabeled Data?",
    venue: "NeurIPS 2026",
    href: "/AgentSSL/",
  },
];
