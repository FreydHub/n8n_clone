import type { ScheduleInterval, IRecurrenceRule, ScheduleRule } from 'n8n-workflow';

// Re-export for backwards compatibility
export type { ScheduleInterval, IRecurrenceRule };
export interface Rule extends ScheduleRule {}
