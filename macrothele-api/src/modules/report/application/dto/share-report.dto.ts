import { IsBoolean, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ShareReportDto {
  @ApiProperty({
    example: true,
    description:
      'Habilita (true) o revoca (false) el enlace público de lectura del informe',
  })
  @IsNotEmpty({ message: 'isPublic es obligatorio' })
  @IsBoolean({ message: 'isPublic debe ser un valor booleano' })
  isPublic: boolean;
}
