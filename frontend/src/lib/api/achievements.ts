import { demoNotice } from "@/lib/demo-fixtures";
export type AchievementProgress={id:string;progress:number;target:number;unlockedAt:string|null;claimedAt:string|null};
export type AchievementsResponse={unlockedCount:number;items:AchievementProgress[]};
const items:AchievementProgress[]=[{id:"ready-to-go",progress:1,target:1,unlockedAt:"2026-10-01T10:00:00.000Z",claimedAt:"2026-10-01T10:00:00.000Z"},{id:"first-trade",progress:4,target:1,unlockedAt:"2026-11-01T10:00:00.000Z",claimedAt:null},{id:"safe-trader",progress:3,target:3,unlockedAt:"2026-11-10T10:00:00.000Z",claimedAt:null},{id:"hawkeye",progress:1,target:1,unlockedAt:"2026-12-01T10:00:00.000Z",claimedAt:null}];
export async function fetchMyAchievements(_accessToken:string):Promise<AchievementsResponse>{return{unlockedCount:4,items};}
export async function fetchPublicAchievements(_username:string,_accessToken:string):Promise<AchievementsResponse>{return{unlockedCount:4,items};}
export async function claimAchievement(_accessToken:string,_id:string){demoNotice("Achievement claims");}
