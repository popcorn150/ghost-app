export declare class ListingResponseDto {
    id: string;
    title: string;
    game: string;
    description: string;
    price: number;
    status: string;
    seller: {
        username: string;
    };
    credentials: {
        label: string;
        value: string;
    }[];
    createdAt: Date;
}
