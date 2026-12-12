package com.queueless.app;

import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "GoogleAuth")
public class GoogleAuthPlugin extends Plugin {

    private static final String TAG = "QueueLessGoogleAuth";
    private static final long CREDENTIAL_TIMEOUT_MS = 25_000L;

    private final Executor executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    @PluginMethod
    public void signIn(PluginCall call) {
        String serverClientId = call.getString("serverClientId");
        if (serverClientId == null || serverClientId.trim().isEmpty()) {
            call.reject("Google Web Client ID (serverClientId) is required.", "MISSING_CONFIG");
            return;
        }

        if (getActivity() == null) {
            call.reject("Activity unavailable for Google Sign-In.", "UNAVAILABLE");
            return;
        }

        final long openedAtMs = SystemClock.elapsedRealtime();
        final AtomicBoolean completed = new AtomicBoolean(false);
        final CancellationSignal cancellationSignal = new CancellationSignal();

        final Runnable timeoutTask = () -> {
            if (completed.compareAndSet(false, true)) {
                long elapsedMs = SystemClock.elapsedRealtime() - openedAtMs;
                Log.w(TAG, "stage=GOOGLE_AUTH_TIMEOUT elapsedMs=" + elapsedMs);
                try {
                    cancellationSignal.cancel();
                } catch (Throwable ignored) {
                    // Best-effort cancellation of native request
                }
                call.reject("Google sign-in timed out while waiting for Google Play Services. Please try again.", "TIMEOUT");
            }
        };

        GetSignInWithGoogleOption signInWithGoogleOption =
                new GetSignInWithGoogleOption.Builder(serverClientId.trim()).build();

        GetCredentialRequest request = new GetCredentialRequest.Builder()
                .addCredentialOption(signInWithGoogleOption)
                .build();

        CredentialManager credentialManager = CredentialManager.create(getActivity());

        getActivity().runOnUiThread(() -> {
            try {
                if (getActivity() == null || getActivity().isFinishing()) {
                    completeReject(completed, timeoutTask, call, "Activity unavailable for Google Sign-In.", "UNAVAILABLE");
                    return;
                }
                mainHandler.postDelayed(timeoutTask, CREDENTIAL_TIMEOUT_MS);
                Log.i(TAG, "stage=GOOGLE_AUTH_OPENED elapsedMs=0");

                credentialManager.getCredentialAsync(
                        getActivity(),
                        request,
                        cancellationSignal,
                        executor,
                        new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                            @Override
                            public void onResult(@NonNull GetCredentialResponse result) {
                                long callbackMs = SystemClock.elapsedRealtime() - openedAtMs;
                                Log.i(TAG, "stage=GOOGLE_CALLBACK_RECEIVED status=SUCCESS elapsedMs=" + callbackMs);

                                if (completed.get()) {
                                    Log.d(TAG, "stage=GOOGLE_CALLBACK_IGNORED reason=ALREADY_COMPLETED elapsedMs=" + callbackMs);
                                    return;
                                }

                                Credential credential = result.getCredential();
                                if (credential instanceof CustomCredential
                                        && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                                    try {
                                        GoogleIdTokenCredential googleCred =
                                                GoogleIdTokenCredential.createFrom(credential.getData());
                                        String idToken = googleCred.getIdToken();
                                        if (idToken == null || idToken.trim().isEmpty()) {
                                            completeReject(completed, timeoutTask, call, "Google returned an empty ID token.", "EMPTY_TOKEN");
                                            return;
                                        }
                                        Log.i(TAG, "stage=ID_TOKEN_RECEIVED tokenLength=" + idToken.length() + " elapsedMs=" + (SystemClock.elapsedRealtime() - openedAtMs));
                                        JSObject ret = new JSObject();
                                        ret.put("idToken", idToken);
                                        completeResolve(completed, timeoutTask, call, ret);
                                    } catch (Throwable ex) {
                                        Log.e(TAG, "stage=ID_TOKEN_PARSE_ERROR exception=" + ex.getClass().getSimpleName());
                                        completeReject(completed, timeoutTask, call, "Failed to parse Google ID token.", "PARSE_ERROR");
                                    }
                                } else {
                                    Log.w(TAG, "stage=UNSUPPORTED_CREDENTIAL type=" + credential.getType());
                                    completeReject(completed, timeoutTask, call, "Unexpected credential type returned by Google.", "UNSUPPORTED_CREDENTIAL");
                                }
                            }

                            @Override
                            public void onError(@NonNull GetCredentialException e) {
                                long callbackMs = SystemClock.elapsedRealtime() - openedAtMs;
                                Log.w(TAG, "stage=GOOGLE_CALLBACK_RECEIVED status=ERROR exception=" + e.getClass().getSimpleName() + " elapsedMs=" + callbackMs);

                                if (completed.get()) {
                                    Log.d(TAG, "stage=GOOGLE_ERROR_IGNORED reason=ALREADY_COMPLETED elapsedMs=" + callbackMs);
                                    return;
                                }

                                if (e instanceof GetCredentialCancellationException) {
                                    completeReject(completed, timeoutTask, call, "Google sign-in was cancelled.", "CANCELLED");
                                } else if (e instanceof NoCredentialException) {
                                    completeReject(completed, timeoutTask, call, "No Google account available on this device.", "NO_CREDENTIAL");
                                } else {
                                    String msg = e.getMessage() != null ? e.getMessage() : "Google sign-in failed.";
                                    completeReject(completed, timeoutTask, call, msg, "SIGN_IN_FAILED");
                                }
                            }
                        }
                );
            } catch (Throwable t) {
                long elapsedMs = SystemClock.elapsedRealtime() - openedAtMs;
                Log.e(TAG, "stage=GOOGLE_AUTH_LAUNCH_ERROR exception=" + t.getClass().getSimpleName() + " elapsedMs=" + elapsedMs);
                completeReject(completed, timeoutTask, call, "Unable to start Google Sign-In on this device.", "LAUNCH_FAILED");
            }
        });
    }

    private void completeResolve(AtomicBoolean completed, Runnable timeoutTask, PluginCall call, JSObject ret) {
        if (completed.compareAndSet(false, true)) {
            mainHandler.removeCallbacks(timeoutTask);
            call.resolve(ret);
        }
    }

    private void completeReject(AtomicBoolean completed, Runnable timeoutTask, PluginCall call, String message, String code) {
        if (completed.compareAndSet(false, true)) {
            mainHandler.removeCallbacks(timeoutTask);
            call.reject(message, code);
        }
    }
}
