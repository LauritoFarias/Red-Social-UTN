import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Post } from './entities/post.entity';
import { Comment } from '../comments/entities/comment.entity';
import { CreatePostDto } from './dto/create-post.dto';
import {
  LikeEvent,
  LikeEventDocument,
} from '../statistics/entities/like-event.entity';

@Injectable()
export class PostsService {
  constructor(
    @InjectModel(Post.name) private postModel: Model<Post>,
    @InjectModel(Comment.name) private commentModel: Model<Comment>,
    @InjectModel(LikeEvent.name) private likeEventModel: Model<LikeEventDocument>,
  ) {}

  private validarObjectId(id: string, etiqueta = 'publicación'): Types.ObjectId {
    const cleanId = id?.trim();
    if (!cleanId || !Types.ObjectId.isValid(cleanId)) {
      throw new BadRequestException(`El identificador de ${etiqueta} no es válido.`);
    }
    return new Types.ObjectId(cleanId);
  }

  async create(dto: CreatePostDto, userId: string, imagenUrl?: string) {
    const userObjectId = this.validarObjectId(userId, 'usuario');
    const nuevoPost = new this.postModel({
      ...dto,
      imagenUrl,
      autor: userObjectId,
    });
    const guardado = await nuevoPost.save();
    return guardado.populate('autor', 'username nombre apellido imagenUrl fotoPerfil');
  }

  async findAll(
    sortBy: 'fecha' | 'likes' = 'fecha',
    page = 1,
    limit = 10,
    userId?: string,
  ) {
    const skip = (page - 1) * limit;

    const sortQuery: Record<string, 1 | -1> =
      sortBy === 'likes'
        ? { likesCount: -1, createdAt: -1 }
        : { createdAt: -1 };

    const filter: Record<string, any> = { activo: true };

    if (userId !== undefined && userId.trim() !== '') {
      const userObjectId = this.validarObjectId(userId, 'usuario');
      filter.$or = [{ autor: userObjectId }, { autor: userId.trim() }];
    }

    const [data, total] = await Promise.all([
      this.postModel
        .find(filter)
        .sort(sortQuery)
        .skip(skip)
        .limit(limit)
        .populate('autor', 'username nombre apellido imagenUrl fotoPerfil')
        .lean()
        .exec(),
      this.postModel.countDocuments(filter).exec(),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async toggleLike(postId: string, userId: string) {
    const postObjectId = this.validarObjectId(postId);
    const userObjectId = this.validarObjectId(userId, 'usuario');

    const post = await this.postModel.findOne({ _id: postObjectId, activo: true });
    if (!post) throw new NotFoundException('Publicación no encontrada');

    const hasLiked = post.likes.some((id) => id.equals(userObjectId));

    if (hasLiked) {
      return this.removeLike(postId, userId);
    }

    const updated = await this.postModel
      .findOneAndUpdate(
        { _id: postObjectId, activo: true, likes: { $ne: userObjectId } },
        { $addToSet: { likes: userObjectId }, $inc: { likesCount: 1 } },
        { new: true },
      )
      .populate('autor', 'username nombre apellido imagenUrl fotoPerfil')
      .lean();

    if (updated) {
      await this.likeEventModel.create({
        postId: postObjectId,
        usuarioId: userObjectId,
      });
      return updated;
    }

    return this.findOne(postId);
  }

  async removeLike(postId: string, userId: string) {
    const postObjectId = this.validarObjectId(postId);
    const userObjectId = this.validarObjectId(userId, 'usuario');

    const existe = await this.postModel.exists({ _id: postObjectId, activo: true });
    if (!existe) throw new NotFoundException('Publicación no encontrada');

    const updated = await this.postModel
      .findOneAndUpdate(
        { _id: postObjectId, activo: true, likes: userObjectId },
        { $pull: { likes: userObjectId }, $inc: { likesCount: -1 } },
        { new: true },
      )
      .populate('autor', 'username nombre apellido imagenUrl fotoPerfil')
      .lean();

    if (updated) {
      await this.likeEventModel.deleteOne({
        postId: postObjectId,
        usuarioId: userObjectId,
      });
      return updated;
    }

    // Si no tenía me gusta, devuelve el post intacto sin dejar likesCount en negativo
    return this.findOne(postId);
  }

  async remove(postId: string, userId: string, isAdmin = false) {
    const postObjectId = this.validarObjectId(postId);
    const post = await this.postModel.findOne({ _id: postObjectId, activo: true });
    if (!post) throw new NotFoundException('Publicación no encontrada');

    if (post.autor.toString() !== userId && !isAdmin) {
      throw new ForbiddenException('No tienes permiso para eliminar esta publicación');
    }

    post.activo = false;
    await post.save();
    return { deleted: true, postId: post._id.toString() };
  }

  async getComments(postId: string, page = 1, limit = 10) {
    const postObjectId = this.validarObjectId(postId);
    const skip = (page - 1) * limit;
    const filter = { postId: postObjectId, activo: true };

    const [data, total] = await Promise.all([
      this.commentModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('autor', 'username nombre apellido imagenUrl fotoPerfil')
        .lean()
        .exec(),
      this.commentModel.countDocuments(filter).exec(),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
        hasMore: page * limit < total,
      },
    };
  }

  async addComment(postId: string, userId: string, texto: string) {
    const postObjectId = this.validarObjectId(postId);
    const userObjectId = this.validarObjectId(userId, 'usuario');

    const post = await this.postModel.findOne({ _id: postObjectId, activo: true });
    if (!post) throw new NotFoundException('Publicación no encontrada');

    const comment = await this.commentModel.create({
      postId: postObjectId,
      autor: userObjectId,
      texto: texto.trim(),
    });

    await this.postModel.findByIdAndUpdate(postObjectId, { $inc: { commentsCount: 1 } });

    return comment.populate('autor', 'username nombre apellido imagenUrl fotoPerfil');
  }

  async updateComment(commentId: string, userId: string, texto: string) {
    const commentObjectId = this.validarObjectId(commentId, 'comentario');
    const comment = await this.commentModel.findOne({ _id: commentObjectId, activo: true });
    if (!comment) throw new NotFoundException('Comentario no encontrado');

    if (comment.autor.toString() !== userId) {
      throw new ForbiddenException('Solo el autor puede editar este comentario');
    }

    comment.texto = texto.trim();
    comment.editado = true;
    await comment.save();

    return comment.populate('autor', 'username nombre apellido imagenUrl fotoPerfil');
  }

  async findOne(postId: string) {
    const objectId = this.validarObjectId(postId);

    const post = await this.postModel
      .findOne({
        $or: [{ _id: objectId }, { _id: postId.trim() as any }],
        activo: { $ne: false },
      })
      .populate('autor', 'username nombre apellido imagenUrl fotoPerfil')
      .lean()
      .exec();

    if (!post) {
      throw new NotFoundException(`No se encontró en la base el post con ID ${postId.trim()}`);
    }

    return post;
  }
}