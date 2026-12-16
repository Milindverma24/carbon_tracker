package com.carbontrack.controller;

import com.carbontrack.dto.ApiResponse;
import com.carbontrack.dto.UserResponse;
import com.carbontrack.entity.EmissionFactor;
import com.carbontrack.entity.Organization;
import com.carbontrack.exception.ResourceNotFoundException;
import com.carbontrack.repository.EmissionFactorRepository;
import com.carbontrack.repository.OrganizationRepository;
import com.carbontrack.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import com.carbontrack.security.UserPrincipal;
import com.carbontrack.exception.BadRequestException;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
@Tag(name = "Admin Portal", description = "Endpoints for administrators to manage users, organizations, and emission calculation metrics")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final UserService userService;
    private final OrganizationRepository organizationRepository;
    private final EmissionFactorRepository emissionFactorRepository;

    public AdminController(UserService userService,
                           OrganizationRepository organizationRepository,
                           EmissionFactorRepository emissionFactorRepository) {
        this.userService = userService;
        this.organizationRepository = organizationRepository;
        this.emissionFactorRepository = emissionFactorRepository;
    }

    @GetMapping("/users")
    @Operation(summary = "List all registered users in the platform")
    public ResponseEntity<ApiResponse<List<UserResponse>>> getAllUsers() {
        return ResponseEntity.ok(ApiResponse.success("All users retrieved successfully", userService.getAllUsers()));
    }

    @DeleteMapping("/users/{id}")
    @Operation(summary = "Delete a user account by ID")
    public ResponseEntity<ApiResponse<String>> deleteUser(@AuthenticationPrincipal UserPrincipal currentUser,
                                                          @PathVariable Long id) {
        if (id.equals(currentUser.getId())) {
            throw new BadRequestException("You can't delete your own admin account here");
        }
        userService.deleteUser(id);
        return ResponseEntity.ok(ApiResponse.success("User deleted successfully"));
    }

    @GetMapping("/organizations")
    @Operation(summary = "List all registered organizations")
    public ResponseEntity<ApiResponse<List<Organization>>> getAllOrganizations() {
        return ResponseEntity.ok(ApiResponse.success("All organizations retrieved successfully", organizationRepository.findAll()));
    }

    @GetMapping("/emission-factors")
    @Operation(summary = "List all current emission factors")
    public ResponseEntity<ApiResponse<List<EmissionFactor>>> getAllEmissionFactors() {
        return ResponseEntity.ok(ApiResponse.success("All emission factors retrieved successfully", emissionFactorRepository.findAll()));
    }

    @PutMapping("/emission-factors/{id}")
    @Operation(summary = "Update carbon emission conversion factor by ID")
    public ResponseEntity<ApiResponse<EmissionFactor>> updateEmissionFactor(
            @PathVariable Long id,
            @RequestBody EmissionFactor details) {
        EmissionFactor factor = emissionFactorRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("EmissionFactor", "id", id));

        Double value = details.getKgCo2ePerUnit();
        if (value == null || value.isNaN() || value < 0 || value > 1000) {
            throw new BadRequestException("Factor must be a number between 0 and 1000");
        }
        String source = details.getSource() == null ? "" : details.getSource().trim();
        if (source.length() > 255) {
            throw new BadRequestException("Source must be 255 characters or fewer");
        }
        factor.setKgCo2ePerUnit(value);
        factor.setSource(source.isEmpty() ? factor.getSource() : source);
        factor.setEffectiveDate(details.getEffectiveDate() != null ? details.getEffectiveDate() : java.time.LocalDate.now());

        EmissionFactor updated = emissionFactorRepository.save(factor);
        return ResponseEntity.ok(ApiResponse.success("Emission factor updated successfully", updated));
    }
}
