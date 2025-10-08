import { GlobalConfig } from '@n8n/config';
import { Service } from '@n8n/di';
import { Logger } from '@n8n/backend-common';
import type { CronExpression } from 'n8n-workflow';
import { ApplicationError } from 'n8n-workflow';
import { CronTime } from 'cron';

import type { ScheduleInterval } from 'n8n-workflow';

@Service()
export class ScheduleValidationService {
	constructor(
		private readonly globalConfig: GlobalConfig,
		private readonly logger: Logger,
	) {}

	/**
	 * Get the minimum schedule interval in milliseconds
	 */
	getMinScheduleIntervalMs(): number {
		const seconds = this.globalConfig.workflows.minScheduleIntervalSeconds;
		if (!Number.isFinite(seconds) || seconds <= 0) {
			throw new ApplicationError('Invalid N8N_MIN_SCHEDULE_INTERVAL_SECONDS configuration');
		}
		return seconds * 1000;
	}

	/**
	 * Get the minimum schedule interval in seconds for display purposes
	 */
	getMinScheduleIntervalSeconds(): number {
		return this.globalConfig.workflows.minScheduleIntervalSeconds;
	}

	/**
	 * Validate a schedule interval (from Schedule Trigger node)
	 */
	validateScheduleInterval(interval: ScheduleInterval): void {
		const minMs = this.getMinScheduleIntervalMs();
		const minSeconds = this.getMinScheduleIntervalSeconds();

		// Handle different interval types
		switch (interval.field) {
			case 'seconds':
				if (interval.secondsInterval * 1000 < minMs) {
					throw new ApplicationError(
						`Schedule is too frequent. Minimum allowed is ${minSeconds} seconds (configured).`,
					);
				}
				break;

			case 'minutes':
				if (interval.minutesInterval * 60_000 < minMs) {
					throw new ApplicationError(
						`Schedule is too frequent. Minimum allowed is ${minSeconds} seconds (configured).`,
					);
				}
				break;

			case 'hours':
				if (interval.hoursInterval * 3_600_000 < minMs) {
					throw new ApplicationError(
						`Schedule is too frequent. Minimum allowed is ${minSeconds} seconds (configured).`,
					);
				}
				break;

			case 'days':
				// For days interval, we need to check the daysInterval property
				if ('daysInterval' in interval && interval.daysInterval * 86_400_000 < minMs) {
					throw new ApplicationError(
						`Schedule is too frequent. Minimum allowed is ${minSeconds} seconds (configured).`,
					);
				}
				break;

			case 'weeks':
				// For weeks interval, we need to check the weeksInterval property
				if ('weeksInterval' in interval && interval.weeksInterval * 604_800_000 < minMs) {
					throw new ApplicationError(
						`Schedule is too frequent. Minimum allowed is ${minSeconds} seconds (configured).`,
					);
				}
				break;

			case 'months':
				// For months interval, we need to check the monthsInterval property
				if ('monthsInterval' in interval && interval.monthsInterval * 2_629_746_000 < minMs) {
					throw new ApplicationError(
						`Schedule is too frequent. Minimum allowed is ${minSeconds} seconds (configured).`,
					);
				}
				break;

			case 'cronExpression':
				this.validateCronExpression(interval.expression);
				break;

			default:
				throw new ApplicationError('Invalid schedule interval type');
		}
	}

	/**
	 * Validate a CRON expression against the minimum interval
	 */
	validateCronExpression(cronExpression: CronExpression): void {
		const minMs = this.getMinScheduleIntervalMs();
		const minSeconds = this.getMinScheduleIntervalSeconds();

		try {
			const cronTime = new CronTime(cronExpression);
			const minIntervalMs = this.calculateMinCronInterval(cronExpression);

			if (minIntervalMs < minMs) {
				throw new ApplicationError(
					`Schedule is too frequent. Minimum allowed is ${minSeconds} seconds (configured).`,
				);
			}
		} catch (error) {
			if (error instanceof ApplicationError) {
				throw error;
			}
			throw new ApplicationError('Invalid CRON expression');
		}
	}

	/**
	 * Calculate the minimum possible interval between CRON executions
	 */
	private calculateMinCronInterval(cronExpression: CronExpression): number {
		// Parse the CRON expression: second minute hour day month day-of-week
		const parts = cronExpression.split(' ');

		// Handle standard 5-part CRON (minute hour day month day-of-week)
		// or 6-part CRON (second minute hour day month day-of-week)
		const isSecondsBased = parts.length === 6;
		const [
			secondOrMinute,
			minuteOrHour,
			hourOrDay,
			dayOrMonth,
			monthOrDayOfWeek,
			dayOfWeekOrUndefined,
		] = parts;

		let secondPart, minutePart, hourPart, dayPart, monthPart, dayOfWeekPart;

		if (isSecondsBased) {
			[secondPart, minutePart, hourPart, dayPart, monthPart, dayOfWeekPart] = parts;
		} else {
			secondPart = '0';
			[minutePart, hourPart, dayPart, monthPart, dayOfWeekPart] = parts;
		}

		// Calculate minimum intervals for each time unit
		const secondInterval = this.parseTimeUnit(secondPart, 60) * 1000;
		const minuteInterval = this.parseTimeUnit(minutePart, 60) * 60_000;
		const hourInterval = this.parseTimeUnit(hourPart, 24) * 3_600_000;
		const dayInterval = this.parseTimeUnit(dayPart, 31) * 86_400_000;
		const monthInterval = this.parseTimeUnit(monthPart, 12) * 2_629_746_000; // Average month
		const dayOfWeekInterval = this.parseTimeUnit(dayOfWeekPart, 7) * 86_400_000;

		// Find the smallest interval that's not zero
		const intervals = [
			secondInterval,
			minuteInterval,
			hourInterval,
			dayInterval,
			dayOfWeekInterval,
			monthInterval,
		].filter((interval) => interval > 0);

		return Math.min(...intervals);
	}

	/**
	 * Parse a time unit from CRON expression and return the minimum interval
	 */
	private parseTimeUnit(part: string, maxValue: number): number {
		if (!part || part === '*') {
			return 0; // No constraint
		}

		// Handle step values like */5 or 0-59/5
		const stepMatch = part.match(/\*\/(\d+)$|(\d+)-\d+\/(\d+)$/);
		if (stepMatch) {
			const step = parseInt(stepMatch[1] || stepMatch[3], 10);
			return step;
		}

		// Handle ranges like 1-5
		const rangeMatch = part.match(/^(\d+)-(\d+)$/);
		if (rangeMatch) {
			return 1; // Every unit within range
		}

		// Handle lists like 1,3,5
		const listMatch = part.match(/^(\d+)(,\d+)*$/);
		if (listMatch) {
			const values = part
				.split(',')
				.map(Number)
				.sort((a, b) => a - b);
			if (values.length > 1) {
				// Find minimum gap between consecutive values
				let minGap = maxValue;
				for (let i = 1; i < values.length; i++) {
					const gap = values[i] - values[i - 1];
					minGap = Math.min(minGap, gap);
				}
				return minGap;
			}
			return 0; // Single value
		}

		// Handle single numeric value
		const numMatch = part.match(/^\d+$/);
		if (numMatch) {
			return 0; // Single specific value
		}

		// If we can't parse it, assume it could be very frequent
		return 1;
	}
}
