import { Module } from '@nestjs/common';
import { AuthController } from './infrastructure/auth.controller';
import { AuthService } from './domain/services/auth.service';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { JwtStrategy } from './strategies/jwt.strategy';
import { UserModule } from '../user/user.module';
import { SecretsService } from '../config/secrets.service';

@Module({
  imports: [
    UserModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      useFactory: (secretsService: SecretsService) => {
        const securityConfig = secretsService.getConfigSecrets('security');
        return {
          secret: securityConfig.jwtSecret,
          signOptions: {
            algorithm: 'HS256',
            expiresIn: securityConfig.jwtExpiresIn as unknown as number,
          },
          verifyOptions: {
            algorithms: ['HS256'],
          },
        };
      },
      inject: [SecretsService],
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}
