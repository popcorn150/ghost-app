import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';

@Injectable()
export class AuthService {
    constructor(
        private prisma: PrismaService,
        private jwt: JwtService,
    ) {}

    async register(email: string, username: string, password: string) {
        const hash = await argon2.hash(password);

        const user = await this.prisma.user.create({
            data: {
                email,
                username,
                passwordHash: hash,
            },
        });

        return this.signToken(user.id, user.email);
    }

    async login(email: string, password: string) {
        const user = await this.prisma.user.findUnique({
            where: {email},
            select: {
                id: true,
                email: true,
                username: true,
                passwordHash: true,
            },
        });

        if (!user || !(await argon2.verify(user.passwordHash, password))) {
            throw new UnauthorizedException('Invalid credentials');
        }

        return this.signToken(user.id, user.email);
    }

    private async signToken(userId: string, email: string) {
        const payload = {sub: userId, email};

        return {
            access_token: await this.jwt.signAsync(payload),
        };
    }
}
