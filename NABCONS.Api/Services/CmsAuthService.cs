
using Microsoft.AspNetCore.Identity;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models;

namespace NABCONS.Api.Services;

public class CmsAuthService
{
    private readonly IMongoCollection<CmsUser> _users;
    private readonly IPasswordHasher<CmsUser> _passwordHasher;
    private readonly JwtTokenService _jwtTokenService;

    public CmsAuthService(
        MongoDbContext mongoDb,
        IPasswordHasher<CmsUser> passwordHasher,
        JwtTokenService jwtTokenService)
    {
        _users = mongoDb.GetCollection<CmsUser>("Users");
        _passwordHasher = passwordHasher;
        _jwtTokenService = jwtTokenService;
    }

    public async Task<CmsUser?> ValidateLoginAsync(
        string email,
        string password)
    {
        var normalizedEmail = email.Trim().ToLowerInvariant();

        var user = await _users
            .Find(x => x.Email == normalizedEmail)
            .FirstOrDefaultAsync();

        if (user == null || !user.IsActive)
            return null;

        var result = _passwordHasher.VerifyHashedPassword(
            user,
            user.PasswordHash,
            password
        );

        if (result == PasswordVerificationResult.Failed)
            return null;

        if (result == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = _passwordHasher.HashPassword(user, password);
            user.UpdatedAt = DateTime.UtcNow;

            await _users.ReplaceOneAsync(
                x => x.Id == user.Id,
                user
            );
        }

        return user;
    }
}
