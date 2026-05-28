export type TournamentStatus = "UPCOMING" | "LIVE" | "ENDED";

export type TournamentItem = {
  id: string;
  gameName: string;
  tournamentName: string;
  seasonName: string;
  imageUrl: string;
  entryFeeKobo: number;
  prizePoolText: string;
  startsAt: string;
  status: TournamentStatus;
  rules: string[];
  createdAt: string;
  updatedAt: string;
  _count?: {
    registrations: number;
  };
};

export type TournamentRegistrationItem = {
  id: string;
  tournamentId: string;
  profileId: string;
  track: "FREELANCE_GAMER" | "GAMER_GUILD";
  playerName: string;
  guildName: string | null;
  representativeName: string | null;
  avatarUrlSnapshot: string | null;
  createdAt: string;
  tournament: {
    id: string;
    gameName: string;
    tournamentName: string;
    seasonName: string;
    imageUrl: string;
    startsAt: string;
    status: TournamentStatus;
    entryFeeKobo: number;
    prizePoolText: string;
  };
};

function apiBaseUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!baseUrl) {
    throw new Error("Missing NEXT_PUBLIC_API_BASE_URL");
  }
  return baseUrl;
}

async function parseError(response: Response, fallback: string) {
  try {
    const payload = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(payload.message)) return payload.message.join(". ");
    if (payload.message) return payload.message;
  } catch {
    // keep fallback
  }
  return fallback;
}

export async function fetchTournaments() {
  const response = await fetch(`${apiBaseUrl()}/tournaments`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to load tournaments (${response.status})`));
  }

  return (await response.json()) as TournamentItem[];
}

export async function fetchMyTournamentRegistrations(accessToken: string) {
  const response = await fetch(`${apiBaseUrl()}/tournaments/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to load your tournament registrations (${response.status})`));
  }

  return (await response.json()) as TournamentRegistrationItem[];
}

export async function initializeTournamentCheckout(
  accessToken: string,
  tournamentId: string,
  payload:
    | {
        track: "FREELANCE_GAMER";
        useGhostUsername: boolean;
        playerName?: string;
      }
    | {
        track: "GAMER_GUILD";
        useDefaultGuildName: boolean;
        guildName?: string;
        representativeName: string;
      },
) {
  const response = await fetch(`${apiBaseUrl()}/tournaments/${tournamentId}/checkout`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to initialize checkout (${response.status})`));
  }

  return (await response.json()) as
    | {
        success: true;
        mode: "PAID";
        payment: {
          provider: "KORAPAY";
          reference: string;
          authorizationUrl: string;
        };
      }
    | {
        success: true;
        mode: "FREE";
        registration: {
          tournamentId: string;
          profileId: string;
          track: "FREELANCE_GAMER" | "GAMER_GUILD";
          playerName: string;
          guildName: string | null;
          representativeName: string | null;
        };
      };
}

export async function confirmTournamentCheckout(accessToken: string, reference: string) {
  const response = await fetch(`${apiBaseUrl()}/tournaments/checkout/confirm`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ reference }),
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to confirm tournament checkout (${response.status})`));
  }

  return (await response.json()) as {
    success: boolean;
    status: string;
    processed?: boolean;
    alreadyProcessed?: boolean;
  };
}
