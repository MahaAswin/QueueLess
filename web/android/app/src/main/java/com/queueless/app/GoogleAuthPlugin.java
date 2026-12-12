package com.queueless.app;

import android.os.CancellationSignal;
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
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "GoogleAuth")
public class GoogleAuthPlugin extends Plugin {

    private final Executor executor = Executors.newSingleThreadExecutor();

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

        GetSignInWithGoogleOption signInWithGoogleOption =
                new GetSignInWithGoogleOption.Builder(serverClientId.trim()).build();

        GetCredentialRequest request = new GetCredentialRequest.Builder()
                .addCredentialOption(signInWithGoogleOption)
                .build();

        CredentialManager credentialManager = CredentialManager.create(getActivity());

        getActivity().runOnUiThread(() ->
                credentialManager.getCredentialAsync(
                        getActivity(),
                        request,
                        new CancellationSignal(),
                        executor,
                        new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                            @Override
                            public void onResult(@NonNull GetCredentialResponse result) {
                                Credential credential = result.getCredential();
                                if (credential instanceof CustomCredential
                                        && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                                    try {
                                        GoogleIdTokenCredential googleCred =
                                                GoogleIdTokenCredential.createFrom(credential.getData());
                                        String idToken = googleCred.getIdToken();
                                        if (idToken == null || idToken.trim().isEmpty()) {
                                            call.reject("Google returned an empty ID token.", "EMPTY_TOKEN");
                                            return;
                                        }
                                        JSObject ret = new JSObject();
                                        ret.put("idToken", idToken);
                                        call.resolve(ret);
                                    } catch (GoogleIdTokenParsingException ex) {
                                        call.reject("Failed to parse Google ID token.", "PARSE_ERROR");
                                    }
                                } else {
                                    call.reject("Unexpected credential type returned by Google.", "UNSUPPORTED_CREDENTIAL");
                                }
                            }

                            @Override
                            public void onError(@NonNull GetCredentialException e) {
                                if (e instanceof GetCredentialCancellationException) {
                                    call.reject("Google sign-in was cancelled.", "CANCELLED");
                                } else if (e instanceof NoCredentialException) {
                                    call.reject("No Google account available on this device.", "NO_CREDENTIAL");
                                } else {
                                    String msg = e.getMessage() != null ? e.getMessage() : "Google sign-in failed.";
                                    call.reject(msg, "SIGN_IN_FAILED");
                                }
                            }
                        }
                )
        );
    }
}
