import { useI18n } from '@n8n/i18n';
import { useSettingsStore } from '@/stores/settings.store';
import { computed } from 'vue';
import type { ScheduleInterval } from 'n8n-workflow';

export function useScheduleValidation() {
	const i18n = useI18n();
	const settingsStore = useSettingsStore();

	const minScheduleIntervalSeconds = computed(() => {
		return settingsStore.settings.minScheduleIntervalSeconds || 300;
	});

	const minScheduleIntervalMs = computed(() => {
		return minScheduleIntervalSeconds.value * 1000;
	});

	const validateScheduleInterval = (interval: ScheduleInterval): string | null => {
		const minMs = minScheduleIntervalMs.value;
		const minSeconds = minScheduleIntervalSeconds.value;

		// Handle different interval types
		switch (interval.field) {
			case 'seconds':
				if (interval.secondsInterval * 1000 < minMs) {
					return i18n.baseText('scheduleValidation.tooFrequent', {
						interpolate: { minSeconds: minSeconds.toString() },
					});
				}
				break;

			case 'minutes':
				if (interval.minutesInterval * 60_000 < minMs) {
					return i18n.baseText('scheduleValidation.tooFrequent', {
						interpolate: { minSeconds: minSeconds.toString() },
					});
				}
				break;

			case 'hours':
				if (interval.hoursInterval * 3_600_000 < minMs) {
					return i18n.baseText('scheduleValidation.tooFrequent', {
						interpolate: { minSeconds: minSeconds.toString() },
					});
				}
				break;

			case 'days':
				if ('daysInterval' in interval && interval.daysInterval * 86_400_000 < minMs) {
					return i18n.baseText('scheduleValidation.tooFrequent', {
						interpolate: { minSeconds: minSeconds.toString() },
					});
				}
				break;

			case 'weeks':
				if ('weeksInterval' in interval && interval.weeksInterval * 604_800_000 < minMs) {
					return i18n.baseText('scheduleValidation.tooFrequent', {
						interpolate: { minSeconds: minSeconds.toString() },
					});
				}
				break;

			case 'months':
				if ('monthsInterval' in interval && interval.monthsInterval * 2_629_746_000 < minMs) {
					return i18n.baseText('scheduleValidation.tooFrequent', {
						interpolate: { minSeconds: minSeconds.toString() },
					});
				}
				break;

			case 'cronExpression':
				const cronValidationError = validateCronExpression(interval.expression);
				if (cronValidationError) {
					return cronValidationError;
				}
				break;

			default:
				return null;
		}

		return null;
	};

	const validateCronExpression = (cronExpression: string): string | null => {
		const minMs = minScheduleIntervalMs.value;
		const minSeconds = minScheduleIntervalSeconds.value;

		try {
			const minIntervalMs = calculateMinCronInterval(cronExpression);

			if (minIntervalMs < minMs) {
				return i18n.baseText('scheduleValidation.tooFrequent', {
					interpolate: { minSeconds: minSeconds.toString() },
				});
			}
		} catch (error) {
			return i18n.baseText('scheduleValidation.invalidCron');
		}

		return null;
	};

	const calculateMinCronInterval = (cronExpression: string): number => {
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
		const secondInterval = parseTimeUnit(secondPart, 60) * 1000;
		const minuteInterval = parseTimeUnit(minutePart, 60) * 60_000;
		const hourInterval = parseTimeUnit(hourPart, 24) * 3_600_000;
		const dayInterval = parseTimeUnit(dayPart, 31) * 86_400_000;
		const monthInterval = parseTimeUnit(monthPart, 12) * 2_629_746_000; // Average month
		const dayOfWeekInterval = parseTimeUnit(dayOfWeekPart, 7) * 86_400_000;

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
	};

	const parseTimeUnit = (part: string, maxValue: number): number => {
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
	};

	const getScheduleHelperText = (): string => {
		return i18n.baseText('scheduleValidation.helperText', {
			interpolate: { minSeconds: minScheduleIntervalSeconds.value.toString() },
		});
	};

	return {
		minScheduleIntervalSeconds,
		validateScheduleInterval,
		validateCronExpression,
		getScheduleHelperText,
	};
}
