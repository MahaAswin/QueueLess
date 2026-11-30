package com.queueless.backend.revenue;

import com.queueless.backend.revenue.dto.FinancialTransactionResponse;
import com.queueless.backend.revenue.dto.RevenueAnalyticsResponse;
import com.queueless.backend.revenue.dto.RevenueSummaryResponse;
import com.queueless.backend.suspension.PaymentStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/revenue")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class RevenueController {

    private final RevenueService revenueService;

    @GetMapping("/summary")
    public ResponseEntity<RevenueSummaryResponse> getSummary(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant endDate) {
        return ResponseEntity.ok(revenueService.getRevenueSummary(startDate, endDate));
    }

    @GetMapping("/analytics")
    public ResponseEntity<RevenueAnalyticsResponse> getAnalytics(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant endDate) {
        return ResponseEntity.ok(revenueService.getRevenueAnalytics(startDate, endDate));
    }

    @GetMapping("/transactions")
    public ResponseEntity<Page<FinancialTransactionResponse>> getTransactions(
            @RequestParam(required = false) FinancialTransactionType type,
            @RequestParam(required = false) PaymentStatus status,
            @RequestParam(required = false) UUID customerId,
            @RequestParam(required = false) UUID shopId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant endDate,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "DESC") Sort.Direction direction) {

        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(direction, sortBy));
        return ResponseEntity.ok(revenueService.getTransactions(type, status, customerId, shopId, startDate, endDate, pageRequest));
    }

    @PostMapping("/sync")
    public ResponseEntity<Map<String, Object>> syncLedger() {
        revenueService.syncMissingOrderBrokerageTransactions();
        return ResponseEntity.ok(Map.of("success", true, "message", "Financial transactions synchronized successfully."));
    }
}
