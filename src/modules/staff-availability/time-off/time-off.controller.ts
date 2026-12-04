import { Controller } from '@nestjs/common';
import { TimeOffService } from './time-off.service.js';

@Controller('businesses/:businessId/staff/:staffId/time-off')
export class TimeOffController {
  constructor(private readonly timeOffService: TimeOffService) {}
}
