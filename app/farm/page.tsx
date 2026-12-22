import type { Metadata } from "next";
import { FarmDashboard } from "@/components/farm-dashboard";

export const metadata: Metadata = { title: "X_Farm | Ferma" };

export default function FarmPage() {
  return <FarmDashboard />;
}
