import {
  Controller,
  FileTypeValidator,
  Get,
  MaxFileSizeValidator,
  Param,
  ParseFilePipe,
  ParseIntPipe,
  Post,
  UnsupportedMediaTypeException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import multer from 'multer';
import { UsersService } from './user.service.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.js';
import {
  MAX_PHOTO_SIZE,
  PHOTO_EXTENSIONS,
  type PhotoType,
} from '../storage/storage.constants.js';

@Controller('user')
export class UsersController {
  constructor(private readonly userService: UsersService) {}

  @Public()
  @Get(':id')
  async getUser(@Param('id', ParseIntPipe) id: number) {
    return await this.userService.findUserById(id);
  }

  @Post('avatar')
  @UseInterceptors(
    FileInterceptor('photo', {
      storage: multer.memoryStorage(),
      limits: {
        fileSize: MAX_PHOTO_SIZE,
        files: 1,
        parts: 1,
        fields: 0,
      },
    }),
  )
  async uploadAvatar(
    @CurrentUser() user: JwtPayload,
    @UploadedFile(
      new ParseFilePipe({
        fileIsRequired: true,
        validators: [
          new MaxFileSizeValidator({
            maxSize: MAX_PHOTO_SIZE,
            message: 'File is too large. Max file size is 5MB',
          }),
          new FileTypeValidator({
            fileType: /^image\/(jpeg|png|webp)$/,
            overrideMimeType: true,
          }),
        ],
      }),
    )
    file: Express.Multer.File,
  ) {
    const contentType = file.mimetype as PhotoType;
    const extension = PHOTO_EXTENSIONS[contentType];
    if (!extension) {
      throw new UnsupportedMediaTypeException(
        'Unsupported image type. Allowed: JPEG, PNG, WebP',
      );
    }

    const avatarUrl = await this.userService.uploadAvatar(
      user.sub,
      file.buffer,
      contentType,
      extension,
    );
    return {
      message: 'Avatar uploaded successfully',
      data: { avatarUrl },
    };
  }
}
