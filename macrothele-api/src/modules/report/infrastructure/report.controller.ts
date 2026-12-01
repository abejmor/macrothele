import {
  Controller,
  Get,
  Param,
  Body,
  Req,
  Query,
  Patch,
  Delete,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ReportService } from '../domain/report.service';
import { ShareReportDto } from '../application/dto/share-report.dto';
import { Public } from '../../auth/decorators/public.decorator';
import type { AuthenticatedRequest } from '../../auth/domain/authenticated-request.interface';

@ApiTags('Reports')
@Controller('reports')
export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  @Get()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all reports for the authenticated user' })
  async getUserReports(
    @Req() req: AuthenticatedRequest,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = Number.parseInt(page ?? '', 10);
    const parsedLimit = Number.parseInt(limit ?? '', 10);
    const pageNum = Number.isNaN(parsedPage) ? 1 : Math.max(1, parsedPage);
    const limitNum = Number.isNaN(parsedLimit)
      ? 50
      : Math.min(100, Math.max(1, parsedLimit));
    return this.reportService.findByUser(req.user.id, pageNum, limitNum);
  }

  @Get(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a specific report for the authenticated user' })
  async getReport(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.reportService.findByIdAndUser(id, req.user.id);
  }

  @Public()
  @Get('public/:id')
  @ApiOperation({ summary: 'Get a specific report publicly' })
  async getPublicReport(@Param('id', ParseUUIDPipe) id: string) {
    return this.reportService.findPublicById(id);
  }

  @Patch(':id/share')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Enable or revoke public sharing for a report' })
  async setShareStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ShareReportDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.reportService.setPublicStatus(id, req.user.id, dto.isPublic);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a report' })
  async deleteReport(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ message: string }> {
    await this.reportService.deleteReport(id, req.user.id);
    return { message: 'Report deleted' };
  }
}
