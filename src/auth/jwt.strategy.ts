import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { getAccessSecret } from './auth.tokens';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getAccessSecret(config),
    });
  }

  async validate(payload: any) {
    // A refresh token must never work as an access token
    if (payload.type === 'refresh') throw new UnauthorizedException('Authentication required');
    return { sub: payload.sub, email: payload.email, role: payload.role };
  }
}
