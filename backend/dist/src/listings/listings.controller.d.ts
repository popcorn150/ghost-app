import { ListingsService } from './listings.service';
export declare class ListingsController {
    private readonly listingsService;
    constructor(listingsService: ListingsService);
    getAllListings(): Promise<{
        id: string;
        createdAt: Date;
        title: string;
        description: string;
        price: number;
        genre: string;
        screenshots: string[];
        owner: {
            username: string | null;
        };
    }[]>;
    getListing(id: string): Promise<{
        id: string;
        createdAt: Date;
        title: string;
        description: string;
        price: number;
        genre: string;
        screenshots: string[];
        owner: {
            username: string | null;
        };
    }>;
}
