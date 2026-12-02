import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Usuario, UsuarioDocument } from './entities/usuario.entity';
import { Post } from '../posts/entities/post.entity';
import {
  PerfilVisita,
  PerfilVisitaDocument,
} from '../statistics/entities/profile-view.entity';

@Injectable()
export class UsuariosService {
  constructor(
    @InjectModel(Usuario.name) private readonly usuarioModel: Model<UsuarioDocument>,
    @InjectModel(Post.name) private readonly postModel: Model<Post>,
    @InjectModel(PerfilVisita.name)
    private readonly perfilVisitaModel: Model<PerfilVisitaDocument>,
  ) {}

  async findAll() {
    return this.usuarioModel.find().select('-password').sort({ createdAt: -1 }).exec();
  }

  async findOne(id: string) {
    this.validarObjectId(id);

    const usuario = await this.usuarioModel
      .findById(id)
      .select('-password -correo -perfil')
      .exec();

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    return usuario;
  }

  async registrarVisitaPerfil(perfilId: string, visitanteId: string) {
    if (
      !Types.ObjectId.isValid(perfilId) ||
      !Types.ObjectId.isValid(visitanteId) ||
      perfilId === visitanteId
    ) {
      return;
    }

    await this.perfilVisitaModel.create({
      perfilId: new Types.ObjectId(perfilId),
      visitanteId: new Types.ObjectId(visitanteId),
    });
  }

  async findMyProfile(id: string) {
    this.validarObjectId(id);

    const [usuario, publicaciones] = await Promise.all([
      this.usuarioModel
        .findById(id)
        .select('nombre apellido correo username fechaNacimiento descripcion imagenUrl perfil activo')
        .lean()
        .exec(),
      this.postModel
        .find({ autor: new Types.ObjectId(id), activo: true })
        .sort({ createdAt: -1 })
        .limit(3)
        .populate('autor', 'username nombre apellido imagenUrl')
        .lean()
        .exec(),
    ]);

    if (!usuario) {
      throw new NotFoundException('No se encontró el perfil del usuario');
    }

    return { usuario, publicaciones };
  }

  async updateProfile(id: string, dto: UpdateUsuarioDto) {
    this.validarObjectId(id);

    // Lista blanca explícita: impide modificar perfil, activo, password o loginCount
    const datosPermitidos: Record<string, unknown> = {};
    if (dto.nombre !== undefined) datosPermitidos['nombre'] = dto.nombre.trim();
    if (dto.apellido !== undefined) datosPermitidos['apellido'] = dto.apellido.trim();
    if (dto.username !== undefined) datosPermitidos['username'] = dto.username.trim();
    if (dto.descripcion !== undefined) datosPermitidos['descripcion'] = dto.descripcion.trim();
    if (dto.fechaNacimiento !== undefined) datosPermitidos['fechaNacimiento'] = dto.fechaNacimiento;

    try {
      const usuario = await this.usuarioModel
        .findByIdAndUpdate(id, { $set: datosPermitidos }, { new: true, runValidators: true })
        .select('_id')
        .exec();

      if (!usuario) {
        throw new NotFoundException('No se encontró el perfil del usuario');
      }

      return this.findMyProfile(id);
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException('El nombre de usuario o correo ya está en uso.');
      }
      throw error;
    }
  }

  async cambiarEstadoActivo(id: string, activo: boolean) {
    this.validarObjectId(id);

    const usuario = await this.usuarioModel
      .findByIdAndUpdate(id, { activo }, { new: true })
      .select('-password')
      .exec();

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }
    return usuario;
  }

  private validarObjectId(id: string): void {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('El identificador de usuario no es válido.');
    }
  }
}