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
  Put,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  StreamableFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  CalendarSpreadsheetService,
  CALENDAR_FILE_LIMIT,
} from './scheduling/calendar-spreadsheet.service';
import {
  ConfirmScheduleImportDto,
  PreviewScheduleImportDto,
} from './dto/import-schedule.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TournamentsService } from './tournaments.service';
import { TournamentAccessAction } from './access/tournament-access-action.enum';
import { RequireTournamentAccess } from './access/tournament-access.decorator';
import { TournamentAccessGuard } from './access/tournament-access.guard';
import { CreateGroupRequestDto } from './dto/create-group-request.dto';
import { CreateRuleVersionRequestDto } from './dto/create-rule-version-request.dto';
import { CreateStageParticipantRequestDto } from './dto/create-stage-participant-request.dto';
import { CreateStageRequestDto } from './dto/create-stage-request.dto';
import { CreateUserTournamentDto } from './dto/create-user-tournament.dto';
import { ManageTournamentMemberDto } from './dto/manage-tournament-member.dto';
import { PreviewTournamentDto } from './dto/preview-tournament.dto';
import { PublishTournamentDto } from './dto/publish-tournament.dto';
import { UpdateGroupRequestDto } from './dto/update-group-request.dto';
import { UpdateStageParticipantRequestDto } from './dto/update-stage-participant-request.dto';
import { UpdateStageRequestDto } from './dto/update-stage-request.dto';
import { UpdateUserTournamentDto } from './dto/update-user-tournament.dto';
import { TournamentLifecycleService } from './tournament-lifecycle.service';
import type { AuthenticatedTournamentRequest } from './types/authenticated-tournament-request.type';
import { AssignStageGroupsDto } from './dto/assign-stage-groups.dto';
import { PreviewGroupStageScheduleDto } from './dto/preview-group-stage-schedule.dto';
import {
  GenerateGroupStageScheduleDto,
  ResetPreparedScheduleDto,
} from './dto/generate-group-stage-schedule.dto';
import { TournamentGroupSchedulingService } from './scheduling/tournament-group-scheduling.service';
import { QualificationService } from '../tournament-qualifications/qualification.service';
import { PreviewQualificationDto } from './dto/preview-qualification.dto';
import { ConfirmQualificationDto } from './dto/confirm-qualification.dto';
import { RecalculateQualificationDto } from './dto/recalculate-qualification.dto';
import { KnockoutBracketService } from '../tournament-knockout-brackets/knockout-bracket.service';
import { PreviewKnockoutBracketDto } from './dto/preview-knockout-bracket.dto';
import { ConfirmKnockoutBracketDto } from './dto/confirm-knockout-bracket.dto';
import { AdvanceKnockoutMatchDto } from './dto/advance-knockout-match.dto';
import { PlayerSuspensionsService } from '../player-suspensions/player-suspensions.service';
import { ExtendPlayerSuspensionDto } from '../player-suspensions/dto/extend-player-suspension.dto';
import { AddTournamentTeamDto } from './dto/add-tournament-team.dto';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RoleCode } from '../users/enums/role-code.enum';
import { FeatureFlag } from '../../common/feature-flags/feature-flag.enum';
import { FeatureFlagGuard } from '../../common/feature-flags/feature-flag.guard';
import { RequireFeature } from '../../common/feature-flags/require-feature.decorator';
import { LaunchPlayoffDto } from './dto/launch-playoff.dto';
import { PlayoffLaunchService } from './playoff-launch.service';
import { UpdateCalendarMatchDto } from './dto/update-calendar-match.dto';
import { ManualScheduleMatchDto } from './dto/manual-schedule-match.dto';
import { PreviewCalendarBatchDto, SaveCalendarBatchDto } from './dto/update-calendar-batch.dto';

@Controller('tournaments')
export class TournamentsController {
  constructor(
    private readonly tournamentsService: TournamentsService,
    private readonly lifecycleService: TournamentLifecycleService,
    private readonly groupSchedulingService: TournamentGroupSchedulingService,
    private readonly qualificationService: QualificationService,
    private readonly knockoutBracketService: KnockoutBracketService,
    private readonly playerSuspensionsService: PlayerSuspensionsService,
    private readonly playoffLaunchService: PlayoffLaunchService,
    private readonly calendarSpreadsheet: CalendarSpreadsheetService,
  ) {}

  @Get(':tournamentId/calendar-management')
  @UseGuards(JwtAuthGuard, TournamentAccessGuard)
  @RequireTournamentAccess(TournamentAccessAction.READ)
  calendar(@Param('tournamentId', ParseIntPipe) id: number) {
    return this.lifecycleService.calendar(id);
  }

  @Get('calendar-management')
  @UseGuards(JwtAuthGuard)
  managedCalendars(@Req() req: AuthenticatedTournamentRequest) {
    return this.lifecycleService.managedCalendars(req.user);
  }

  @Patch(':tournamentId/calendar-management/:matchId')
  @UseGuards(JwtAuthGuard, TournamentAccessGuard)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  updateCalendar(
    @Param('tournamentId', ParseIntPipe) id: number,
    @Param('matchId', ParseIntPipe) matchId: number,
    @Body() dto: UpdateCalendarMatchDto,
    @Req() req: AuthenticatedTournamentRequest,
  ) {
    return this.lifecycleService.updateCalendarMatch(id, matchId, dto, req.user.id);
  }

  @Post(':tournamentId/calendar-management/preview')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, TournamentAccessGuard)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  previewCalendarBatch(@Param('tournamentId', ParseIntPipe) id: number, @Body() dto: PreviewCalendarBatchDto, @Req() req: AuthenticatedTournamentRequest) {
    return this.lifecycleService.previewCalendarBatch(id, dto, req.user.id);
  }

  @Patch(':tournamentId/calendar-management')
  @UseGuards(JwtAuthGuard, TournamentAccessGuard)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  saveCalendarBatch(@Param('tournamentId', ParseIntPipe) id: number, @Body() dto: SaveCalendarBatchDto, @Req() req: AuthenticatedTournamentRequest) {
    return this.lifecycleService.saveCalendarBatch(id, dto, req.user.id);
  }

  @Get(':tournamentId/playoff-launch')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.READ)
  getPlayoffLaunchState(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
  ) {
    return this.playoffLaunchService.getState(tournamentId);
  }

  @Post(':tournamentId/playoff-launch/prepare')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  preparePlayoffLaunch(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
  ) {
    return this.playoffLaunchService.prepare(tournamentId);
  }

  @Post(':tournamentId/playoff-launch')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  launchPlayoff(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Body() dto: LaunchPlayoffDto,
    @Req() request: AuthenticatedTournamentRequest,
  ) {
    return this.playoffLaunchService.launch(tournamentId, dto, request.user.id);
  }

  @Post(':tournamentId/discipline/suspensions/:suspensionId/extend')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, TournamentAccessGuard)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  extendPlayerSuspension(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('suspensionId', ParseIntPipe) suspensionId: number,
    @Body() dto: ExtendPlayerSuspensionDto,
  ) {
    return this.playerSuspensionsService.extend(
      tournamentId,
      suspensionId,
      dto.extraMatches,
      dto.manualDecisionId,
    );
  }

  @Get(':tournamentId/discipline/suspensions/active')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    RoleCode.SuperAdmin,
    RoleCode.Admin,
    RoleCode.Referee,
    RoleCode.Captain,
  )
  getActivePlayerSuspensions(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
  ) {
    return this.playerSuspensionsService.listActiveForTournament(tournamentId);
  }

  @Post()
  @UseGuards(FeatureFlagGuard, JwtAuthGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  create(
    @Body() dto: CreateUserTournamentDto,
    @Req() request: AuthenticatedTournamentRequest,
  ) {
    return this.lifecycleService.create(dto, request.user.id);
  }

  @Get(':tournamentId/builder')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.READ)
  getBuilderDraft(@Param('tournamentId', ParseIntPipe) tournamentId: number) {
    return this.lifecycleService.getBuilderDraft(tournamentId);
  }

  @Post(':tournamentId/teams')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  addTournamentTeam(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Body() dto: AddTournamentTeamDto,
  ) {
    return this.lifecycleService.addTournamentTeam(tournamentId, dto.teamId);
  }

  @Post(':tournamentId/stages/:stageId/knockout-bracket/preview')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  previewKnockoutBracket(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Body() dto: PreviewKnockoutBracketDto,
    @Req() request: AuthenticatedTournamentRequest,
  ) {
    return this.knockoutBracketService.preview(
      tournamentId,
      stageId,
      dto,
      request.user.id,
    );
  }

  @Post(':tournamentId/knockout-bracket-snapshots/:snapshotId/confirm')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  confirmKnockoutBracket(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('snapshotId', ParseIntPipe) snapshotId: number,
    @Body() dto: ConfirmKnockoutBracketDto,
    @Req() request: AuthenticatedTournamentRequest,
  ) {
    return this.knockoutBracketService.confirm(
      tournamentId,
      snapshotId,
      dto,
      request.user.id,
    );
  }

  @Get(':tournamentId/stages/:stageId/knockout-bracket/current')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.READ)
  getCurrentKnockoutBracket(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
  ) {
    return this.knockoutBracketService.getCurrent(tournamentId, stageId);
  }

  @Post(':tournamentId/knockout/matches/:matchId/advance')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  advanceKnockoutMatch(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('matchId', ParseIntPipe) matchId: number,
    @Body() dto: AdvanceKnockoutMatchDto,
  ) {
    return this.knockoutBracketService.advance(
      tournamentId,
      matchId,
      dto.winnerTeamId,
    );
  }

  @Post(
    ':tournamentId/transitions/:fromStageId/:toStageId/qualification/preview',
  )
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  previewQualification(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('fromStageId', ParseIntPipe) fromStageId: number,
    @Param('toStageId', ParseIntPipe) toStageId: number,
    @Body() dto: PreviewQualificationDto,
    @Req() request: AuthenticatedTournamentRequest,
  ) {
    return this.qualificationService.preview(
      tournamentId,
      fromStageId,
      toStageId,
      dto,
      request.user.id,
    );
  }

  @Post(':tournamentId/qualification-snapshots/:snapshotId/confirm')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  confirmQualification(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('snapshotId', ParseIntPipe) snapshotId: number,
    @Body() dto: ConfirmQualificationDto,
    @Req() request: AuthenticatedTournamentRequest,
  ) {
    return this.qualificationService.confirm(
      tournamentId,
      snapshotId,
      dto,
      request.user.id,
    );
  }

  @Post(':tournamentId/qualification-snapshots/:snapshotId/recalculate')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  recalculateQualification(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('snapshotId', ParseIntPipe) snapshotId: number,
    @Body() dto: RecalculateQualificationDto,
    @Req() request: AuthenticatedTournamentRequest,
  ) {
    return this.qualificationService.recalculate(
      tournamentId,
      snapshotId,
      dto,
      request.user.id,
    );
  }

  @Get(
    ':tournamentId/transitions/:fromStageId/:toStageId/qualification/current',
  )
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.READ)
  getCurrentQualification(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('fromStageId', ParseIntPipe) fromStageId: number,
    @Param('toStageId', ParseIntPipe) toStageId: number,
  ) {
    return this.qualificationService.getCurrent(
      tournamentId,
      fromStageId,
      toStageId,
    );
  }

  @Patch(':tournamentId')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  update(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Body() dto: UpdateUserTournamentDto,
  ) {
    return this.lifecycleService.update(tournamentId, dto);
  }

  @Post(':tournamentId/members')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.MANAGE_MEMBERS)
  setMember(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Body() dto: ManageTournamentMemberDto,
  ) {
    return this.lifecycleService.setMember(tournamentId, dto);
  }

  @Delete(':tournamentId/members/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.MANAGE_MEMBERS)
  removeMember(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('userId', ParseIntPipe) userId: number,
  ) {
    return this.lifecycleService.removeMember(tournamentId, userId);
  }

  @Post(':tournamentId/stages')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  createStage(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Body() dto: CreateStageRequestDto,
  ) {
    return this.lifecycleService.createStage(tournamentId, dto);
  }

  @Patch(':tournamentId/stages/:stageId')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  updateStage(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Body() dto: UpdateStageRequestDto,
  ) {
    return this.lifecycleService.updateStage(tournamentId, stageId, dto);
  }

  @Delete(':tournamentId/stages/:stageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  removeStage(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
  ) {
    return this.lifecycleService.removeStage(tournamentId, stageId);
  }

  @Post(':tournamentId/stages/:stageId/groups')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  createGroup(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Body() dto: CreateGroupRequestDto,
  ) {
    return this.lifecycleService.createGroup(tournamentId, stageId, dto);
  }

  @Patch(':tournamentId/stages/:stageId/groups/:groupId')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  updateGroup(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Param('groupId', ParseIntPipe) groupId: number,
    @Body() dto: UpdateGroupRequestDto,
  ) {
    return this.lifecycleService.updateGroup(
      tournamentId,
      stageId,
      groupId,
      dto,
    );
  }

  @Delete(':tournamentId/stages/:stageId/groups/:groupId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  removeGroup(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Param('groupId', ParseIntPipe) groupId: number,
  ) {
    return this.lifecycleService.removeGroup(tournamentId, stageId, groupId);
  }

  @Post(':tournamentId/stages/:stageId/participants')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  addStageParticipant(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Body() dto: CreateStageParticipantRequestDto,
  ) {
    return this.lifecycleService.addStageParticipant(
      tournamentId,
      stageId,
      dto,
    );
  }

  @Patch(':tournamentId/stages/:stageId/participants/:participantId')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  updateStageParticipant(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Param('participantId', ParseIntPipe) participantId: number,
    @Body() dto: UpdateStageParticipantRequestDto,
  ) {
    return this.lifecycleService.updateStageParticipant(
      tournamentId,
      stageId,
      participantId,
      dto,
    );
  }

  @Delete(':tournamentId/stages/:stageId/participants/:participantId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  removeStageParticipant(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Param('participantId', ParseIntPipe) participantId: number,
  ) {
    return this.lifecycleService.removeStageParticipant(
      tournamentId,
      stageId,
      participantId,
    );
  }

  @Post(':tournamentId/stages/:stageId/group-assignments/preview')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  previewGroupAssignments(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Body() dto: AssignStageGroupsDto,
  ) {
    return this.groupSchedulingService.previewGroupAssignments(
      tournamentId,
      stageId,
      dto,
    );
  }

  @Put(':tournamentId/stages/:stageId/group-assignments')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  assignGroups(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Body() dto: AssignStageGroupsDto,
  ) {
    return this.groupSchedulingService.assignGroups(tournamentId, stageId, dto);
  }

  @Post(':tournamentId/stages/:stageId/schedule/preview')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  previewGroupStageSchedule(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Body() dto: PreviewGroupStageScheduleDto,
  ) {
    return this.groupSchedulingService.previewSchedule(
      tournamentId,
      stageId,
      dto,
    );
  }

  @Post(':tournamentId/stages/:stageId/schedule/generate')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  generateGroupStageSchedule(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Body() dto: GenerateGroupStageScheduleDto,
  ) {
    return this.groupSchedulingService.generateSchedule(
      tournamentId,
      stageId,
      dto,
    );
  }

  @Get(':tournamentId/stages/:stageId/schedule/import/template')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  async calendarImportTemplate(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
  ) {
    const data = await this.groupSchedulingService.calendarImportReferences(
      tournamentId,
      stageId,
    );
    return new StreamableFile(
      await this.calendarSpreadsheet.template(data.name, data.references),
      {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        disposition: `attachment; filename="calendar-${tournamentId}.xlsx"`,
      },
    );
  }

  @Post(':tournamentId/stages/:stageId/schedule/import/read')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: CALENDAR_FILE_LIMIT, files: 1, fields: 0 },
    }),
  )
  async readCalendarImport(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @UploadedFile() file?: { buffer: Buffer; originalname: string },
  ) {
    // Check scope and lifecycle before parsing an uploaded workbook.
    await this.groupSchedulingService.calendarImportReferences(
      tournamentId,
      stageId,
    );
    const rows = await this.calendarSpreadsheet.read(file);
    return this.groupSchedulingService.previewCalendarImport(
      tournamentId,
      stageId,
      { rows, mappings: [], mode: 'append' },
    );
  }

  @Post(':tournamentId/stages/:stageId/schedule/import/preview')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  previewCalendarImport(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Body() dto: PreviewScheduleImportDto,
  ) {
    return this.groupSchedulingService.previewCalendarImport(
      tournamentId,
      stageId,
      dto,
    );
  }

  @Post(':tournamentId/stages/:stageId/schedule/import/confirm')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  confirmCalendarImport(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Body() dto: ConfirmScheduleImportDto,
  ) {
    return this.groupSchedulingService.confirmCalendarImport(
      tournamentId,
      stageId,
      dto,
    );
  }

  @Post(':tournamentId/stages/:stageId/schedule/matches')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  createManualScheduleMatch(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Body() dto: ManualScheduleMatchDto,
  ) {
    return this.groupSchedulingService.saveManualMatch(
      tournamentId,
      stageId,
      dto,
    );
  }

  @Patch(':tournamentId/stages/:stageId/schedule/matches/:matchId')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  updateManualScheduleMatch(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Param('matchId', ParseIntPipe) matchId: number,
    @Body() dto: ManualScheduleMatchDto,
  ) {
    return this.groupSchedulingService.saveManualMatch(
      tournamentId,
      stageId,
      dto,
      matchId,
    );
  }

  @Delete(':tournamentId/stages/:stageId/schedule/matches/:matchId')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  removeManualScheduleMatch(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Param('matchId', ParseIntPipe) matchId: number,
  ) {
    return this.groupSchedulingService.removeManualMatch(
      tournamentId,
      stageId,
      matchId,
    );
  }

  @Post(':tournamentId/stages/:stageId/schedule/reset')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  resetPreparedSchedule(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('stageId', ParseIntPipe) stageId: number,
    @Body() _dto: ResetPreparedScheduleDto,
  ) {
    return this.groupSchedulingService.resetPreparedSchedule(
      tournamentId,
      stageId,
    );
  }

  @Post(':tournamentId/rule-versions')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  createRuleVersion(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Body() dto: CreateRuleVersionRequestDto,
    @Req() request: AuthenticatedTournamentRequest,
  ) {
    return this.lifecycleService.createRuleVersion(
      tournamentId,
      dto,
      request.user.id,
    );
  }

  @Get(':tournamentId/rule-versions')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.READ)
  getRuleVersions(@Param('tournamentId', ParseIntPipe) tournamentId: number) {
    return this.lifecycleService.getRuleVersions(tournamentId);
  }

  @Patch(':tournamentId/rule-versions/:ruleVersionId')
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  updateDraftRuleVersion(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Param('ruleVersionId', ParseIntPipe) ruleVersionId: number,
    @Body() dto: CreateRuleVersionRequestDto,
  ) {
    return this.lifecycleService.updateDraftRuleVersion(
      tournamentId,
      ruleVersionId,
      dto,
    );
  }

  @Post(':tournamentId/validate')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.EDIT)
  preview(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Body() dto: PreviewTournamentDto,
  ) {
    return this.lifecycleService.preview(tournamentId, dto);
  }

  @Post(':tournamentId/publish')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.PUBLISH)
  publish(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Body() dto: PublishTournamentDto,
    @Req() request: AuthenticatedTournamentRequest,
  ) {
    return this.lifecycleService.publish(
      tournamentId,
      dto.ruleVersionId,
      request.user.id,
    );
  }

  @Post(':tournamentId/complete')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FeatureFlagGuard, JwtAuthGuard, TournamentAccessGuard)
  @RequireFeature(FeatureFlag.TournamentBuilder)
  @RequireTournamentAccess(TournamentAccessAction.PUBLISH)
  complete(@Param('tournamentId', ParseIntPipe) tournamentId: number) {
    return this.lifecycleService.complete(tournamentId);
  }

  @Get('active')
  getActive() {
    return this.tournamentsService.findActive();
  }

  @Get(':tournamentId/teams')
  getPublicTeams(@Param('tournamentId', ParseIntPipe) tournamentId: number) {
    return this.tournamentsService.findPublicTeams(tournamentId);
  }

  @Get(':tournamentId/champion')
  getChampion(@Param('tournamentId', ParseIntPipe) tournamentId: number) {
    return this.tournamentsService.getChampion(tournamentId);
  }

  @Get('season/:seasonId')
  getBySeason(@Param('seasonId', ParseIntPipe) seasonId: number) {
    return this.tournamentsService.findBySeason(seasonId);
  }

  @Get(':tournamentId/statistics-editions')
  getStatisticsEditions(@Param('tournamentId', ParseIntPipe) tournamentId: number) {
    return this.tournamentsService.getStatisticsEditions(tournamentId);
  }

  @Get(':tournamentId/stats-summary')
  getStatsSummary(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Query('groupId', new ParseIntPipe({ optional: true })) groupId?: number,
  ) {
    return this.tournamentsService.getStatsSummary(tournamentId, groupId);
  }

  @Get(':tournamentId/player-leaders')
  getPlayerLeaders(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Query('groupId', new ParseIntPipe({ optional: true })) groupId?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.tournamentsService.getPlayerLeaders(tournamentId, groupId, limit);
  }
}
