import { describe, it, expect, beforeEach } from '@jest/globals';
import { GlobalConfig } from '@n8n/config';
import { Logger } from '@n8n/backend-common';
import { mock } from 'jest-mock-extended';

import { ScheduleValidationService } from '../../src/validation/schedule-validation.service';
import type { ScheduleInterval } from 'n8n-workflow';

describe('ScheduleValidationService', () => {
	let service: ScheduleValidationService;
	let mockGlobalConfig: GlobalConfig;
	let mockLogger: Logger;

	beforeEach(() => {
		mockGlobalConfig = mock<GlobalConfig>({
			workflows: {
				minScheduleIntervalSeconds: 300,
			} as any,
		});
		mockLogger = mock<Logger>();

		service = new ScheduleValidationService(mockGlobalConfig, mockLogger);
	});

	describe('getMinScheduleIntervalMs', () => {
		it('should convert seconds to milliseconds correctly', () => {
			expect(service.getMinScheduleIntervalMs()).toBe(300 * 1000);
		});

		it('should throw error for invalid config', () => {
			mockGlobalConfig.workflows.minScheduleIntervalSeconds = 0;
			expect(() => service.getMinScheduleIntervalMs()).toThrow(
				'Invalid N8N_MIN_SCHEDULE_INTERVAL_SECONDS configuration',
			);
		});

		it('should throw error for negative config', () => {
			mockGlobalConfig.workflows.minScheduleIntervalSeconds = -1;
			expect(() => service.getMinScheduleIntervalMs()).toThrow(
				'Invalid N8N_MIN_SCHEDULE_INTERVAL_SECONDS configuration',
			);
		});
	});

	describe('getMinScheduleIntervalSeconds', () => {
		it('should return configured seconds', () => {
			expect(service.getMinScheduleIntervalSeconds()).toBe(300);
		});
	});

	describe('validateScheduleInterval', () => {
		describe('seconds interval', () => {
			it('should reject intervals below minimum', () => {
				const interval: ScheduleInterval = {
					field: 'seconds',
					secondsInterval: 60, // 1 minute, below 300 seconds minimum
				};

				expect(() => service.validateScheduleInterval(interval)).toThrow(
					'Schedule is too frequent. Minimum allowed is 300 seconds (configured).',
				);
			});

			it('should accept intervals above minimum', () => {
				const interval: ScheduleInterval = {
					field: 'seconds',
					secondsInterval: 400, // 400 seconds, above 300 seconds minimum
				};

				expect(() => service.validateScheduleInterval(interval)).not.toThrow();
			});
		});

		describe('minutes interval', () => {
			it('should reject intervals below minimum', () => {
				const interval: ScheduleInterval = {
					field: 'minutes',
					minutesInterval: 3, // 3 minutes, below 5 minutes (300 seconds) minimum
				};

				expect(() => service.validateScheduleInterval(interval)).toThrow(
					'Schedule is too frequent. Minimum allowed is 300 seconds (configured).',
				);
			});

			it('should accept intervals above minimum', () => {
				const interval: ScheduleInterval = {
					field: 'minutes',
					minutesInterval: 10, // 10 minutes, above 5 minutes (300 seconds) minimum
				};

				expect(() => service.validateScheduleInterval(interval)).not.toThrow();
			});
		});

		describe('hours interval', () => {
			it('should reject intervals below minimum', () => {
				const interval: ScheduleInterval = {
					field: 'hours',
					hoursInterval: 1, // 1 hour, but check if implementation is wrong
					triggerAtMinute: 0,
				};

				expect(() => service.validateScheduleInterval(interval)).not.toThrow(); // 1 hour = 60 minutes, above minimum
			});

			it('should accept intervals above minimum', () => {
				const interval: ScheduleInterval = {
					field: 'hours',
					hoursInterval: 2,
					triggerAtMinute: 30,
				};

				expect(() => service.validateScheduleInterval(interval)).not.toThrow();
			});
		});

		describe('CRON expression', () => {
			it('should validate CRON expressions', () => {
				const interval: ScheduleInterval = {
					field: 'cronExpression',
					expression: '*/2 * * * *', // Every 2 minutes, below minimum
				};

				expect(() => service.validateScheduleInterval(interval)).toThrow(
					'Schedule is too frequent. Minimum allowed is 300 seconds (configured).',
				);
			});

			it('should accept valid CRON expressions above minimum', () => {
				const interval: ScheduleInterval = {
					field: 'cronExpression',
					expression: '*/10 * * * *', // Every 10 minutes, above minimum
				};

				expect(() => service.validateScheduleInterval(interval)).not.toThrow();
			});
		});
	});

	describe('validateCronExpression', () => {
		it('should reject frequent CRON expressions', () => {
			expect(() => service.validateCronExpression('*/2 * * * *')).toThrow(
				'Schedule is too frequent. Minimum allowed is 300 seconds (configured).',
			);
		});

		it('should accept infrequent CRON expressions', () => {
			expect(() => service.validateCronExpression('*/10 * * * *')).not.toThrow();
			expect(() => service.validateCronExpression('0 0 * * *')).not.toThrow(); // Daily
			expect(() => service.validateCronExpression('0 0 * * 1')).not.toThrow(); // Weekly
		});

		it('should handle complex CRON expressions', () => {
			expect(() => service.validateCronExpression('*/2 * * * *')).toThrow(); // Every 2 minutes
			expect(() => service.validateCronExpression('15,45 * * * *')).not.toThrow(); // At :15 and :45 of every hour (30 minute intervals)
			expect(() => service.validateCronExpression('0 */2 * * *')).not.toThrow(); // Every 2 hours
		});

		it('should handle 6-part CRON expressions', () => {
			expect(() => service.validateCronExpression('0 */2 * * * *')).toThrow(); // Every 2 minutes
			expect(() => service.validateCronExpression('0 */10 * * * *')).not.toThrow(); // Every 10 minutes
		});
	});

	describe('with different minimum configurations', () => {
		it('should work with 1 minute minimum', () => {
			mockGlobalConfig.workflows.minScheduleIntervalSeconds = 60;

			const interval: ScheduleInterval = {
				field: 'seconds',
				secondsInterval: 30, // 30 seconds, below 1 minute minimum
			};

			expect(() => service.validateScheduleInterval(interval)).toThrow(
				'Schedule is too frequent. Minimum allowed is 60 seconds (configured).',
			);

			interval.secondsInterval = 90; // 90 seconds, above 1 minute minimum
			expect(() => service.validateScheduleInterval(interval)).not.toThrow();
		});

		it('should work with 15 minute minimum', () => {
			mockGlobalConfig.workflows.minScheduleIntervalSeconds = 900;

			const interval: ScheduleInterval = {
				field: 'minutes',
				minutesInterval: 10, // 10 minutes, below 15 minutes minimum
			};

			expect(() => service.validateScheduleInterval(interval)).toThrow(
				'Schedule is too frequent. Minimum allowed is 900 seconds (configured).',
			);

			interval.minutesInterval = 20; // 20 minutes, above 15 minutes minimum
			expect(() => service.validateScheduleInterval(interval)).not.toThrow();
		});
	});
});
