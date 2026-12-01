import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthService } from '../domain/services/auth.service';
import { User } from '../../user/domain/user.entity';
import { SecretsService } from '../../config/secrets.service';
import type { JwtPayload } from '../domain/authenticated-request.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    secretsService: SecretsService,
    private readonly authService: AuthService,
  ) {
    const securityConfig = secretsService.getConfigSecrets('security');
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: securityConfig.jwtSecret,
      algorithms: ['HS256'],
    });
  }

  async validate(payload: JwtPayload): Promise<User> {
    return this.authService.validateUser(payload);
  }
}
