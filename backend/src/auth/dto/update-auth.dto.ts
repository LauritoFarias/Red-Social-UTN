import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { UpdateUsuarioDto } from '../../usuarios/dto/update-usuario.dto';

export class UpdatePerfilDto extends UpdateUsuarioDto {
  @IsOptional()
  @IsString()
  @MaxLength(72, { message: 'La contraseña no puede superar los 72 caracteres.' })
  @Matches(/^(?=.*[A-Z])(?=.*\d).{8,}$/, {
    message:
      'La contraseña debe tener al menos 8 caracteres, una mayúscula y un número.',
  })
  password?: string;
}