import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RiskBadge } from "@/components/shared/risk-badge";
import { fetchPublicListingById, formatListingPrice } from "@/lib/api/listings";

type ShareListingPageProps = {
  params: Promise<{ id: string }>;
};

export function generateStaticParams() {
  return [
    { id: "listing-neon-royale" },
    { id: "listing-drift-legacy" },
    { id: "listing-shadow-era" },
    { id: "listing-arena-veteran" },
  ];
}

function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL || "https://ghostplay.netlify.app";
}

export async function generateMetadata({ params }: ShareListingPageProps): Promise<Metadata> {
  const { id } = await params;

  try {
    const listing = await fetchPublicListingById(id);
    const title = `${listing.title} • Ghost Listings`;
    const baseDescription = `${listing.description.slice(0, 140)}${listing.description.length > 140 ? "..." : ""}`;
    const description = `${baseDescription} Price: ${formatListingPrice(listing.price)}.`;
    const image = listing.screenshots[0] || `${appUrl()}/og-default.png`;
    const url = `${appUrl()}/share/${id}`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        url,
        type: "website",
        images: [
          {
            url: image,
            width: 1200,
            height: 630,
            alt: listing.title,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [image],
      },
    };
  } catch {
    return {
      title: "Ghost Listing Preview",
      description: "View a listing preview on Ghost.",
    };
  }
}

export default async function ShareListingPage({ params }: ShareListingPageProps) {
  const { id } = await params;

  let listing;
  try {
    listing = await fetchPublicListingById(id);
  } catch {
    notFound();
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-350 px-3 py-10 sm:px-10">
      <section className="space-y-6 py-1 sm:py-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs tracking-wide text-muted-foreground uppercase">Shared Listing Preview</p>
          <Link
            href="/dashboard"
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-foreground hover:bg-white/10"
          >
            Explore Demo
          </Link>
        </div>

        <article className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-background/40">
            {listing.screenshots[0] ? (
              <Image
                src={listing.screenshots[0]}
                alt={listing.title}
                width={1400}
                height={320}
                className="h-80 w-full object-cover"
                unoptimized
              />
            ) : (
              <div className="flex h-80 items-center justify-center text-sm text-muted-foreground">
                No screenshot available
              </div>
            )}
          </div>

          <div className="space-y-5 rounded-2xl border border-white/10 bg-background/45 p-5">
            <div>
              <p className="text-xs tracking-wide text-muted-foreground uppercase">Public Listing</p>
              <h1 className="mt-2 text-2xl font-semibold text-foreground">{listing.title}</h1>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <div>
                <p className="text-xs text-muted-foreground">Price</p>
                <p className="text-lg font-semibold text-foreground">{formatListingPrice(listing.price)}</p>
              </div>
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-muted-foreground">
                {listing.genre}
              </span>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Seller</p>
              <div className="mt-1 flex items-center gap-2">
                <p className="text-sm text-foreground">@{listing.owner.username || "unknown"}</p>
                <RiskBadge riskLevel={listing.owner.riskLevel} />
              </div>
            </div>

            <p className="text-sm leading-7 text-muted-foreground">{listing.description}</p>

            {listing.credentials.length > 0 ? (
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-3">
                <p className="text-xs tracking-wide text-muted-foreground uppercase">
                  Delivery details preview
                </p>
                <div className="space-y-1">
                  {listing.credentials.map((credential, index) => (
                    <p key={`${credential.label}-${index}`} className="text-xs text-foreground/85">
                      {credential.label}: <span className="font-mono">{credential.value}</span>
                    </p>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="space-y-2">
              <p className="text-xs text-amber-200/85">
                Public portfolio preview. Purchases are disabled in demo mode.
              </p>
              <Link
                href={`/marketplace/${listing.id}`}
                className="inline-flex w-full items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:brightness-110"
              >
                View Demo Listing
              </Link>
            </div>
          </div>
        </article>
      </section>
    </main>
  );
}
