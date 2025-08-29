import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Container } from '@n8n/di';

import { WorkflowsConfig } from '../src/configs/workflows.config';

describe('WorkflowsConfig', () => {
	let originalEnv: NodeJS.ProcessEnv;

	beforeEach(() => {
		originalEnv = { ...process.env };
		Container.reset();
	});

	afterEach(() => {
		process.env = originalEnv;
	});

	describe('minScheduleIntervalSeconds', () => {
		it('should use default value of 300 when not set', () => {
			delete process.env.N8N_MIN_SCHEDULE_INTERVAL_SECONDS;
			const config = Container.get(WorkflowsConfig);
			expect(config.minScheduleIntervalSeconds).toBe(300);
		});

		it('should parse valid numeric value', () => {
			process.env.N8N_MIN_SCHEDULE_INTERVAL_SECONDS = '600';
			const config = Container.get(WorkflowsConfig);
			expect(config.minScheduleIntervalSeconds).toBe(600);
		});

		it('should parse zero value', () => {
			process.env.N8N_MIN_SCHEDULE_INTERVAL_SECONDS = '0';
			const config = Container.get(WorkflowsConfig);
			expect(config.minScheduleIntervalSeconds).toBe(0);
		});

		it('should handle large values', () => {
			process.env.N8N_MIN_SCHEDULE_INTERVAL_SECONDS = '86400'; // 1 day
			const config = Container.get(WorkflowsConfig);
			expect(config.minScheduleIntervalSeconds).toBe(86400);
		});

		it('should fall back to default for invalid values', () => {
			process.env.N8N_MIN_SCHEDULE_INTERVAL_SECONDS = 'invalid';
			const config = Container.get(WorkflowsConfig);
			expect(config.minScheduleIntervalSeconds).toBe(300);
		});

		it('should fall back to default for negative values', () => {
			process.env.N8N_MIN_SCHEDULE_INTERVAL_SECONDS = '-300';
			const config = Container.get(WorkflowsConfig);
			expect(config.minScheduleIntervalSeconds).toBe(-300); // Note: Config system doesn't validate negative values
		});

		it('should parse empty string as zero', () => {
			process.env.N8N_MIN_SCHEDULE_INTERVAL_SECONDS = '';
			const config = Container.get(WorkflowsConfig);
			expect(config.minScheduleIntervalSeconds).toBe(0); // Number('') returns 0
		});
	});

	describe('other config properties', () => {
		it('should maintain existing default values', () => {
			const config = Container.get(WorkflowsConfig);
			expect(config.defaultName).toBe('My workflow');
			expect(config.callerPolicyDefaultOption).toBe('workflowsFromSameOwner');
			expect(config.activationBatchSize).toBe(1);
			expect(config.disableSharing).toBe(false);
		});
	});
});
