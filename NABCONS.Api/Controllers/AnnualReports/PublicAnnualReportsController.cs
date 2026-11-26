
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using NABCONS.Api.Models.AnnualReports;
using NABCONS.Api.Data;

namespace NABCONS.Api.Controllers.AnnualReports;

[ApiController]
[Route("api/public/annual-reports")]
[AllowAnonymous]
public class PublicAnnualReportsController : ControllerBase
{
    private readonly IMongoCollection<AnnualReport> _annualReports;

    public PublicAnnualReportsController(
        MongoDbContext mongoDbContext)
    {
        _annualReports =
            mongoDbContext.GetCollection<AnnualReport>("AnnualReports");
    }

    [HttpGet]
    public async Task<IActionResult> GetPublishedAnnualReports()
    {
        var filter = Builders<AnnualReport>.Filter.And(
            Builders<AnnualReport>.Filter.Eq(
                x => x.IsPublished, true),

            Builders<AnnualReport>.Filter.Eq(
                x => x.IsDeleted, false)
        );

        var reports = await _annualReports
            .Find(filter)
            .SortBy(x => x.DisplayOrder)
            .ThenByDescending(x => x.ReportYear)
            .Project(x => new
            {
                x.Id,
                x.Title,
                x.ReportYear,
                x.PdfUrl,
                x.PdfFileName,
                x.DisplayOrder
            })
            .ToListAsync();

        return Ok(new
        {
            success = true,
            total = reports.Count,
            data = reports
        });
    }
}
