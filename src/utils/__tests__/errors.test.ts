import { describe, it, expect } from 'vitest';
import { AppError, StorageError, EncryptionError, NetworkError, AuthError, ValidationError, getUserMessage } from '../errors';

describe('Error Hierarchy', () => {
    describe('AppError', () => {
        it('creates with defaults', () => {
            const err = new AppError('test');
            expect(err.message).toBe('test');
            expect(err.code).toBe('UNKNOWN_ERROR');
            expect(err.isRetryable).toBe(false);
            expect(err.name).toBe('AppError');
            expect(err instanceof Error).toBe(true);
        });

        it('creates with custom options', () => {
            const cause = new Error('root cause');
            const err = new AppError('test', {
                code: 'CUSTOM',
                userMessage: 'Something went wrong',
                isRetryable: true,
                cause,
            });
            expect(err.code).toBe('CUSTOM');
            expect(err.userMessage).toBe('Something went wrong');
            expect(err.isRetryable).toBe(true);
            expect(err.cause).toBe(cause);
        });
    });

    describe('StorageError', () => {
        it('is retryable by default', () => {
            const err = new StorageError('write failed');
            expect(err.isRetryable).toBe(true);
            expect(err.code).toBe('STORAGE_ERROR');
            expect(err instanceof AppError).toBe(true);
        });
    });

    describe('EncryptionError', () => {
        it('is not retryable', () => {
            const err = new EncryptionError('decrypt failed');
            expect(err.isRetryable).toBe(false);
            expect(err.code).toBe('ENCRYPTION_ERROR');
        });
    });

    describe('NetworkError', () => {
        it('is retryable', () => {
            const err = new NetworkError('timeout');
            expect(err.isRetryable).toBe(true);
            expect(err.code).toBe('NETWORK_ERROR');
        });
    });

    describe('AuthError', () => {
        it('is not retryable', () => {
            const err = new AuthError('session expired');
            expect(err.isRetryable).toBe(false);
            expect(err.code).toBe('AUTH_ERROR');
        });
    });

    describe('ValidationError', () => {
        it('uses message as userMessage', () => {
            const err = new ValidationError('Amount must be positive', { field: 'amount' });
            expect(err.userMessage).toBe('Amount must be positive');
            expect(err.field).toBe('amount');
            expect(err.isRetryable).toBe(false);
        });
    });

    describe('getUserMessage', () => {
        it('returns userMessage from AppError', () => {
            const err = new StorageError('internal');
            expect(getUserMessage(err)).toBe('Failed to save or load data. Please check your connection.');
        });

        it('returns message from plain Error', () => {
            expect(getUserMessage(new Error('plain error'))).toBe('plain error');
        });

        it('returns fallback for non-Error', () => {
            expect(getUserMessage('string error')).toBe('An unexpected error occurred.');
            expect(getUserMessage(null)).toBe('An unexpected error occurred.');
        });
    });
});
