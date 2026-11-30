package com.queueless.backend.suspension;

import com.queueless.backend.suspension.dto.PermanentBanRequest;
import com.queueless.backend.suspension.dto.ReactivateAccountRequest;
import com.queueless.backend.suspension.dto.SuspendAccountRequest;
import com.queueless.backend.suspension.dto.SuspensionRecordResponse;
import com.queueless.backend.suspension.dto.SuspensionStatusResponse;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class SuspensionController {

    private final SuspensionService suspensionService;
    private final UserRepository userRepository;

    /**
     * Admin: Suspend customer or shop owner with progressive penalty calculation.
     */
    @PostMapping("/admin/suspensions/suspend")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<SuspensionRecordResponse> suspendAccount(
            @Valid @RequestBody SuspendAccountRequest request,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        User admin = userDetails != null ? userRepository.findByEmail(userDetails.getUsername()).orElse(null) : null;
        UUID adminId = admin != null ? admin.getId() : null;
        String adminEmail = admin != null ? admin.getEmail() : "admin@queueless.com";
        SuspensionRecordResponse response = suspensionService.suspendAccount(request, adminId, adminEmail);
        return ResponseEntity.ok(response);
    }

    /**
     * Admin: Permanently ban customer or shop owner.
     */
    @PostMapping("/admin/suspensions/ban")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<SuspensionRecordResponse> permanentlyBanAccount(
            @Valid @RequestBody PermanentBanRequest request,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        User admin = userDetails != null ? userRepository.findByEmail(userDetails.getUsername()).orElse(null) : null;
        UUID adminId = admin != null ? admin.getId() : null;
        String adminEmail = admin != null ? admin.getEmail() : "admin@queueless.com";
        SuspensionRecordResponse response = suspensionService.permanentlyBanAccount(request, adminId, adminEmail);
        return ResponseEntity.ok(response);
    }

    /**
     * Admin: Reactivate account upon verified recovery payment or administrative fee waiver.
     */
    @PostMapping("/admin/suspensions/reactivate")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<SuspensionRecordResponse> reactivateAccount(
            @Valid @RequestBody ReactivateAccountRequest request,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        User admin = userDetails != null ? userRepository.findByEmail(userDetails.getUsername()).orElse(null) : null;
        UUID adminId = admin != null ? admin.getId() : null;
        String adminEmail = admin != null ? admin.getEmail() : "admin@queueless.com";
        SuspensionRecordResponse response = suspensionService.reactivateAccount(request, adminId, adminEmail);
        return ResponseEntity.ok(response);
    }

    /**
     * Admin: List suspension records with pagination and filters.
     */
    @GetMapping("/admin/suspensions")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Page<SuspensionRecordResponse>> getAdminSuspensions(
            @RequestParam(required = false) Role accountType,
            @RequestParam(required = false) PaymentStatus paymentStatus,
            @RequestParam(required = false) ReactivationStatus reactivationStatus,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        int limitSize = Math.min(Math.max(1, size), 100);
        PageRequest pageRequest = PageRequest.of(page, limitSize, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<SuspensionRecordResponse> result = suspensionService.getAdminSuspensionRecords(
                accountType, paymentStatus, reactivationStatus, search, pageRequest);
        return ResponseEntity.ok(result);
    }

    /**
     * Admin: Get suspension history for a specific account.
     */
    @GetMapping("/admin/suspensions/account/{accountId}/history")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<SuspensionRecordResponse>> getAccountSuspensionHistory(
            @PathVariable UUID accountId
    ) {
        List<SuspensionRecordResponse> history = suspensionService.getAccountSuspensionHistory(accountId);
        return ResponseEntity.ok(history);
    }

    /**
     * Customer / Shop Owner: Check own suspension status and recovery instructions.
     */
    @GetMapping("/suspension/status")
    public ResponseEntity<SuspensionStatusResponse> getMySuspensionStatus(
            @RequestParam(required = false) String email,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        String targetEmail = (email != null && !email.isBlank())
                ? email.trim()
                : (userDetails != null ? userDetails.getUsername() : null);

        if (targetEmail == null) {
            return ResponseEntity.status(401).build();
        }

        User user = userRepository.findByEmail(targetEmail).orElse(null);
        if (user == null) {
            return ResponseEntity.notFound().build();
        }

        SuspensionStatusResponse status = suspensionService.getAccountSuspensionStatus(user.getId(), user.getRole());
        return ResponseEntity.ok(status);
    }
}
