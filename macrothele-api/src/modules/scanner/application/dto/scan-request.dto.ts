import { IsIP, IsNotEmpty, IsBoolean, Equals } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ScanRequestDto {
  @ApiProperty({
    example: '172.20.0.20',
    description: 'Dirección IPv4 del objetivo a escanear',
  })
  @IsNotEmpty()
  @IsIP(4, { message: 'El target debe ser una dirección IPv4 válida' })
  target: string;

  @ApiProperty({
    example: true,
    description:
      'Confirmación explícita de autorización ética y legal para auditar el objetivo',
  })
  @IsNotEmpty({ message: 'El consentimiento informado es obligatorio' })
  @IsBoolean({ message: 'El consentimiento debe ser un valor booleano' })
  @Equals(true, {
    message:
      'Debe aceptar el consentimiento informado antes de iniciar el escaneo',
  })
  consent: boolean;
}
