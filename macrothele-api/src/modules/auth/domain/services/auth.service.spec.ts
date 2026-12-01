import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UserService } from '../../../user/domain/user.service';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import { User } from '../../../user/domain/user.entity';

describe('AuthService', () => {
  let service: AuthService;
  let userService: jest.Mocked<Partial<UserService>>;
  let jwtService: jest.Mocked<Partial<JwtService>>;

  const mockUser: User = {
    id: 'user-uuid-1',
    name: 'Test User',
    email: 'test@example.com',
    password: 'hashedpassword',
    isActive: true,
    theme: 'macrotheleDark',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    userService = {
      createUser: jest.fn().mockResolvedValue(mockUser),
      findByEmail: jest.fn().mockResolvedValue(mockUser),
      findByEmailWithPassword: jest.fn().mockResolvedValue(mockUser),
      validatePassword: jest.fn().mockResolvedValue(true),
      findById: jest.fn().mockResolvedValue(mockUser),
      updateProfile: jest.fn().mockResolvedValue(mockUser),
      changePassword: jest.fn().mockResolvedValue(undefined),
    };

    jwtService = {
      sign: jest.fn().mockReturnValue('mock-jwt-token'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: userService },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('register', () => {
    it('should create a new user, sign a jwt, and return auth response', async () => {
      const registerDto = {
        name: 'Test User',
        email: 'test@example.com',
        password: 'password123',
      };

      const result = await service.register(registerDto);

      expect(userService.createUser).toHaveBeenCalledWith(
        registerDto.name,
        registerDto.email,
        registerDto.password,
      );
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: mockUser.id,
        email: mockUser.email,
      });
      expect(result).toEqual({
        user: expect.objectContaining({
          id: mockUser.id,
          name: mockUser.name,
          email: mockUser.email,
        }),
        accessToken: 'mock-jwt-token',
        expiresIn: 86400,
      });
    });
  });

  describe('login', () => {
    it('should authenticate user and return auth response with token', async () => {
      const loginDto = { email: 'test@example.com', password: 'password123' };

      const result = await service.login(loginDto);

      expect(userService.findByEmailWithPassword).toHaveBeenCalledWith(
        loginDto.email,
      );
      expect(userService.validatePassword).toHaveBeenCalledWith(
        mockUser,
        loginDto.password,
      );
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: mockUser.id,
        email: mockUser.email,
      });
      expect(result.accessToken).toBe('mock-jwt-token');
      expect(result.user.email).toBe(mockUser.email);
    });

    it('should throw UnauthorizedException if user is not found', async () => {
      (userService.findByEmailWithPassword as jest.Mock).mockResolvedValue(
        null,
      );

      await expect(
        service.login({ email: 'missing@example.com', password: 'password' }),
      ).rejects.toThrow(new UnauthorizedException('Invalid credentials'));
    });

    it('should throw UnauthorizedException if password does not match', async () => {
      (userService.validatePassword as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({ email: 'test@example.com', password: 'wrongpassword' }),
      ).rejects.toThrow(new UnauthorizedException('Invalid credentials'));
    });
  });

  describe('getProfile', () => {
    it('should return user profile dto when user exists', async () => {
      const result = await service.getProfile(mockUser.id);

      expect(userService.findById).toHaveBeenCalledWith(mockUser.id);
      expect(result.id).toBe(mockUser.id);
      expect(result.email).toBe(mockUser.email);
    });

    it('should throw UnauthorizedException if user not found', async () => {
      (userService.findById as jest.Mock).mockResolvedValue(null);

      await expect(service.getProfile('invalid-id')).rejects.toThrow(
        new UnauthorizedException('User not found'),
      );
    });
  });

  describe('updateProfile', () => {
    it('should update and return user profile', async () => {
      const updateDto = { name: 'Updated Name', theme: 'light' };
      const updatedUser = { ...mockUser, ...updateDto };
      (userService.updateProfile as jest.Mock).mockResolvedValue(updatedUser);

      const result = await service.updateProfile(mockUser.id, updateDto);

      expect(userService.updateProfile).toHaveBeenCalledWith(
        mockUser.id,
        updateDto.name,
        undefined,
        updateDto.theme,
      );
      expect(result.name).toBe('Updated Name');
    });
  });

  describe('changePassword', () => {
    it('should delegate password change to userService', async () => {
      const changePasswordDto = {
        currentPassword: 'oldPassword123',
        newPassword: 'newPassword123',
      };

      await service.changePassword(mockUser.id, changePasswordDto);

      expect(userService.changePassword).toHaveBeenCalledWith(
        mockUser.id,
        changePasswordDto.currentPassword,
        changePasswordDto.newPassword,
      );
    });
  });

  describe('validateUser', () => {
    it('should return user when payload sub matches valid user', async () => {
      const result = await service.validateUser({
        sub: mockUser.id,
        email: mockUser.email,
      });

      expect(userService.findById).toHaveBeenCalledWith(mockUser.id);
      expect(result).toBe(mockUser);
    });

    it('should throw UnauthorizedException if user does not exist', async () => {
      (userService.findById as jest.Mock).mockResolvedValue(null);

      await expect(
        service.validateUser({ sub: 'missing', email: 'missing@example.com' }),
      ).rejects.toThrow(new UnauthorizedException('User not found'));
    });
  });
});
