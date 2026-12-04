import { Injectable } from '@nestjs/common';
import { TimeOffRepository } from './time-off.repository.js';

@Injectable()
export class TimeOffService {
  constructor(private readonly timeOffRepository: TimeOffRepository) {}
}
