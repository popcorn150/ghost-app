import { AuthGate } from "@/features/auth/auth-gate";
import { BuyerEscrowWidget } from "@/features/orders/buyer-escrow-widget";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate>
      {children}
      <BuyerEscrowWidget />
    </AuthGate>
  );
}
