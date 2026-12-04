import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { type Database } from '../../../database/database.js';

@Injectable()
export class TimeOffRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}
}
