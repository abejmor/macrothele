import { Test, TestingModule } from '@nestjs/testing';
import { UserService } from './user.service';
import { UserRepository } from './user.repository';
import { User } from './user.entity';
import {
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('hashed-password-123'),
  compare: jest.fn(),
}));

describe('UserService', () => {
  let service: UserService;
  let userRepository: jest.Mocked<Partial<UserRepository>>;

  const mockUser: User = {
    id: 'user-uuid-1',
    name: 'Antonio',
    email: 'antonio@macrothele.local',
    password: 'hashed-password-123',
    isActive: true,
    theme: 'macrotheleDark',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    userRepository = {
      create: jest
        .fn()
        .mockImplementation((data) =>
          Promise.resolve({ id: 'user-uuid-1', ...data } as User),
        ),
      findById: jest.fn().mockResolvedValue(mockUser),
      findByIdWithPassword: jest.fn().mockResolvedValue(mockUser),
      findByEmail: jest.fn().mockResolvedValue(null),
      findByEmailWithPassword: jest.fn().mockResolvedValue(mockUser),
      update: jest
        .fn()
        .mockImplementation((id, data) =>
          Promise.resolve({ ...mockUser, ...data } as User),
        ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: UserRepository, useValue: userRepository },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createUser', () => {
    it('should hash password and create new user when email is available', async () => {
      const user = await service.createUser(
        'Antonio',
        'new@macrothele.local',
        'plainPassword123',
      );

      expect(userRepository.findByEmail).toHaveBeenCalledWith(
        'new@macrothele.local',
      );
      expect(bcrypt.hash).toHaveBeenCalledWith('plainPassword123', 10);
      expect(userRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Antonio',
          email: 'new@macrothele.local',
          password: 'hashed-password-123',
        }),
      );
      expect(user.id).toBe('user-uuid-1');
    });

    it('should throw ConflictException if user with email already exists', async () => {
      (userRepository.findByEmail as jest.Mock).mockResolvedValue(mockUser);

      await expect(
        service.createUser('Antonio', mockUser.email, 'plainPassword123'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findById and findByEmail', () => {
    it('should find user by id', async () => {
      const user = await service.findById('user-uuid-1');
      expect(userRepository.findById).toHaveBeenCalledWith('user-uuid-1');
      expect(user).toBe(mockUser);
    });

    it('should find user by email', async () => {
      (userRepository.findByEmail as jest.Mock).mockResolvedValue(mockUser);
      const user = await service.findByEmail(mockUser.email);
      expect(userRepository.findByEmail).toHaveBeenCalledWith(mockUser.email);
      expect(user).toBe(mockUser);
    });
  });

  describe('updateProfile', () => {
    it('should update name and theme for existing user', async () => {
      const updated = await service.updateProfile(
        'user-uuid-1',
        'New Name',
        undefined,
        'light',
      );

      expect(userRepository.update).toHaveBeenCalledWith('user-uuid-1', {
        name: 'New Name',
        theme: 'light',
      });
      expect(updated.name).toBe('New Name');
      expect(updated.theme).toBe('light');
    });

    it('should throw NotFoundException when user does not exist', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue(null);

      await expect(service.updateProfile('missing-id', 'Name')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException if new email is already taken by another user', async () => {
      (userRepository.findByEmail as jest.Mock).mockResolvedValue({
        id: 'other-user-uuid',
        email: 'taken@macrothele.local',
      } as User);

      await expect(
        service.updateProfile(
          'user-uuid-1',
          undefined,
          'taken@macrothele.local',
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException if update returns null', async () => {
      (userRepository.update as jest.Mock).mockResolvedValueOnce(null);

      await expect(
        service.updateProfile('user-uuid-1', 'Updated Name'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('changePassword', () => {
    it('should change password when current password matches', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await service.changePassword(
        'user-uuid-1',
        'correctPassword',
        'newPassword123',
      );

      expect(userRepository.update).toHaveBeenCalledWith('user-uuid-1', {
        password: 'hashed-password-123',
      });
    });

    it('should throw BadRequestException when current password does not match', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.changePassword(
          'user-uuid-1',
          'wrongPassword',
          'newPassword123',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when user does not exist', async () => {
      (userRepository.findByIdWithPassword as jest.Mock).mockResolvedValue(
        null,
      );

      await expect(
        service.changePassword('missing-id', 'pwd', 'newpwd'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('validatePassword', () => {
    it('should return true when password matches', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const isValid = await service.validatePassword(
        mockUser,
        'correctPassword',
      );
      expect(isValid).toBe(true);
    });

    it('should return false when password does not match', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      const isValid = await service.validatePassword(mockUser, 'wrongPassword');
      expect(isValid).toBe(false);
    });
  });
});
