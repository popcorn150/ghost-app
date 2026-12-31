import ProfileClient from "./profile-client";

export function generateStaticParams() {
  return [
    { username: "pixelpilot" },
    { username: "nightshift" },
    { username: "lunarfox" },
    { username: "goalglitch" },
  ];
}

export default function PublicProfilePage() {
  return <ProfileClient />;
}
