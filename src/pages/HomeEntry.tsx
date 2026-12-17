import { lazy, Suspense } from "react";
import { Navigate } from "react-router-dom";
import Lp3 from "./Lp3";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { isBlackActive } from "@/lib/pricingSchedule";

const Black = lazy(() => import("./Black"));

/** Durante a Black (1–30/nov, Brasília) a página inicial mostra a Black; depois volta à LP3. Quem já paga vai direto ao Início. */
export default function HomeEntry() {
  const { isPaidSubscriber } = useSubscription();
  if (isPaidSubscriber) return <Navigate to="/dashboard" replace />;
  if (!isBlackActive()) return <Lp3 />;
  return (
    <Suspense fallback={<div className="dark min-h-screen bg-background" />}>
      <Black />
    </Suspense>
  );
}
