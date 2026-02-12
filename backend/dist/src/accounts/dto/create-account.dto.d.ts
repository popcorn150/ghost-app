export declare class CreateAccountDto {
    title: string;
    description: string;
    price: number;
    genre: string;
    screenshots: string[];
    credentials: {
        label: string;
        value: string;
    }[];
}
