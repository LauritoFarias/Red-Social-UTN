import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Req,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { PostsService } from './posts.service';
import { AuthGuard } from '../guards/auth/auth.guard';
import { CreatePostDto } from './dto/create-post.dto';
import { FileService } from '../file/file.service';

@Controller('posts')
@UseGuards(AuthGuard)
export class PostsController {
  constructor(
    private readonly postsService: PostsService,
    private readonly fileService: FileService,
  ) {}

  private getUserId(req: any): string {
    const u = req.user || req.usuario;
    const id = u?.sub || u?._id || u?.id;
    if (!id) {
      throw new UnauthorizedException('No se pudo identificar al usuario autenticado en el token');
    }
    return String(id);
  }

  private isAdmin(req: any): boolean {
    const u = req.user || req.usuario;
    return u?.perfil === 'administrador';
  }

  @Post()
  @UseInterceptors(
    FileInterceptor('imagen', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!file.mimetype.match(/^image\/(png|jpeg|webp|gif)$/)) {
          return cb(
            new BadRequestException('Formato de imagen no válido (solo PNG, JPG, WEBP o GIF).'),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  async create(
    @Body() createPostDto: CreatePostDto,
    @Req() req: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const userId = this.getUserId(req);

    let imagenUrl: string | undefined;
    if (file) {
      imagenUrl = await this.fileService.cloudinaryUploader(file);
    }

    return this.postsService.create(createPostDto, userId, imagenUrl);
  }

  @Get()
  findAll(
    @Query('sortBy') sortBy: string = 'fecha',
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('userId') userId?: string,
  ) {
    const safeSort: 'fecha' | 'likes' = sortBy === 'likes' ? 'likes' : 'fecha';
    const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10));

    return this.postsService.findAll(safeSort, safePage, safeLimit, userId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.postsService.findOne(id);
  }

  @Post(':id/like')
  toggleLike(@Param('id') id: string, @Req() req: any) {
    return this.postsService.toggleLike(id, this.getUserId(req));
  }

  @Delete(':id/like')
  removeLike(@Param('id') id: string, @Req() req: any) {
    return this.postsService.removeLike(id, this.getUserId(req));
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: any) {
    return this.postsService.remove(id, this.getUserId(req), this.isAdmin(req));
  }

  @Get(':id/comments')
  getComments(
    @Param('id') postId: string,
    @Query('page') page = '1',
    @Query('limit') limit = '10',
  ) {
    const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10));
    return this.postsService.getComments(postId, safePage, safeLimit);
  }

  @Post(':id/comments')
  addComment(
    @Param('id') postId: string,
    @Body('texto') texto: string,
    @Req() req: any,
  ) {
    if (!texto || !texto.trim()) {
      throw new BadRequestException('El comentario no puede estar vacío');
    }
    if (texto.trim().length > 500) {
      throw new BadRequestException('El comentario no puede superar los 500 caracteres');
    }
    return this.postsService.addComment(postId, this.getUserId(req), texto);
  }

  @Put('comments/:commentId')
  updateComment(
    @Param('commentId') commentId: string,
    @Body('texto') texto: string,
    @Req() req: any,
  ) {
    if (!texto || !texto.trim()) {
      throw new BadRequestException('El comentario no puede estar vacío');
    }
    if (texto.trim().length > 500) {
      throw new BadRequestException('El comentario no puede superar los 500 caracteres');
    }
    return this.postsService.updateComment(commentId, this.getUserId(req), texto);
  }
}