package com.queueless.backend.policy;

import com.queueless.backend.policy.dto.CancelPolicyRequest;
import com.queueless.backend.policy.dto.CurrentPoliciesResponse;
import com.queueless.backend.policy.dto.PolicyResponse;
import com.queueless.backend.policy.dto.SchedulePolicyRequest;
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
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class PolicyController {

    private final PolicyService policyService;
    private final UserRepository userRepository;

    @GetMapping("/policies/current")
    public ResponseEntity<CurrentPoliciesResponse> getCurrentPoliciesPublic() {
        return ResponseEntity.ok(policyService.getCurrentPolicies());
    }

    @GetMapping("/admin/policies/current")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<CurrentPoliciesResponse> getCurrentPoliciesAdmin() {
        return ResponseEntity.ok(policyService.getCurrentPolicies());
    }

    @PostMapping("/admin/policies/schedule")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PolicyResponse> schedulePolicy(
            @Valid @RequestBody SchedulePolicyRequest req,
            @AuthenticationPrincipal UserDetails userDetails) {

        User admin = userRepository.findByEmail(userDetails.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("Admin user not found"));

        return ResponseEntity.ok(policyService.schedulePolicy(req, admin.getId(), admin.getEmail()));
    }

    @PostMapping("/admin/policies/{id}/cancel")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PolicyResponse> cancelPolicy(
            @PathVariable UUID id,
            @Valid @RequestBody CancelPolicyRequest req,
            @AuthenticationPrincipal UserDetails userDetails) {

        User admin = userRepository.findByEmail(userDetails.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("Admin user not found"));

        return ResponseEntity.ok(policyService.cancelPolicy(id, req, admin.getId(), admin.getEmail()));
    }

    @GetMapping("/admin/policies")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Page<PolicyResponse>> getPolicies(
            @RequestParam(required = false) PolicyType policyType,
            @RequestParam(required = false) PolicyStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "DESC") Sort.Direction direction) {

        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(direction, sortBy));
        return ResponseEntity.ok(policyService.getPolicies(policyType, status, pageRequest));
    }
}
