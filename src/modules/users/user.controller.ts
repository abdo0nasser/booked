import { Controller } from '@nestjs/common';
import { UsersService } from './user.service.js';

@Controller('user')
export class UsersController {
  constructor(private readonly userService: UsersService) {}
}
