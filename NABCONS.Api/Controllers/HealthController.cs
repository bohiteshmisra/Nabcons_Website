using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using NABCONS.Api.Data;

namespace NABCONS.Api.Controllers;

[ApiController]
[Route("api/health")]
[Authorize(Policy = "SuperAdminOnly")]
public class HealthController : ControllerBase
{
    private readonly MongoDbContext _mongoDb;

    public HealthController(MongoDbContext mongoDb)
    {
        _mongoDb = mongoDb;
    }

    [HttpGet("mongodb")]
    public IActionResult CheckMongoDb()
    {
        try
        {
            _mongoDb.Ping();

            return Ok(new
            {
                status = "Connected",
                database = "NABCONS_CMS",
                message = "MongoDB connection successful."
            });
        }
        catch (Exception)
        {
            return StatusCode(503, new
            {
                status = "Disconnected",
                message = "MongoDB is currently unavailable."
            });
        }
    }
}
