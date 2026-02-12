import type { Request } from 'express';
import { OrdersService } from "./orders.service";
import { CreateOrderDto } from "./dto/create-order.dto";
export declare class OrdersController {
    private readonly ordersService;
    constructor(ordersService: OrdersService);
    create(req: any, dto: CreateOrderDto): Promise<{
        success: boolean;
        status: string;
        orderId: string;
        payment: {
            provider: string;
            reference: string;
            authorizationUrl: string;
            accessCode: string;
        };
    }>;
    webhook(req: Request & {
        rawBody?: Buffer;
    }, signature?: string): Promise<{
        received: boolean;
        processed: boolean;
        alreadyProcessed: boolean;
        orderId: string;
        ignored?: undefined;
        reason?: undefined;
    } | {
        received: boolean;
        ignored: boolean;
        reason: string;
        orderId: string;
        processed?: undefined;
        alreadyProcessed?: undefined;
    } | {
        received: boolean;
        processed: boolean;
        orderId: string;
        ignored?: undefined;
        reason?: undefined;
        alreadyProcessed?: undefined;
    } | {
        received: boolean;
        ignored: boolean;
        reason: string;
    }>;
}
