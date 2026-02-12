declare class CredentialInput {
    label: string;
    value: string;
}
export declare class CreateListingDto {
    title: string;
    game: string;
    description: string;
    price: number;
    credentials: CredentialInput[];
}
export {};
