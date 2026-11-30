package com.queueless.backend.terms;

import com.queueless.backend.terms.dto.*;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class TermsController {

    private final TermsService termsService;
    private final UserRepository userRepository;

    @GetMapping("/terms/{role}/current")
    public ResponseEntity<TermsResponse> getCurrentTerms(@PathVariable String role) {
        Role targetRole = Role.valueOf(role.toUpperCase());
        return ResponseEntity.ok(termsService.getCurrentTerms(targetRole));
    }

    @PostMapping("/terms/accept")
    public ResponseEntity<?> acceptTerms(
            @Valid @RequestBody AcceptTermsRequest req,
            @AuthenticationPrincipal UserDetails userDetails,
            HttpServletRequest request) {

        User user = userRepository.findByEmail(userDetails.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        String ipAddress = request.getHeader("X-Forwarded-For");
        if (ipAddress == null || ipAddress.isBlank()) {
            ipAddress = request.getRemoteAddr();
        }
        String userAgent = request.getHeader("User-Agent");

        termsService.recordAcceptance(user.getId(), req, ipAddress, userAgent);
        return ResponseEntity.ok(Map.of("message", "Terms accepted successfully"));
    }

    @PostMapping("/admin/terms/publish")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<TermsResponse> publishTerms(
            @Valid @RequestBody PublishTermsRequest req,
            @AuthenticationPrincipal UserDetails userDetails) {

        User admin = userRepository.findByEmail(userDetails.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("Admin not found"));

        return ResponseEntity.ok(termsService.publishTerms(req, admin.getId(), admin.getEmail()));
    }

    @GetMapping("/admin/terms")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Page<TermsResponse>> getTermsHistory(
            @RequestParam(defaultValue = "CUSTOMER") String role,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        Role targetRole = Role.valueOf(role.toUpperCase());
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "versionNumber"));
        return ResponseEntity.ok(termsService.getTermsHistory(targetRole, pageRequest));
    }

    @GetMapping("/admin/terms/{id}/acceptances")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Page<TermsAcceptanceResponse>> getTermsAcceptances(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "acceptedAt"));
        return ResponseEntity.ok(termsService.getTermsAcceptances(id, pageRequest));
    }
}
