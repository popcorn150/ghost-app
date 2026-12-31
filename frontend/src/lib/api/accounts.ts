import { demoListings, demoNotice } from "@/lib/demo-fixtures";
export type CreateAccountPayload={title:string;description:string;price:number;genre:string;screenshots:string[];credentials:Array<{label:string;value:string}>};
export type CreatedAccount={id:string;title:string;description:string;price:number;genre:string;status:"AVAILABLE"|"IN_ESCROW"|"SOLD"|"SUSPENDED";credentials:Array<{label:string;value:string}>;screenshots:string[];createdAt:string;updatedAt:string};
export type SellerAccount=CreatedAccount;
export async function createAccount(_accessToken:string,_payload:CreateAccountPayload):Promise<CreatedAccount>{demoNotice("Listing creation");}
export async function fetchMyAccounts(_accessToken:string):Promise<SellerAccount[]>{return demoListings.map(l=>({id:l.id,title:l.title,description:l.description,price:l.price,genre:l.genre,status:"AVAILABLE",credentials:l.credentials,screenshots:l.screenshots,createdAt:l.createdAt,updatedAt:l.createdAt}));}
export async function updateAccount(_accessToken:string,_accountId:string,_payload:Partial<Pick<SellerAccount,"title"|"description"|"price">>):Promise<SellerAccount>{demoNotice("Listing changes");}
export async function deleteAccount(_accessToken:string,_accountId:string):Promise<void>{demoNotice("Listing deletion");}
