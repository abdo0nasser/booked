import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const timeOffReasonSchema = z.enum(['sick', 'vacation', 'personal']);

const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be in YYYY-MM-DD format');

export const timeOffSchema = z
  .object({
    // Whole-session time off: point at a working-hours row and pick the date
    // of the occurrence. The concrete interval is derived from the session.
    workingHoursId: z.coerce.number().int().positive().optional(),
    date: dateOnlySchema.optional(),
    // Custom time off: send the concrete interval directly.
    startsAt: z.coerce.date().optional(),
    endsAt: z.coerce.date().optional(),
    reason: timeOffReasonSchema.default('vacation'),
  })
  .superRefine((value, ctx) => {
    const isWholeSession =
      value.workingHoursId !== undefined || value.date !== undefined;

    if (isWholeSession) {
      if (value.workingHoursId === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['workingHoursId'],
          message: 'workingHoursId is required for whole-session time off',
        });
      }
      if (value.date === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['date'],
          message: 'date is required for whole-session time off',
        });
      }
      if (value.startsAt !== undefined || value.endsAt !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['startsAt'],
          message: 'startsAt and endsAt cannot be combined with workingHoursId',
        });
      }
      return;
    }

    if (value.startsAt === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['startsAt'],
        message: 'startsAt is required for custom time off',
      });
    }
    if (value.endsAt === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['endsAt'],
        message: 'endsAt is required for custom time off',
      });
    }
    if (
      value.startsAt !== undefined &&
      value.endsAt !== undefined &&
      value.endsAt.getTime() <= value.startsAt.getTime()
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['endsAt'],
        message: 'endsAt must be after startsAt',
      });
    }
  });

export class CreateOrUpdateTimeOffDto extends createZodDto(timeOffSchema) {}
