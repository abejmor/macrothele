import { Request } from 'express';
import { User } from '../../user/domain/user.entity';

export interface JwtPayload {
  sub: string;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user: User;
}
