import { fetchMyProfile } from "@/lib/api/profile";

function isSafeAppPath(path: string | null | undefined): path is string {
  if (!path || !path.startsWith("/")) {
    return false;
  }

  const blockedPrefixes = ["/login", "/auth", "/onboarding"];
  return !blockedPrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export async function resolvePostLoginPath(options: {
  accessToken: string;
  nextPath?: string | null;
}) {
  const { accessToken, nextPath } = options;

  const profile = await fetchMyProfile(accessToken);

  if (profile.status === "INCOMPLETE") {
    return "/onboarding";
  }

  if (isSafeAppPath(nextPath)) {
    return nextPath;
  }

  return "/dashboard";
}
