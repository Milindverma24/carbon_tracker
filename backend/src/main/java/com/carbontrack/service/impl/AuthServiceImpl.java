package com.carbontrack.service.impl;

import com.carbontrack.dto.*;
import com.carbontrack.entity.AuthProvider;
import com.carbontrack.entity.Organization;
import com.carbontrack.entity.Role;
import com.carbontrack.entity.User;
import com.carbontrack.exception.BadRequestException;
import com.carbontrack.exception.ResourceNotFoundException;
import com.carbontrack.exception.TokenRefreshException;
import com.carbontrack.repository.OrganizationRepository;
import com.carbontrack.repository.UserRepository;
import com.carbontrack.security.JwtTokenProvider;
import com.carbontrack.security.UserPrincipal;
import com.carbontrack.service.AuthService;
import com.carbontrack.service.TokenBlacklistService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import com.carbontrack.event.UserRegisteredEvent;
import com.carbontrack.entity.PasswordResetToken;
import com.carbontrack.repository.PasswordResetTokenRepository;
import com.carbontrack.service.EmailService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthServiceImpl implements AuthService {

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;
    private final ApplicationEventPublisher eventPublisher;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final EmailService emailService;
    private final TokenBlacklistService tokenBlacklistService;

    public AuthServiceImpl(AuthenticationManager authenticationManager,
                           UserRepository userRepository,
                           OrganizationRepository organizationRepository,
                           PasswordEncoder passwordEncoder,
                           JwtTokenProvider tokenProvider,
                           ApplicationEventPublisher eventPublisher,
                           PasswordResetTokenRepository passwordResetTokenRepository,
                           EmailService emailService,
                           TokenBlacklistService tokenBlacklistService) {
        this.authenticationManager = authenticationManager;
        this.userRepository = userRepository;
        this.organizationRepository = organizationRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenProvider = tokenProvider;
        this.eventPublisher = eventPublisher;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.emailService = emailService;
        this.tokenBlacklistService = tokenBlacklistService;
    }

    @Override
    @Transactional(readOnly = true) // keeps the session open so the user's organization can load
    public AuthResponse login(AuthRequest authRequest) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        authRequest.getUsernameOrEmail(),
                        authRequest.getPassword()
                )
        );

        SecurityContextHolder.getContext().setAuthentication(authentication);

        String accessToken = tokenProvider.generateAccessToken(authentication);
        String refreshToken = tokenProvider.generateRefreshToken(authentication);

        UserPrincipal userPrincipal = (UserPrincipal) authentication.getPrincipal();
        User user = userRepository.findById(userPrincipal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userPrincipal.getId()));

        Long orgId = user.getOrganization() != null ? user.getOrganization().getId() : null;
        String orgName = user.getOrganization() != null ? user.getOrganization().getName() : null;

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .userId(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .role(user.getRole().name())
                .organizationId(orgId)
                .organizationName(orgName)
                .build();
    }

    @Override
    @Transactional
    public AuthResponse register(RegisterRequest registerRequest) {
        if (userRepository.existsByUsername(registerRequest.getUsername())) {
            throw new BadRequestException("Username is already taken!");
        }

        if (userRepository.existsByEmail(registerRequest.getEmail())) {
            throw new BadRequestException("Email Address already in use!");
        }

        Role userRole = Role.ROLE_USER;
        if (registerRequest.getRole() != null) {
            // Admins are made by an existing admin, never by signing up
            userRole = switch (registerRequest.getRole().trim().toUpperCase(java.util.Locale.ROOT)) {
                case "ROLE_USER" -> Role.ROLE_USER;
                case "ROLE_ORGANIZATION_ADMIN" -> Role.ROLE_ORGANIZATION_ADMIN;
                default -> throw new BadRequestException("Choose either an individual or an organization account.");
            };
        }

        Organization organization = null;
        boolean isNewOrg = false;

        // If registering as Org Admin and wants to create new organization
        if (userRole == Role.ROLE_ORGANIZATION_ADMIN && registerRequest.getOrganizationName() != null) {
            String orgName = registerRequest.getOrganizationName().trim();
            if (organizationRepository.existsByName(orgName)) {
                throw new BadRequestException("Organization name already exists!");
            }
            organization = Organization.builder().name(orgName).build();
            organization = organizationRepository.save(organization);
            eventPublisher.publishEvent(new com.carbontrack.event.ClubCreatedEvent(this, organization));
            isNewOrg = true;
        } 
        // Or if joining an existing organization
        else if (registerRequest.getOrganizationId() != null) {
            organization = organizationRepository.findById(registerRequest.getOrganizationId())
                    .orElseThrow(() -> new ResourceNotFoundException("Organization", "id", registerRequest.getOrganizationId()));
            // Demo teams are deleted after a day, so real accounts can't join one
            if (organization.getAdminUser() != null && organization.getAdminUser().isDemo()) {
                throw new BadRequestException("That ID belongs to a demo team. Ask your organization for its join ID.");
            }
        }

        User user = User.builder()
                .username(registerRequest.getUsername())
                .email(registerRequest.getEmail())
                .password(passwordEncoder.encode(registerRequest.getPassword()))
                .role(userRole)
                .provider(AuthProvider.LOCAL)
                .enabled(true)
                .organization(organization)
                .build();

        user = userRepository.save(user);

        // Publish registration event for welcoming the user
        eventPublisher.publishEvent(new UserRegisteredEvent(this, user));

        if (isNewOrg) {
            organization.setAdminUser(user);
            organizationRepository.save(organization);
        }

        // Generate tokens directly for seamless auto-login on sign-up
        Authentication authentication = new UsernamePasswordAuthenticationToken(
                UserPrincipal.create(user), null, UserPrincipal.create(user).getAuthorities()
        );
        String accessToken = tokenProvider.generateAccessToken(authentication);
        String refreshToken = tokenProvider.generateRefreshToken(authentication);

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .userId(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .role(user.getRole().name())
                .organizationId(organization != null ? organization.getId() : null)
                .organizationName(organization != null ? organization.getName() : null)
                .build();
    }

    @Override
    public TokenRefreshResponse refreshToken(TokenRefreshRequest tokenRefreshRequest) {
        String requestRefreshToken = tokenRefreshRequest.getRefreshToken();

        if (requestRefreshToken != null
                && tokenProvider.validateToken(requestRefreshToken, JwtTokenProvider.REFRESH)
                && !tokenBlacklistService.isTokenBlacklisted(requestRefreshToken)) {
            String username = tokenProvider.getUsernameFromJWT(requestRefreshToken);
            userRepository.findByUsername(username)
                    .orElseThrow(() -> new TokenRefreshException(requestRefreshToken, "User not found associated with this token"));

            // Blacklist the old refresh token
            long remainingMs = tokenProvider.getRemainingExpirationMs(requestRefreshToken);
            tokenBlacklistService.blacklistToken(requestRefreshToken, remainingMs);

            // Rotate both tokens for security
            User user = userRepository.findByUsername(username)
                    .orElseThrow(() -> new TokenRefreshException(requestRefreshToken, "User not found associated with this token"));
            UserPrincipal principal = UserPrincipal.create(user);
            String newAccessToken = tokenProvider.generateAccessToken(principal);
            String newRefreshToken = tokenProvider.generateRefreshToken(principal);

            return TokenRefreshResponse.builder()
                    .accessToken(newAccessToken)
                    .refreshToken(newRefreshToken)
                    .build();
        } else {
            throw new TokenRefreshException(requestRefreshToken, "Refresh token is invalid or expired");
        }
    }

    @Override
    public void logout(String accessToken, String refreshToken) {
        // Blacklist access token with its remaining TTL
        if (accessToken != null && !accessToken.isBlank()) {
            long accessTtl = tokenProvider.getRemainingExpirationMs(accessToken);
            if (accessTtl > 0) {
                tokenBlacklistService.blacklistToken(accessToken, accessTtl);
            }
        }
        // Blacklist refresh token with its remaining TTL
        if (refreshToken != null && !refreshToken.isBlank()) {
            long refreshTtl = tokenProvider.getRemainingExpirationMs(refreshToken);
            if (refreshTtl > 0) {
                tokenBlacklistService.blacklistToken(refreshToken, refreshTtl);
            }
        }
    }

    @Override
    @Transactional
    public void forgotPassword(ForgotPasswordRequest request) {
        // Respond identically whether or not the email exists, so this endpoint can't be used
        // to discover which addresses have accounts.
        User user = userRepository.findByEmail(request.getEmail().trim()).orElse(null);
        if (user == null || user.getProvider() != AuthProvider.LOCAL) {
            return;
        }

        // Delete any existing tokens for this user
        passwordResetTokenRepository.deleteByUser(user);

        String token = java.util.UUID.randomUUID().toString();
        PasswordResetToken resetToken = PasswordResetToken.builder()
                .token(token)
                .user(user)
                .expiryDate(java.time.LocalDateTime.now().plusMinutes(15))
                .build();

        passwordResetTokenRepository.save(resetToken);

        emailService.sendPasswordResetEmail(user, token);
    }

    @Override
    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        PasswordResetToken resetToken = passwordResetTokenRepository.findByToken(request.getToken())
                .orElseThrow(() -> new BadRequestException("This reset link is invalid or has already been used. Request a new one."));

        if (resetToken.getExpiryDate().isBefore(java.time.LocalDateTime.now())) {
            passwordResetTokenRepository.delete(resetToken);
            throw new BadRequestException("Password reset link has expired.");
        }

        User user = resetToken.getUser();
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);

        passwordResetTokenRepository.delete(resetToken);
    }
}
