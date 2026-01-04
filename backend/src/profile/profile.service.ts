import { Injectable } from "@nestjs/common";
import { PrismaService } from "src/prisma/prisma.service";
import { Profile } from "@prisma/client";

@Injectable()
export class ProfileService {
    constructor(private readonly prisma: PrismaService) {}

    async findOrCreateFromSupabase(user: {
        id: string
        email: string
    }): Promise<Profile> {
        const existingProfile = await this.prisma.profile.findUnique({
            where: {supabaseId: user.id},
        })

        if (existingProfile) {
            return existingProfile
        }

        return this.prisma.profile.create({
            data: {
                supabaseId: user.id,
                email: user.email,
            },
        })
    }
}