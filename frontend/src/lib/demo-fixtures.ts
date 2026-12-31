export const demoListings = [
  {
    id: "listing-neon-royale",
    title: "Neon Royale Account",
    description: "Fictional showcase account with rare cosmetic sets and level progression.",
    price: 1850000,
    genre: "Battle Royale",
    screenshots: ["/fortnite-key-art.jpg"],
    credentials: [{ label: "Demo username", value: "not-a-real-account" }, { label: "Demo status", value: "Sample only" }],
    createdAt: "2026-10-12T10:00:00.000Z",
    owner: { username: "pixelpilot", riskLevel: "LOW" },
  },
  {
    id: "listing-drift-legacy",
    title: "Drift Legacy Garage",
    description: "Curated sample garage with fictional vehicles and completed challenges.",
    price: 1240000,
    genre: "Racing",
    screenshots: ["/GHOST.png"],
    credentials: [{ label: "Demo username", value: "fictional-gamer" }],
    createdAt: "2026-11-03T13:30:00.000Z",
    owner: { username: "nightshift", riskLevel: "LOW" },
  },
  {
    id: "listing-shadow-era",
    title: "Shadow Era Collection",
    description: "Demonstration profile featuring a fictional legendary inventory.",
    price: 980000,
    genre: "Action RPG",
    screenshots: ["/landingpage/credHandling.webp"],
    credentials: [{ label: "Demo inventory", value: "Sample data" }],
    createdAt: "2026-11-18T09:15:00.000Z",
    owner: { username: "lunarfox", riskLevel: "MEDIUM" },
  },
  {
    id: "listing-arena-veteran",
    title: "Arena Veteran Bundle",
    description: "Portfolio showcase of a fictional competitive season history.",
    price: 760000,
    genre: "Sports",
    screenshots: ["/landingpage/escrowSystem.webp"],
    credentials: [{ label: "Demo profile", value: "No live login" }],
    createdAt: "2026-12-01T16:45:00.000Z",
    owner: { username: "goalglitch", riskLevel: "LOW" },
  },
];

export function demoNotice(operation = "This operation"): never {
  throw new Error(`${operation} is disabled in Portfolio Demo mode. No real data or payments are used.`);
}
