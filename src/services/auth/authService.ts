/**
 * Authentication Service
 * 
 * Handles user authentication with Google Sign-In via Firebase.
 * Singleton pattern ensures single instance across the app.
 */

import {
    signInWithPopup,
    signInWithCredential,
    signOut as firebaseSignOut,
    onAuthStateChanged,
    GoogleAuthProvider,
    type User
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { auth, googleProvider } from '../firebase/firebaseConfig';
import { GoogleDriveKeyService } from '../security/GoogleDriveKeyService';
import { EncryptionService } from '../security/EncryptionService';

export class AuthService {
    private static instance: AuthService;
    private currentUser: User | null = null;
    private accessToken: string | null = null;
    private authStateListeners: Array<(user: User | null) => void> = [];
    private readonly TOKEN_STORAGE_KEY = 'finance_app_access_token';

    private constructor() {
        // Restore access token from sessionStorage (survives page refreshes)
        this.accessToken = sessionStorage.getItem(this.TOKEN_STORAGE_KEY);

        // Listen for auth state changes if auth is initialized
        if (auth) {
            onAuthStateChanged(auth, (user) => {
                this.currentUser = user;

                // Notify all listeners
                this.authStateListeners.forEach(listener => listener(user));
            });
        }
    }

    /**
     * Get singleton instance
     */
    static getInstance(): AuthService {
        if (!AuthService.instance) {
            AuthService.instance = new AuthService();
        }
        return AuthService.instance;
    }

    /**
     * Sign in with Google account
     */
    async signInWithGoogle(): Promise<User> {
        if (!auth) throw new Error('Firebase Auth not initialized. Check your .env setup.');

        try {
            let resultUser: User;
            let accessToken: string | null = null;

            if (Capacitor.isNativePlatform()) {
                // Native Platform Login (Android/iOS)
                await GoogleAuth.initialize({
                    clientId: '222766469678-9kqlauccbbf36cgjkrg7q1titnpdg4fd.apps.googleusercontent.com',
                    scopes: ['profile', 'email'],
                    grantOfflineAccess: true,
                });
                const googleUser = await GoogleAuth.signIn();
                const idToken = googleUser.authentication.idToken;
                const credential = GoogleAuthProvider.credential(idToken);
                const result = await signInWithCredential(auth, credential);
                resultUser = result.user;
                accessToken = googleUser.authentication.accessToken;
            } else {
                // Web Platform Login
                const result = await signInWithPopup(auth, googleProvider);
                resultUser = result.user;
                const credential = GoogleAuthProvider.credentialFromResult(result);
                accessToken = credential?.accessToken || null;
            }

            this.currentUser = resultUser;

            if (accessToken) {
                this.accessToken = accessToken;
                // Persist token so it survives page refreshes
                sessionStorage.setItem(this.TOKEN_STORAGE_KEY, accessToken);
                // Auto-initialize encryption with Google Drive key
                await this.initializeEncryption();
            }

            return resultUser;
        } catch (error) {
            console.error('Google sign-in failed:', error);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const message = (error as any).message || 'Failed to sign in with Google';
            throw new Error(message);
        }
    }

    /**
     * Sign out current user
     */
    async signOut(): Promise<void> {
        if (!auth) return; // No-op if not initialized

        try {
            // Lock encryption before signing out
            EncryptionService.getInstance().lock();
            this.accessToken = null;
            sessionStorage.removeItem(this.TOKEN_STORAGE_KEY);

            await firebaseSignOut(auth);
            this.currentUser = null;
        } catch (error) {
            console.error('Sign out failed:', error);
            throw new Error('Failed to sign out');
        }
    }

    /**
     * Get current authenticated user
     */
    getCurrentUser(): User | null {
        return this.currentUser;
    }

    /**
     * Check if user is authenticated
     */
    isAuthenticated(): boolean {
        return !!this.currentUser;
    }

    /**
     * Subscribe to auth state changes
     * @returns Unsubscribe function
     */
    onAuthStateChange(callback: (user: User | null) => void): () => void {
        this.authStateListeners.push(callback);

        // Immediately call with current state
        callback(this.currentUser);

        // Return unsubscribe function
        return () => {
            const index = this.authStateListeners.indexOf(callback);
            if (index > -1) {
                this.authStateListeners.splice(index, 1);
            }
        };
    }

    /**
     * Get user's display name
     */
    getUserDisplayName(): string | null {
        return this.currentUser?.displayName || null;
    }

    /**
     * Get user's email
     */
    getUserEmail(): string | null {
        return this.currentUser?.email || null;
    }

    /**
     * Get user's photo URL
     */
    getUserPhotoURL(): string | null {
        return this.currentUser?.photoURL || null;
    }

    /**
     * Get the Google OAuth access token (for Drive API calls)
     */
    getAccessToken(): string | null {
        return this.accessToken;
    }

    /**
     * Initialize encryption by fetching/creating key from Google Drive.
     * Called automatically after Google sign-in.
     */
    async initializeEncryption(): Promise<void> {
        if (!this.accessToken) {
            console.warn('No access token available for encryption initialization');
            return;
        }

        try {
            const keyService = GoogleDriveKeyService.getInstance();
            const key = await keyService.getOrCreateKey(this.accessToken);

            const encryption = EncryptionService.getInstance();
            encryption.setSessionKey(key);
            encryption.setEncryptionEnabled(true);
        } catch (error) {
            console.error('Failed to initialize encryption:', error);
            throw error;
        }
    }
}
