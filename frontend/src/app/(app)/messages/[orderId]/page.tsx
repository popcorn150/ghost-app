import MessagesClient from "./messages-client";

export function generateStaticParams() {
  return [{ orderId: "demo-order-001" }];
}

export default function OrderMessagesPage() {
  return <MessagesClient />;
}
