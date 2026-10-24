import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import * as dto from './dto/index.js';
import { AuthService } from './auth.service.js';
import { Public } from '@nestjs/authentication';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('signup')
  async signup(@Body() signupDto: dto.SignupDto) {
    await this.authService.createUser(signupDto);
    return { message: 'User registered successfully' };
  }
}
