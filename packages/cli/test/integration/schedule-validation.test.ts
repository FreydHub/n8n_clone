import { describe, it, expect, beforeEach } from '@jest/globals';
import { Container } from '@n8n/di';
import { WorkflowActivationError } from 'n8n-workflow';

import { ActiveWorkflowManager } from '../../src/active-workflow-manager';
import { createUser } from './shared/db/users';
import { createWorkflow } from './shared/db/workflows';
import { setupTestServer } from './shared/utils';
import type { User } from '../../src/entities/user.entity';

const testServer = setupTestServer({ endpointGroups: [] });

describe('Schedule Validation Integration', () => {
	let activeWorkflowManager: ActiveWorkflowManager;
	let owner: User;

	beforeEach(async () => {
		owner = await createUser({ role: 'global:owner' });
		activeWorkflowManager = Container.get(ActiveWorkflowManager);
	});

	describe('workflow activation with Schedule Trigger', () => {
		it('should reject workflow with schedule interval below minimum', async () => {
			const workflow = await createWorkflow(
				{
					name: 'Test Workflow with Fast Schedule',
					active: false,
					nodes: [
						{
							id: '1',
							name: 'Schedule Trigger',
							type: 'n8n-nodes-base.scheduleTrigger',
							typeVersion: 1.2,
							position: [0, 0],
							parameters: {
								rule: {
									interval: [
										{
											field: 'minutes',
											minutesInterval: 2, // Below 5 minute default minimum
										},
									],
								},
							},
						},
						{
							id: '2',
							name: 'No Op',
							type: 'n8n-nodes-base.noOp',
							typeVersion: 1,
							position: [200, 0],
							parameters: {},
						},
					],
					connections: {
						'Schedule Trigger': {
							main: [
								[
									{
										node: 'No Op',
										type: 'main',
										index: 0,
									},
								],
							],
						},
					},
				},
				owner,
			);

			await expect(activeWorkflowManager.add(workflow.id, 'activate')).rejects.toThrow(
				WorkflowActivationError,
			);

			await expect(activeWorkflowManager.add(workflow.id, 'activate')).rejects.toThrow(
				/Schedule is too frequent.*300 seconds/,
			);
		});

		it('should accept workflow with schedule interval above minimum', async () => {
			const workflow = await createWorkflow(
				{
					name: 'Test Workflow with Valid Schedule',
					active: false,
					nodes: [
						{
							id: '1',
							name: 'Schedule Trigger',
							type: 'n8n-nodes-base.scheduleTrigger',
							typeVersion: 1.2,
							position: [0, 0],
							parameters: {
								rule: {
									interval: [
										{
											field: 'minutes',
											minutesInterval: 10, // Above 5 minute minimum
										},
									],
								},
							},
						},
						{
							id: '2',
							name: 'No Op',
							type: 'n8n-nodes-base.noOp',
							typeVersion: 1,
							position: [200, 0],
							parameters: {},
						},
					],
					connections: {
						'Schedule Trigger': {
							main: [
								[
									{
										node: 'No Op',
										type: 'main',
										index: 0,
									},
								],
							],
						},
					},
				},
				owner,
			);

			await expect(activeWorkflowManager.add(workflow.id, 'activate')).resolves.not.toThrow();
		});

		it('should reject workflow with CRON expression below minimum', async () => {
			const workflow = await createWorkflow(
				{
					name: 'Test Workflow with Fast CRON',
					active: false,
					nodes: [
						{
							id: '1',
							name: 'Schedule Trigger',
							type: 'n8n-nodes-base.scheduleTrigger',
							typeVersion: 1.2,
							position: [0, 0],
							parameters: {
								rule: {
									interval: [
										{
											field: 'cronExpression',
											expression: '*/2 * * * *', // Every 2 minutes, below minimum
										},
									],
								},
							},
						},
						{
							id: '2',
							name: 'No Op',
							type: 'n8n-nodes-base.noOp',
							typeVersion: 1,
							position: [200, 0],
							parameters: {},
						},
					],
					connections: {
						'Schedule Trigger': {
							main: [
								[
									{
										node: 'No Op',
										type: 'main',
										index: 0,
									},
								],
							],
						},
					},
				},
				owner,
			);

			await expect(activeWorkflowManager.add(workflow.id, 'activate')).rejects.toThrow(
				WorkflowActivationError,
			);

			await expect(activeWorkflowManager.add(workflow.id, 'activate')).rejects.toThrow(
				/Schedule is too frequent.*300 seconds/,
			);
		});

		it('should accept workflow with valid CRON expression above minimum', async () => {
			const workflow = await createWorkflow(
				{
					name: 'Test Workflow with Valid CRON',
					active: false,
					nodes: [
						{
							id: '1',
							name: 'Schedule Trigger',
							type: 'n8n-nodes-base.scheduleTrigger',
							typeVersion: 1.2,
							position: [0, 0],
							parameters: {
								rule: {
									interval: [
										{
											field: 'cronExpression',
											expression: '*/10 * * * *', // Every 10 minutes, above minimum
										},
									],
								},
							},
						},
						{
							id: '2',
							name: 'No Op',
							type: 'n8n-nodes-base.noOp',
							typeVersion: 1,
							position: [200, 0],
							parameters: {},
						},
					],
					connections: {
						'Schedule Trigger': {
							main: [
								[
									{
										node: 'No Op',
										type: 'main',
										index: 0,
									},
								],
							],
						},
					},
				},
				owner,
			);

			await expect(activeWorkflowManager.add(workflow.id, 'activate')).resolves.not.toThrow();
		});

		it('should accept workflow with multiple valid schedule intervals', async () => {
			const workflow = await createWorkflow(
				{
					name: 'Test Workflow with Multiple Schedules',
					active: false,
					nodes: [
						{
							id: '1',
							name: 'Schedule Trigger',
							type: 'n8n-nodes-base.scheduleTrigger',
							typeVersion: 1.2,
							position: [0, 0],
							parameters: {
								rule: {
									interval: [
										{
											field: 'minutes',
											minutesInterval: 15, // 15 minutes
										},
										{
											field: 'hours',
											hoursInterval: 2, // 2 hours
											triggerAtMinute: 0,
										},
									],
								},
							},
						},
						{
							id: '2',
							name: 'No Op',
							type: 'n8n-nodes-base.noOp',
							typeVersion: 1,
							position: [200, 0],
							parameters: {},
						},
					],
					connections: {
						'Schedule Trigger': {
							main: [
								[
									{
										node: 'No Op',
										type: 'main',
										index: 0,
									},
								],
							],
						},
					},
				},
				owner,
			);

			await expect(activeWorkflowManager.add(workflow.id, 'activate')).resolves.not.toThrow();
		});

		it('should reject workflow if any schedule interval is below minimum', async () => {
			const workflow = await createWorkflow(
				{
					name: 'Test Workflow with Mixed Schedules',
					active: false,
					nodes: [
						{
							id: '1',
							name: 'Schedule Trigger',
							type: 'n8n-nodes-base.scheduleTrigger',
							typeVersion: 1.2,
							position: [0, 0],
							parameters: {
								rule: {
									interval: [
										{
											field: 'minutes',
											minutesInterval: 15, // 15 minutes - valid
										},
										{
											field: 'minutes',
											minutesInterval: 2, // 2 minutes - invalid
										},
									],
								},
							},
						},
						{
							id: '2',
							name: 'No Op',
							type: 'n8n-nodes-base.noOp',
							typeVersion: 1,
							position: [200, 0],
							parameters: {},
						},
					],
					connections: {
						'Schedule Trigger': {
							main: [
								[
									{
										node: 'No Op',
										type: 'main',
										index: 0,
									},
								],
							],
						},
					},
				},
				owner,
			);

			await expect(activeWorkflowManager.add(workflow.id, 'activate')).rejects.toThrow(
				WorkflowActivationError,
			);
		});

		it('should accept workflow without Schedule Trigger nodes', async () => {
			const workflow = await createWorkflow(
				{
					name: 'Test Workflow without Schedule',
					active: false,
					nodes: [
						{
							id: '1',
							name: 'Manual Trigger',
							type: 'n8n-nodes-base.manualTrigger',
							typeVersion: 1,
							position: [0, 0],
							parameters: {},
						},
						{
							id: '2',
							name: 'No Op',
							type: 'n8n-nodes-base.noOp',
							typeVersion: 1,
							position: [200, 0],
							parameters: {},
						},
					],
					connections: {
						'Manual Trigger': {
							main: [
								[
									{
										node: 'No Op',
										type: 'main',
										index: 0,
									},
								],
							],
						},
					},
				},
				owner,
			);

			await expect(activeWorkflowManager.add(workflow.id, 'activate')).resolves.not.toThrow();
		});
	});
});
