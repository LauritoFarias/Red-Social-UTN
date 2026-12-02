import {
  IsDateString,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

import { IsValidBirthDate } from '../../common/validators/birth-date.validator';

const trimValue = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class UpdateUsuarioDto {
  @IsOptional()
  @Transform(trimValue)
  @IsString()
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres.' })
  @MaxLength(50, { message: 'El nombre no puede superar los 50 caracteres.' })
  nombre?: string;

  @IsOptional()
  @Transform(trimValue)
  @IsString()
  @MinLength(2, { message: 'El apellido debe tener al menos 2 caracteres.' })
  @MaxLength(50, { message: 'El apellido no puede superar los 50 caracteres.' })
  apellido?: string;

  @IsOptional()
  @Transform(trimValue)
  @IsString()
  @Matches(/^[a-zA-Z0-9._]{3,20}$/, {
    message:
      'El usuario debe tener entre 3 y 20 caracteres (letras, números, puntos o guiones bajos).',
  })
  username?: string;

  @IsOptional()
  @IsValidBirthDate()
  fechaNacimiento?: string;

  @IsOptional()
  @Transform(trimValue)
  @IsString()
  @MaxLength(350, { message: 'La descripción no puede superar los 350 caracteres.' })
  descripcion?: string;
}