import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../user/domain/user.entity';

export enum ScanStatus {
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  PARTIAL = 'PARTIAL',
  FAILED = 'FAILED',
}

@Entity('scan_reports')
export class ScanReport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ length: 45 })
  target: string;

  @Column({
    type: 'varchar',
    length: 20,
    default: ScanStatus.RUNNING,
  })
  status: ScanStatus;

  @Column({ length: 10, default: 'UNKNOWN' })
  score: string;

  @Column({ type: 'text', nullable: true, default: null })
  encryptedData: string | null;

  @ManyToOne(() => User, (user) => user.id, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Index()
  @Column()
  userId: string;

  @Column({ default: false })
  isPublic: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
