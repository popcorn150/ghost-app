import ListingDetailsClient from "./listing-details-client";

export function generateStaticParams() {
  return [
    { id: "listing-neon-royale" },
    { id: "listing-drift-legacy" },
    { id: "listing-shadow-era" },
    { id: "listing-arena-veteran" },
  ];
}

export default function ListingDetailsPage() {
  return <ListingDetailsClient />;
}
