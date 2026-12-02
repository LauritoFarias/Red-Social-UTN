import {
  IsString,
  IsEmail,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Matches,
  IsDateString,
  IsOptional,
  IsIn,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { IsValidBirthDate } from '../../common/validators/birth-date.validator';

const trimValue = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateUsuarioDto {
  @Transform(trimValue)
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio.' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres.' })
  @MaxLength(50, { message: 'El nombre no puede superar los 50 caracteres.' })
  nombre: string;

  @Transform(trimValue)
  @IsString()
  @IsNotEmpty({ message: 'El apellido es obligatorio.' })
  @MinLength(2, { message: 'El apellido debe tener al menos 2 caracteres.' })
  @MaxLength(50, { message: 'El apellido no puede superar los 50 caracteres.' })
  apellido: string;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'El formato del correo no es válido.' })
  @IsNotEmpty({ message: 'El correo es obligatorio.' })
  correo: string;

  @Transform(trimValue)
  @IsString()
  @IsNotEmpty({ message: 'El nombre de usuario es obligatorio.' })
  @Matches(/^[a-zA-Z0-9._]{3,20}$/, {
    message:
      'El usuario debe tener entre 3 y 20 caracteres (letras, números, puntos o guiones bajos).',
  })
  username: string;

  @IsString()
  @IsNotEmpty({ message: 'La contraseña es obligatoria.' })
  @MaxLength(72, { message: 'La contraseña no puede superar los 72 caracteres.' })
  @Matches(/^(?=.*[A-Z])(?=.*\d).{8,}$/, {
    message:
      'La contraseña debe tener al menos 8 caracteres, una mayúscula y un número.',
  })
  password: string;

  @IsNotEmpty({ message: 'La fecha de nacimiento es obligatoria.' })
  @IsValidBirthDate()
  fechaNacimiento: string;

  @IsOptional()
  @Transform(trimValue)
  @IsString()
  @MaxLength(350, { message: 'La descripción no puede superar los 350 caracteres.' })
  descripcion?: string;

  @IsOptional()
  @IsIn(['usuario', 'administrador'], {
    message: 'El perfil debe ser usuario o administrador.',
  })
  perfil?: string;
}