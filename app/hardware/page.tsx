import type { Metadata } from "next";
import { HardwarePage } from "@/components/hardware-page";

export const metadata: Metadata = {
  title: "X_Farm | Echipamente",
  description: "Node, Flow și Climate: conceptele de echipamente X_Farm pentru senzori, udare, aer și lumină.",
};

export default function Page() {
  return <HardwarePage />;
}
