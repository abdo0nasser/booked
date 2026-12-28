import {
  Controller,
  Post,
  Body,
  HttpCode,
  UseGuards,
  Request,
} from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator.js';
import { AuthService } from './auth.service.js';
import * as dto from './dto/index.js';
import { LocalAuthGuard } from './guards/local.guard.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('signup')
  async signup(@Body() signupDto: dto.SignupDto) {
    const accessToken = await this.authService.createUser(signupDto);
    return {
      message: 'User registered successfully',
      data: accessToken,
    };
  }

  @Public()
  @UseGuards(LocalAuthGuard)
  @Post('signin')
  @HttpCode(200)
  async signIn(@Request() req: any) {
    return await this.authService.login(req.user);
  }
}
