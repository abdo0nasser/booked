import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { StaffService } from './staff.service.js';
import { CreateStaffMemberDto } from './dto/create-staff-member.dto.js';
import { UpdateStaffMemberDto } from './dto/update-staff-member.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { type JwtPayload } from '../../common/interfaces/jwt-payload.js';
import { NonEmptyBodyGuard } from '../../common/guards/non-empty-body.guard.js';

@Controller('businesses/:businessId/staff')
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Post()
  async createStaffMember(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Body() createStaffMemberDto: CreateStaffMemberDto,
    @CurrentUser() user: JwtPayload,
  ) {
    const createdStaffMember = await this.staffService.addStaffMember(
      businessId,
      user,
      createStaffMemberDto,
    );

    return createdStaffMember;
  }

  @Patch(':staffId/activate')
  async activateStaffMember(
    @Param('staffId', ParseIntPipe) staffId: number,
    @Param('businessId', ParseIntPipe) businessId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    const activatedStaffMember = await this.staffService.activateStaffMember(
      staffId,
      businessId,
      user,
    );

    return activatedStaffMember;
  }

  @Patch(':staffId/deactivate')
  async deactivateStaffMember(
    @Param('staffId', ParseIntPipe) staffId: number,
    @Param('businessId', ParseIntPipe) businessId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    const deactivatedStaffMember =
      await this.staffService.deactivateStaffMember(staffId, businessId, user);

    return deactivatedStaffMember;
  }

  @Patch(':staffId')
  @UseGuards(NonEmptyBodyGuard)
  async updateStaffMember(
    @Param('staffId', ParseIntPipe) staffId: number,
    @Param('businessId', ParseIntPipe) businessId: number,
    @Body() updateStaffMemberDto: UpdateStaffMemberDto,
    @CurrentUser() user: JwtPayload,
  ) {
    const updatedStaffMember = await this.staffService.updateStaffMember(
      staffId,
      businessId,
      user,
      updateStaffMemberDto,
    );

    return updatedStaffMember;
  }

  @Delete(':staffId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteStaffMember(
    @Param('staffId', ParseIntPipe) staffId: number,
    @Param('businessId', ParseIntPipe) businessId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    await this.staffService.deleteStaffMember(staffId, businessId, user);
  }

  @Get(':staffId')
  async getStaffMember(
    @Param('staffId', ParseIntPipe) staffId: number,
    @Param('businessId', ParseIntPipe) businessId: number,
  ) {
    const staffMember = await this.staffService.getStaffMember(
      staffId,
      businessId,
    );

    return staffMember;
  }

  @Get()
  async getBusinessStaff(
    @Param('businessId', ParseIntPipe) businessId: number,
  ) {
    const businessStaff = await this.staffService.getBusinessStaff(businessId);

    return businessStaff;
  }
}
