/**
 * Application Error Hierarchy
 * 
 * Provides typed error classes for different failure modes,
 * enabling consistent error handling throughout the application.
 */

export class AppError extends Error {
    public readonly code: string;
    public readonly userMessage: string;
    public readonly isRetryable: boolean;

    constructor(
        message: string,
        options: {
            code?: string;
            userMessage?: string;
            isRetryable?: boolean;
            cause?: Error;
        } = {}
    ) {
        super(message, { cause: options.cause });
        this.name = 'AppError';
        this.code = options.code || 'UNKNOWN_ERROR';
        this.userMessage = options.userMessage || 'An unexpected error occurred. Please try again.';
        this.isRetryable = options.isRetryable ?? false;
    }
}

export class StorageError extends AppError {
    constructor(message: string, options: { cause?: Error; isRetryable?: boolean } = {}) {
        super(message, {
            code: 'STORAGE_ERROR',
            userMessage: 'Failed to save or load data. Please check your connection.',
            isRetryable: options.isRetryable ?? true,
            cause: options.cause,
        });
        this.name = 'StorageError';
    }
}

export class EncryptionError extends AppError {
    constructor(message: string, options: { cause?: Error } = {}) {
        super(message, {
            code: 'ENCRYPTION_ERROR',
            userMessage: 'Encryption operation failed. Your data is still safe.',
            isRetryable: false,
            cause: options.cause,
        });
        this.name = 'EncryptionError';
    }
}

export class NetworkError extends AppError {
    constructor(message: string, options: { cause?: Error } = {}) {
        super(message, {
            code: 'NETWORK_ERROR',
            userMessage: 'Network connection issue. Please check your internet and try again.',
            isRetryable: true,
            cause: options.cause,
        });
        this.name = 'NetworkError';
    }
}

export class AuthError extends AppError {
    constructor(message: string, options: { cause?: Error } = {}) {
        super(message, {
            code: 'AUTH_ERROR',
            userMessage: 'Authentication failed. Please sign in again.',
            isRetryable: false,
            cause: options.cause,
        });
        this.name = 'AuthError';
    }
}

export class ValidationError extends AppError {
    public readonly field?: string;

    constructor(message: string, options: { field?: string; cause?: Error } = {}) {
        super(message, {
            code: 'VALIDATION_ERROR',
            userMessage: message, // Validation messages are user-facing
            isRetryable: false,
            cause: options.cause,
        });
        this.name = 'ValidationError';
        this.field = options.field;
    }
}

/**
 * Extract a user-friendly message from any error
 */
export function getUserMessage(error: unknown): string {
    if (error instanceof AppError) {
        return error.userMessage;
    }
    if (error instanceof Error) {
        return error.message;
    }
    return 'An unexpected error occurred.';
}
