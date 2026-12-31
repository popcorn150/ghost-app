import { demoNotice } from "@/lib/demo-fixtures";
export type ProfileStatus = "INCOMPLETE" | "ACTIVE" | "SUSPENDED";
export type ProfileMe = { id: string; supabaseId: string; email: string; username: string | null; avatarUrl: string | null; bio: string | null; socials: Array<{ label: string; url: string }> | null; payoutBankName: string | null; payoutBankCode: string | null; payoutAccountNumber: string | null; payoutAccountName: string | null; payoutUpdatedAt: string | null; status: ProfileStatus; riskLevel: string; disputeCount: number; achievementsCount?: number; createdAt: string; updatedAt: string };
export type NigerianBank = { id: number; name: string; code: string };
export type PayoutReadiness = { isReady: boolean; missingFields: string[]; message: string; updatedAt: string | null };
const demoProfile: ProfileMe = { id:"demo-profile", supabaseId:"fictional", email:"demo@ghostplay.example", username:"pixelpilot", avatarUrl:"/GHOST.png", bio:"Fictional GhostPlay portfolio profile.", socials:[{label:"Portfolio",url:"https://example.com"}], payoutBankName:"Demo Bank", payoutBankCode:"000", payoutAccountNumber:"0000000000", payoutAccountName:"Portfolio Demo", payoutUpdatedAt:"2026-12-01T10:00:00.000Z", status:"ACTIVE", riskLevel:"LOW", disputeCount:0, achievementsCount:8, createdAt:"2026-09-01T10:00:00.000Z", updatedAt:"2026-12-01T10:00:00.000Z" };
export async function fetchMyProfile(_accessToken: string): Promise<ProfileMe> { return demoProfile; }
export async function completeMyProfile(_accessToken: string, username: string): Promise<ProfileMe> { return { ...demoProfile, username }; }
export async function updateMyProfileSettings(_accessToken: string, payload: { bio?: string; avatarUrl?: string; socials?: Array<{ label: string; url: string }> }): Promise<ProfileMe> { if (payload.bio || payload.avatarUrl || payload.socials) demoNotice("Profile changes"); return demoProfile; }
export async function updateMyPayoutSettings(_accessToken: string, _payload: unknown): Promise<ProfileMe> { demoNotice("Payout settings"); }
export async function fetchNigerianBanks(_accessToken?: string): Promise<NigerianBank[]> { return [{ id:1,name:"Demo Bank",code:"000" }]; }
export async function resolveNigerianAccount(_accessToken: string | undefined, _payload: { bankCode: string; accountNumber: string }) { return { accountNumber:"0000000000", accountName:"Portfolio Demo", bankId:"1" }; }
export async function fetchPayoutReadiness(_accessToken: string): Promise<PayoutReadiness> { return { isReady:true, missingFields:[], message:"Sample payout profile ready.", updatedAt:"2026-12-01T10:00:00.000Z" }; }
export async function deleteMyAccount(_accessToken: string, _reason: string): Promise<{success:boolean}> { demoNotice("Account deletion"); }
