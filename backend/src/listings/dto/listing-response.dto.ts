export class ListingResponseDto {
    id!: string
    title!: string
    game!: string
    description!: string
    price!: number
    status!: string

    seller: {
        username: string
    } = {
        username: "",
    }

    credentials: {
        label: string
        value: string // ALWAYS BLURRED
    }[] = []

    createdAt!: Date
}
